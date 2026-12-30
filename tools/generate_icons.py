#!/usr/bin/env python3
"""Gera os ícones da extensão (PNG puros, sem dependências externas).

Desenha um quadrado arredondado azul Google com um símbolo de "proibido"
(círculo + barra diagonal) em branco. Uso: python3 tools/generate_icons.py
"""
import math
import os
import struct
import zlib

SIZE = 128
SS = 4  # supersampling para antialiasing

BG = (66, 133, 244)     # azul Google #4285F4
FG = (255, 255, 255)    # branco

RADIUS = SIZE * 0.22
CX = CY = SIZE / 2.0
R_OUT = SIZE * 0.32
R_IN = SIZE * 0.26
BAND = SIZE * 0.055     # meia espessura da barra diagonal


def square_coverage(x, y):
    """Cobertura [0..1] do quadrado arredondado no ponto (x, y)."""
    m = RADIUS
    if m <= x < SIZE - m or m <= y < SIZE - m:
        return 1.0
    dx = m - x if x < m else (x - (SIZE - m) if x > SIZE - m else 0.0)
    dy = m - y if y < m else (y - (SIZE - m) if y > SIZE - m else 0.0)
    d = math.hypot(dx, dy)
    return max(0.0, min(1.0, m - d + 0.5))


def sample(x, y):
    """Cor rgba do ponto (x, y), com antialiasing por supersampling SSxSS."""
    cr = cg = cb = cov = 0.0
    for sy in range(SS):
        for sx in range(SS):
            px = x + (sx + 0.5) / SS
            py = y + (sy + 0.5) / SS
            sq = square_coverage(px, py)
            if sq <= 0:
                continue
            d = math.hypot(px - CX, py - CY)
            white = (R_IN <= d <= R_OUT) or (
                abs((px - CX) + (py - CY)) / math.sqrt(2) <= BAND and d <= R_OUT
            )
            c = FG if white else BG
            cr += c[0] * sq
            cg += c[1] * sq
            cb += c[2] * sq
            cov += sq
    if cov == 0:
        return (0, 0, 0, 0)
    total = float(SS * SS)
    return (int(cr / cov), int(cg / cov), int(cb / cov), int(255 * cov / total))


def png_bytes(size, rows):
    raw = b"".join(b"\x00" + row for row in rows)
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)

    def chunk(kind, data):
        body = kind + data
        return (
            struct.pack(">I", len(data))
            + body
            + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)
        )

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


def rows_from(pixels):
    out = []
    for row in pixels:
        buf = bytearray()
        for r, g, b, a in row:
            buf += struct.pack("BBBB", r, g, b, a)
        out.append(bytes(buf))
    return out


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    out_dir = os.path.normpath(os.path.join(here, "..", "icons"))
    os.makedirs(out_dir, exist_ok=True)

    full = [[sample(x, y) for x in range(SIZE)] for y in range(SIZE)]

    def write(path, size, pixels):
        with open(path, "wb") as f:
            f.write(png_bytes(size, rows_from(pixels)))

    write(os.path.join(out_dir, "icon128.png"), SIZE, full)

    # Redução por box-filter a partir do ícone de 128px
    for target in (16, 32, 48):
        factor = SIZE // target
        scaled = []
        for ty in range(target):
            row = []
            for tx in range(target):
                acc = [0.0, 0.0, 0.0, 0.0]
                for sy in range(factor):
                    for sx in range(factor):
                        r, g, b, a = full[ty * factor + sy][tx * factor + sx]
                        acc[0] += r
                        acc[1] += g
                        acc[2] += b
                        acc[3] += a
                n = float(factor * factor)
                row.append((int(acc[0] / n), int(acc[1] / n),
                            int(acc[2] / n), int(acc[3] / n)))
            scaled.append(row)
        write(os.path.join(out_dir, f"icon{target}.png"), target, scaled)

    print("Ícones gerados em icons/")


if __name__ == "__main__":
    main()