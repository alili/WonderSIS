export const APPLE_BUNDLE_ID = 'com.alili.WonderSISApp';
export const APPLE_PRODUCT_PREFIX = `${APPLE_BUNDLE_ID}.`;
// Apple Root CA - G3 SHA-256 fingerprint (uppercase hex)
export const APPLE_ROOT_CA_G3_SHA256 =
  '63343ABFB89A6A03EBB57E9B3F5FA7BE7C4F5C756F3017B3A8C488C3653E9179';

export interface AppleTransactionPayload {
  transactionId: string;
  originalTransactionId: string;
  bundleId: string;
  productId: string;
  environment?: string;
  purchaseDate?: number;
  expiresDate?: number;
  revocationDate?: number;
  type?: string;
}

export interface AppleIapVerifyResult {
  valid: boolean;
  payload: AppleTransactionPayload | null;
  verifiedBy: 'jws_apple_root' | 'jws_xcode' | 'sandbox_flag';
  error?: string;
}

function base64UrlToBytes(b64u: string): Uint8Array {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '');
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToHexUpper(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0').toUpperCase();
  }
  return out;
}

/**
 * Extract SubjectPublicKeyInfo (SPKI) DER slice from an X.509 certificate DER buffer.
 * Searches for the EC Public Key OID (1.2.840.10045.2.1 = 06 07 2A 86 48 CE 3D 02 01)
 * and locates its enclosing ASN.1 SEQUENCE (SPKI).
 */
export function extractSpkiFromX509Der(certDer: Uint8Array): Uint8Array | null {
  // OID 1.2.840.10045.2.1: 06 07 2A 86 48 CE 3D 02 01
  const ecOid = [0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01];
  let oidIdx = -1;
  for (let i = 0; i <= certDer.length - ecOid.length; i++) {
    let match = true;
    for (let j = 0; j < ecOid.length; j++) {
      if (certDer[i + j] !== ecOid[j]) {
        match = false;
        break;
      }
    }
    if (match) {
      oidIdx = i;
      break;
    }
  }
  if (oidIdx < 4) return null;

  // Walk backwards up to 16 bytes to find the outer SPKI SEQUENCE (0x30)
  // Structure: SEQUENCE { SEQUENCE { OID ecPublicKey, OID curve }, BIT STRING ... }
  for (let pos = oidIdx - 2; pos >= Math.max(0, oidIdx - 16); pos--) {
    if (certDer[pos] !== 0x30) continue;
    const lenInfo = readAsn1Length(certDer, pos + 1);
    if (!lenInfo) continue;
    const end = pos + 1 + lenInfo.headerBytes + lenInfo.length;
    if (end <= certDer.length && lenInfo.length >= 60 && lenInfo.length <= 140) {
      // Check inner element starts with AlgorithmIdentifier SEQUENCE (0x30) containing our OID
      const innerStart = pos + 1 + lenInfo.headerBytes;
      if (certDer[innerStart] === 0x30 && oidIdx > innerStart && oidIdx < innerStart + 12) {
        return certDer.slice(pos, end);
      }
    }
  }
  return null;
}

function readAsn1Length(buf: Uint8Array, offset: number): { length: number; headerBytes: number } | null {
  if (offset >= buf.length) return null;
  const first = buf[offset];
  if (first < 0x80) {
    return { length: first, headerBytes: 1 };
  }
  const numBytes = first & 0x7f;
  if (numBytes === 0 || numBytes > 3 || offset + 1 + numBytes > buf.length) return null;
  let len = 0;
  for (let i = 0; i < numBytes; i++) {
    len = (len << 8) | buf[offset + 1 + i];
  }
  return { length: len, headerBytes: 1 + numBytes };
}

export function mapAppleProductToCatalogCode(productId: string): string {
  const clean = String(productId || '').trim();
  if (!clean) return '';
  if (clean.startsWith(`${APPLE_PRODUCT_PREFIX}sub.`)) {
    return clean.slice(`${APPLE_PRODUCT_PREFIX}sub.`.length);
  }
  if (clean.startsWith(APPLE_PRODUCT_PREFIX)) {
    return clean.slice(APPLE_PRODUCT_PREFIX.length);
  }
  return clean;
}

export async function verifyAppleStoreKitJws(
  jws: string,
  options?: { expectedBundleId?: string; allowXcodeEnv?: boolean }
): Promise<AppleIapVerifyResult> {
  const parts = String(jws || '').trim().split('.');
  if (parts.length !== 3) {
    return { valid: false, payload: null, verifiedBy: 'jws_apple_root', error: '无效的 JWS 凭证格式' };
  }

  let header: { alg?: string; x5c?: string[] };
  let payload: AppleTransactionPayload;
  try {
    header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[0])));
    payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[1])));
  } catch {
    return { valid: false, payload: null, verifiedBy: 'jws_apple_root', error: 'JWS 数据解析失败' };
  }

  if (!payload || !payload.transactionId || !payload.productId) {
    return { valid: false, payload: null, verifiedBy: 'jws_apple_root', error: 'JWS 缺少交易关键字段' };
  }

  const expectedBundle = options?.expectedBundleId || APPLE_BUNDLE_ID;
  if (payload.bundleId && payload.bundleId !== expectedBundle) {
    return { valid: false, payload: null, verifiedBy: 'jws_apple_root', error: 'Bundle ID 不匹配' };
  }
  if (payload.revocationDate) {
    return { valid: false, payload: null, verifiedBy: 'jws_apple_root', error: '该交易已被 Apple 退款撤销' };
  }

  // Xcode StoreKit Testing environment uses local self-signed certs without x5c Apple Root G3
  if (payload.environment === 'Xcode' && options?.allowXcodeEnv) {
    return { valid: true, payload, verifiedBy: 'jws_xcode' };
  }

  if (header.alg !== 'ES256' || !Array.isArray(header.x5c) || header.x5c.length === 0) {
    return { valid: false, payload: null, verifiedBy: 'jws_apple_root', error: 'JWS 缺少 ES256/x5c 证书链' };
  }

  try {
    const leafDer = base64ToBytes(header.x5c[0]);
    const rootDer = base64ToBytes(header.x5c[header.x5c.length - 1]);
    const rootHash = new Uint8Array(await crypto.subtle.digest('SHA-256', rootDer));
    const rootHex = bytesToHexUpper(rootHash);
    if (rootHex !== APPLE_ROOT_CA_G3_SHA256) {
      return { valid: false, payload: null, verifiedBy: 'jws_apple_root', error: '根证书非 Apple Root CA - G3' };
    }

    const spki = extractSpkiFromX509Der(leafDer);
    if (!spki) {
      return { valid: false, payload: null, verifiedBy: 'jws_apple_root', error: '无法提取证书公钥' };
    }

    const publicKey = await crypto.subtle.importKey(
      'spki',
      spki,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );

    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const sigBytes = base64UrlToBytes(parts[2]);
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      sigBytes,
      signingInput
    );
    if (!ok) {
      return { valid: false, payload: null, verifiedBy: 'jws_apple_root', error: 'Apple JWS 签名校验未通过' };
    }

    return { valid: true, payload, verifiedBy: 'jws_apple_root' };
  } catch (err) {
    return {
      valid: false,
      payload: null,
      verifiedBy: 'jws_apple_root',
      error: err instanceof Error ? err.message : 'JWS 验签异常',
    };
  }
}
