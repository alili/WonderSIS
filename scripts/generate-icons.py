#!/usr/bin/env python3
"""
Generate crisp anti-aliased RGBA PNG icons for WonderSIS (16, 32, 48, 128).
Uses only Python standard library (zlib, struct, math).
Design: Rounded square in AIA crimson (#C8102E -> #9B0C23 gradient)
with a white geometric 'W' + upward chart-line motif and warm gold accent dot (#F59E0B).
"""

import math
import os
import struct
import zlib


def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else hi if v > hi else v


def lerp(a, b, t):
    return a + (b - a) * t


def blend_pixel(dst, src):
    # dst and src are (r, g, b, a) in 0..1
    sa = src[3]
    if sa <= 0.0:
        return dst
    da = dst[3]
    out_a = sa + da * (1.0 - sa)
    if out_a <= 1e-9:
        return (0.0, 0.0, 0.0, 0.0)
    r = (src[0] * sa + dst[0] * da * (1.0 - sa)) / out_a
    g = (src[1] * sa + dst[1] * da * (1.0 - sa)) / out_a
    b = (src[2] * sa + dst[2] * da * (1.0 - sa)) / out_a
    return (r, g, b, out_a)


def sd_rounded_box(px, py, cx, cy, hw, hh, r):
    dx = abs(px - cx) - (hw - r)
    dy = abs(py - cy) - (hh - r)
    qx = max(dx, 0.0)
    qy = max(dy, 0.0)
    return math.hypot(qx, qy) + min(max(dx, dy), 0.0) - r


def sd_segment(px, py, ax, ay, bx, by):
    pax = px - ax
    pay = py - ay
    bax = bx - ax
    bay = by - ay
    denom = bax * bax + bay * bay
    if denom <= 1e-12:
        return math.hypot(pax, pay)
    h = clamp((pax * bax + pay * bay) / denom, 0.0, 1.0)
    return math.hypot(pax - bax * h, pay - bay * h)


def render_icon(size):
    # Supersample 4x4 per pixel for crisp anti-aliasing at small sizes
    ss = 4 if size <= 48 else 2
    inv_ss = 1.0 / ss
    inv_ss2 = 1.0 / (ss * ss)

    # Colors normalized 0..1
    c_top = (0xC8 / 255.0, 0x10 / 255.0, 0x2E / 255.0)
    c_bot = (0x8F / 255.0, 0x0B / 255.0, 0x20 / 255.0)
    c_white = (1.0, 1.0, 1.0)
    c_gold = (0xF5 / 255.0, 0x9E / 255.0, 0x0B / 255.0)

    # Geometry in normalized [0..1] coordinates
    # Rounded rect box
    margin = 0.04
    hw = 0.5 - margin
    hh = 0.5 - margin
    corner_r = 0.22

    # Geometric 'W' + upward chart line motif:
    # W points: P0 -> P1 -> P2 -> P3 -> P4 (where P4 shoots upward like a yield chart)
    p0 = (0.20, 0.34)
    p1 = (0.33, 0.68)
    p2 = (0.48, 0.44)
    p3 = (0.61, 0.68)
    p4 = (0.80, 0.29)

    stroke_r = 0.056 if size >= 32 else 0.068
    dot_center = (0.80, 0.29)
    dot_r = 0.072 if size >= 32 else 0.085

    # Subtle baseline chart track
    base_a = (0.20, 0.77)
    base_b = (0.80, 0.77)
    base_r = 0.022 if size >= 32 else 0.028

    raw = bytearray()
    for y in range(size):
        raw.append(0)  # PNG filter type 0 (None)
        for x in range(size):
            acc_r = acc_g = acc_b = acc_a = 0.0
            for sy in range(ss):
                ny = (y + (sy + 0.5) * inv_ss) / size
                for sx in range(ss):
                    nx = (x + (sx + 0.5) * inv_ss) / size

                    # Background rounded square
                    d_box = sd_rounded_box(nx, ny, 0.5, 0.5, hw, hh, corner_r)
                    px_col = (0.0, 0.0, 0.0, 0.0)
                    if d_box <= 0.015:
                        bg_a = clamp(0.5 - d_box * size * 0.85)
                        # Diagonal rich gradient + subtle top specular highlight
                        grad_t = clamp((nx * 0.35 + ny * 0.65))
                        r = lerp(c_top[0], c_bot[0], grad_t)
                        g = lerp(c_top[1], c_bot[1], grad_t)
                        b = lerp(c_top[2], c_bot[2], grad_t)
                        # Subtle inner top glow
                        glow = max(0.0, 1.0 - ny * 2.4) * 0.09
                        r = clamp(r + glow)
                        g = clamp(g + glow * 0.4)
                        b = clamp(b + glow * 0.4)
                        px_col = (r, g, b, bg_a)

                    if px_col[3] > 0.001:
                        # Subtle chart baseline
                        d_base = sd_segment(nx, ny, base_a[0], base_a[1], base_b[0], base_b[1]) - base_r
                        if d_base < 0.02:
                            ba = clamp(0.5 - d_base * size) * 0.28
                            px_col = blend_pixel(px_col, (1.0, 1.0, 1.0, ba))

                        # White geometric W + chart line
                        d_w = min(
                            sd_segment(nx, ny, p0[0], p0[1], p1[0], p1[1]),
                            sd_segment(nx, ny, p1[0], p1[1], p2[0], p2[1]),
                            sd_segment(nx, ny, p2[0], p2[1], p3[0], p3[1]),
                            sd_segment(nx, ny, p3[0], p3[1], p4[0], p4[1]),
                        ) - stroke_r
                        if d_w < 0.02:
                            wa = clamp(0.5 - d_w * size * 0.9)
                            px_col = blend_pixel(px_col, (c_white[0], c_white[1], c_white[2], wa))

                        # Gold peak accent dot with subtle crimson ring separation
                        dist_dot = math.hypot(nx - dot_center[0], ny - dot_center[1])
                        d_ring = dist_dot - (dot_r + 0.026)
                        if d_ring < 0.02 and dist_dot > dot_r - 0.01:
                            ra = clamp(0.5 - d_ring * size * 0.9) * 0.85
                            px_col = blend_pixel(px_col, (c_top[0], c_top[1], c_top[2], ra))

                        d_dot = dist_dot - dot_r
                        if d_dot < 0.02:
                            da = clamp(0.5 - d_dot * size * 0.9)
                            px_col = blend_pixel(px_col, (c_gold[0], c_gold[1], c_gold[2], da))

                    # Accumulate premultiplied for correct downsampling
                    acc_r += px_col[0] * px_col[3]
                    acc_g += px_col[1] * px_col[3]
                    acc_b += px_col[2] * px_col[3]
                    acc_a += px_col[3]

            avg_a = acc_a * inv_ss2
            if avg_a > 1e-6:
                out_r = int(round(clamp((acc_r * inv_ss2) / avg_a) * 255))
                out_g = int(round(clamp((acc_g * inv_ss2) / avg_a) * 255))
                out_b = int(round(clamp((acc_b * inv_ss2) / avg_a) * 255))
                out_a = int(round(clamp(avg_a) * 255))
            else:
                out_r = out_g = out_b = out_a = 0
            raw.extend((out_r, out_g, out_b, out_a))

    return encode_png_rgba(size, size, bytes(raw))


def png_chunk(chunk_type, data):
    chunk = chunk_type + data
    return struct.pack(">I", len(data)) + chunk + struct.pack(">I", zlib.crc32(chunk) & 0xFFFFFFFF)


def encode_png_rgba(width, height, raw_scanlines):
    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(raw_scanlines, level=9)
    return sig + png_chunk(b"IHDR", ihdr) + png_chunk(b"IDAT", idat) + png_chunk(b"IEND", b"")


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    icons_dir = os.path.join(root, "icons")
    os.makedirs(icons_dir, exist_ok=True)
    for size in (16, 32, 48, 128):
        out_path = os.path.join(icons_dir, f"icon{size}.png")
        png_bytes = render_icon(size)
        with open(out_path, "wb") as f:
            f.write(png_bytes)
        print(f"Generated {out_path} ({len(png_bytes)} bytes)")


if __name__ == "__main__":
    main()
