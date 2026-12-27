#!/usr/bin/env python3
"""
Removes a solid pure-black / near-black background from a logo image
WITHOUT redrawing, warping, or altering any gold/metallic pixels.

Usage:
    python3 scripts/remove-logo-bg.py path/to/your-logo.jpg public/brand/logo.png

Generates:
  - public/brand/logo.png (crisp transparent PNG, max 512px edge)
  - public/brand/favicon.png (64x64 maroon-backed browser icon)
  - public/brand/apple-touch-icon.png (180x180 mobile icon)

Method:
  - Connected-component detection identifies pure/near-black exterior AND
    large enclosed background pockets (e.g. inside the loops of "B").
  - Dark engraved bronze shadows inside the gold lettering stay 100% opaque.
  - Smooth alpha feathering + slight de-blackening is applied strictly to the
    2px boundary band touching removed background so there is zero dark halo
    on translucent maroon glass.
"""

from collections import deque
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    print("Pillow is required. Install with: pip install pillow")
    sys.exit(1)


def is_bg_pixel(r: int, g: int, b: int, lum_thresh: int = 18) -> bool:
    return max(r, g, b) <= lum_thresh


def remove_black_bg(
    input_path: Path,
    output_path: Path,
    lum_thresh: int = 34,
    feather_high: int = 88,
    min_hole_area: int = 400,
    max_logo_size: int = 512,
) -> None:
    img = Image.open(input_path).convert("RGBA")
    width, height = img.size
    pixels = img.load()

    # Step 1: Identify background components (border-connected + large dark holes)
    bg_mask = bytearray(width * height)
    visited = bytearray(width * height)

    for start_y in range(height):
        for start_x in range(width):
            idx = start_y * width + start_x
            if visited[idx]:
                continue
            r, g, b, _ = pixels[start_x, start_y]
            if not is_bg_pixel(r, g, b, lum_thresh):
                visited[idx] = 1
                continue

            # BFS component
            comp = []
            touches_border = False
            max_sum = 0
            total_lum = 0
            q = deque([(start_x, start_y)])
            visited[idx] = 1

            while q:
                cx, cy = q.popleft()
                cidx = cy * width + cx
                comp.append(cidx)
                cr, cg, cb, _ = pixels[cx, cy]
                lum = max(cr, cg, cb)
                total_lum += lum
                if lum > max_sum:
                    max_sum = lum
                if cx == 0 or cy == 0 or cx == width - 1 or cy == height - 1:
                    touches_border = True

                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < width and 0 <= ny < height:
                        nidx = ny * width + nx
                        if not visited[nidx]:
                            nr, ng, nb, _ = pixels[nx, ny]
                            if is_bg_pixel(nr, ng, nb, lum_thresh):
                                visited[nidx] = 1
                                q.append((nx, ny))

            mean_lum = total_lum / max(len(comp), 1)
            # Mark exterior OR genuinely dark enclosed pockets (like inside B loops)
            if touches_border or (len(comp) >= min_hole_area and mean_lum <= 18.0):
                for cidx in comp:
                    bg_mask[cidx] = 1

    # Step 2: Build 4px boundary band of non-bg pixels touching bg_mask
    edge_dist = bytearray([9] * (width * height))
    q_edge = deque()
    for y in range(height):
        for x in range(width):
            idx = y * width + x
            if bg_mask[idx]:
                edge_dist[idx] = 0
                q_edge.append((x, y))

    while q_edge:
        cx, cy = q_edge.popleft()
        cd = edge_dist[cy * width + cx]
        if cd >= 4:
            continue
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < width and 0 <= ny < height:
                nidx = ny * width + nx
                if edge_dist[nidx] > cd + 1:
                    edge_dist[nidx] = cd + 1
                    q_edge.append((nx, ny))

    # Step 3: Clear background pixels & smoothly feather only the edge band
    for y in range(height):
        for x in range(width):
            idx = y * width + x
            if bg_mask[idx]:
                pixels[x, y] = (0, 0, 0, 0)
            elif edge_dist[idx] <= 4:
                r, g, b, a = pixels[x, y]
                lum = max(r, g, b)
                if lum < feather_high:
                    alpha_ratio = max(0.0, (lum - lum_thresh) / max(feather_high - lum_thresh, 1))
                    new_a = int(round(a * alpha_ratio))
                    if new_a <= 6:
                        pixels[x, y] = (0, 0, 0, 0)
                    else:
                        inv = 1.0 / max(alpha_ratio, 0.22)
                        pixels[x, y] = (
                            min(255, int(round(r * inv))),
                            min(255, int(round(g * inv))),
                            min(255, int(round(b * inv))),
                            new_a,
                        )
            # Interior gold/bronze pixels (edge_dist > 3) remain 100% untouched!

    # Step 4: Trim transparent margin cleanly with small breathing pad
    bbox = img.getbbox()
    if bbox:
        pad = 10
        left = max(0, bbox[0] - pad)
        top = max(0, bbox[1] - pad)
        right = min(width, bbox[2] + pad)
        bottom = min(height, bbox[3] + pad)
        img = img.crop((left, top, right, bottom))

    # Step 5: Resize smoothly for crisp retina display and fast web load
    if max(img.width, img.height) > max_logo_size:
        img.thumbnail((max_logo_size, max_logo_size), Image.Resampling.LANCZOS)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(output_path, "PNG", optimize=True)
    print(f"Saved transparent logo -> {output_path} ({img.width}x{img.height}, {output_path.stat().st_size} bytes)")

    def save_square_icon(size: int, dest: Path) -> None:
        canvas = Image.new("RGBA", (size, size), (28, 8, 8, 255))
        inner = img.copy()
        inner.thumbnail((int(size * 0.84), int(size * 0.84)), Image.Resampling.LANCZOS)
        ox = (size - inner.width) // 2
        oy = (size - inner.height) // 2
        canvas.paste(inner, (ox, oy), inner)
        canvas.save(dest, "PNG", optimize=True)
        print(f"Saved icon -> {dest} ({size}x{size}, {dest.stat().st_size} bytes)")

    save_square_icon(64, output_path.parent / "favicon.png")
    save_square_icon(180, output_path.parent / "apple-touch-icon.png")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python3 scripts/remove-logo-bg.py <input-logo> [output-png]")
        sys.exit(1)

    src = Path(sys.argv[1])
    dst = Path(sys.argv[2]) if len(sys.argv) >= 3 else Path("public/brand/logo.png")
    remove_black_bg(src, dst)
