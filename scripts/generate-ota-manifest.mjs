#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function walkFiles(dirPath, rootDir, out = []) {
  if (!fs.existsSync(dirPath)) return out;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, rootDir, out);
    } else if (entry.isFile()) {
      const rel = path.relative(rootDir, fullPath).split(path.sep).join('/');
      const buf = fs.readFileSync(fullPath);
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      out.push({
        path: rel,
        sha256,
        size: buf.length
      });
    }
  }
  return out;
}

export function buildOtaManifest(rootDir = ROOT) {
  const pkgManifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'manifest.json'), 'utf8'));
  const files = [
    ...walkFiles(path.join(rootDir, 'src'), rootDir),
    ...walkFiles(path.join(rootDir, 'icons'), rootDir)
  ].sort((a, b) => a.path.localeCompare(b.path));

  return {
    version: String(pkgManifest.version || '1.0.0'),
    minNativeVersion: '1.2.76',
    latestNativeVersion: String(pkgManifest.version || '1.0.0'),
    nativeInstallUrl: '',
    releaseNotes: `WonderSIS v${pkgManifest.version} 资源更新`,
    generatedAt: new Date().toISOString(),
    fileCount: files.length,
    files
  };
}

export function writeOtaManifest(rootDir = ROOT) {
  const manifest = buildOtaManifest(rootDir);
  const outPath = path.join(rootDir, 'ios-app', 'ota-manifest.json');
  fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  return { outPath, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { outPath, manifest } = writeOtaManifest();
  console.log(`Generated ${path.relative(ROOT, outPath)} for v${manifest.version} (${manifest.fileCount} files)`);
}
