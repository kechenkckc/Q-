from pathlib import Path

import numpy as np
from PIL import Image


SOURCE = Path(r"D:\猫猫\猫猫1参考成片\新\20260623_181829_参考提供的图片_生成一张高质量猫咪桌_22 (1).png")
OUT_DIR = Path("assets/cat-poses")
CANVAS = 512
MARGIN = 34
CELL_W = 2480 / 6
CELL_H = 3312 / 5

POSE_GRID = {
    "default": (0, 0),
    "lookLeft": (1, 0),
    "lookRight": (2, 0),
    "lookup": (3, 0),
    "lowhead": (4, 0),
    "walk": (5, 0),
    "tease": (0, 1),
    "stand": (1, 1),
    "belly": (2, 1),
    "pounce": (3, 1),
    "bored": (4, 1),
    "lick": (5, 1),
    "sleep": (0, 2),
    "loaf": (1, 2),
    "peek": (2, 2),
    "surprise": (3, 2),
    "petting": (4, 2),
    "wandStand": (5, 2),
    "box": (0, 3),
    "lie": (1, 3),
    "back": (2, 3),
    "eat": (3, 3),
    "drink": (4, 3),
    "butterfly": (5, 3),
    "wash": (0, 4),
    "stretch": (1, 4),
}

INSETS = {name: (8, 8, 8, 8) for name in POSE_GRID}


def pose_box(name):
    col, row = POSE_GRID[name]
    x = int(round(col * CELL_W))
    y = int(round(row * CELL_H))
    x2 = int(round((col + 1) * CELL_W))
    y2 = int(round((row + 1) * CELL_H))
    left, top, right, bottom = INSETS.get(name, (4, 4, 4, 4))
    return x + left, y + top, max(1, x2 - x - left - right), max(1, y2 - y - top - bottom)


def trim_and_place(crop):
    crop = keep_main_components(crop)
    alpha = np.array(crop.getchannel("A"))
    ys, xs = np.where(alpha > 8)
    if len(xs) == 0 or len(ys) == 0:
        return Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))

    pad = 4
    x0 = max(0, xs.min() - pad)
    x1 = min(crop.width, xs.max() + 1 + pad)
    y0 = max(0, ys.min() - pad)
    y1 = min(crop.height, ys.max() + 1 + pad)
    subject = crop.crop((x0, y0, x1, y1))

    scale = min((CANVAS - MARGIN * 2) / subject.width, (CANVAS - MARGIN * 2) / subject.height)
    size = (max(1, round(subject.width * scale)), max(1, round(subject.height * scale)))
    subject = subject.resize(size, Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    canvas.alpha_composite(subject, ((CANVAS - size[0]) // 2, (CANVAS - size[1]) // 2))
    return canvas


def keep_main_components(crop):
    alpha = np.array(crop.getchannel("A"))
    binary = alpha > 8
    h, w = binary.shape
    seen = np.zeros_like(binary, dtype=bool)
    components = []

    for sy in range(h):
        for sx in range(w):
            if not binary[sy, sx] or seen[sy, sx]:
                continue
            stack = [(sx, sy)]
            seen[sy, sx] = True
            xs = []
            ys = []
            while stack:
                x, y = stack.pop()
                xs.append(x)
                ys.append(y)
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and binary[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        stack.append((nx, ny))
            components.append((len(xs), min(xs), min(ys), max(xs) + 1, max(ys) + 1))

    if not components:
        return crop

    components.sort(reverse=True)
    main_area = components[0][0]
    keep = np.zeros_like(binary, dtype=bool)
    for area, x0, y0, x1, y1 in components:
        touches_top = y0 < 8 and area < main_area * 0.35
        too_small = area < max(120, main_area * 0.018)
        if touches_top or too_small:
            continue
        keep[y0:y1, x0:x1] |= binary[y0:y1, x0:x1]

    rgba = np.array(crop)
    rgba[:, :, 3] = np.where(keep, rgba[:, :, 3], 0).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def main():
    if not SOURCE.exists():
        raise SystemExit(f"missing source: {SOURCE}")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    image = Image.open(SOURCE).convert("RGBA")
    for name in POSE_GRID:
        x, y, w, h = pose_box(name)
        crop = image.crop((x, y, x + w, y + h))
        out = trim_and_place(crop)
        out.save(OUT_DIR / f"{name}.png")
        print(f"wrote {OUT_DIR / f'{name}.png'}")


if __name__ == "__main__":
    main()
