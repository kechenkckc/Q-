from pathlib import Path

import cv2
import numpy as np
from PIL import Image


SOURCE_PATTERN = "ChatGPT Image 2026*.png"
OUT_DIR = Path("assets/cat-poses")
CANVAS = 512
MARGIN = 34

POSES = {
    "default": (43, 18, 190, 228),
    "lookLeft": (270, 18, 180, 228),
    "lookRight": (490, 18, 185, 228),
    "lookup": (690, 18, 185, 230),
    "lowhead": (886, 26, 190, 220),
    "walk": (1120, 24, 170, 230),
    "tease": (35, 288, 245, 210),
    "stand": (290, 288, 155, 220),
    "belly": (495, 315, 365, 185),
    "pounce": (880, 308, 200, 190),
    "bored": (1120, 300, 155, 200),
    "lick": (55, 545, 180, 180),
    "sleep": (290, 545, 315, 180),
    "loaf": (665, 535, 200, 185),
    "peek": (910, 535, 165, 190),
    "surprise": (1120, 535, 160, 190),
    "petting": (45, 775, 240, 170),
    "wandStand": (315, 770, 145, 190),
    "box": (600, 760, 180, 190),
    "lie": (810, 785, 315, 170),
    "back": (1122, 760, 145, 200),
    "eat": (45, 995, 185, 170),
    "drink": (290, 985, 220, 180),
    "butterfly": (610, 980, 175, 174),
    "wash": (850, 980, 165, 176),
    "stretch": (1075, 980, 210, 190),
}

def find_source():
    matches = sorted(Path(".").glob(SOURCE_PATTERN), key=lambda path: path.stat().st_mtime, reverse=True)
    if not matches:
        raise SystemExit(f"missing source matching: {SOURCE_PATTERN}")
    return matches[0]


def background_color(crop):
    patch = 12
    h, w = crop.shape[:2]
    corners = [
        crop[:patch, :patch],
        crop[:patch, w - patch:],
        crop[h - patch:, :patch],
        crop[h - patch:, w - patch:],
    ]
    samples = [np.median(corner.reshape(-1, 3), axis=0) for corner in corners]
    return np.median(np.array(samples), axis=0)


def restore_internal_details(alpha):
    binary = (alpha > 12).astype(np.uint8)
    h, w = binary.shape
    closed = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))
    closed = cv2.dilate(closed, np.ones((3, 3), np.uint8), iterations=1)
    flood = closed.copy()
    mask = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(flood, mask, (0, 0), 1)
    holes = ((flood == 0) & (closed == 0)).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(holes, 8)

    restored = alpha.copy()
    for label in range(1, count):
        area = stats[label, cv2.CC_STAT_AREA]
        width = stats[label, cv2.CC_STAT_WIDTH]
        height = stats[label, cv2.CC_STAT_HEIGHT]
        if area <= 4800 and width <= w * 0.45 and height <= h * 0.45:
            restored[labels == label] = 255
    return restored


def make_alpha(crop):
    bg = background_color(crop).astype(np.float32)
    diff = crop.astype(np.float32) - bg
    dist = np.sqrt(np.sum(diff * diff, axis=2))
    gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
    sat = hsv[:, :, 1]
    h, w = crop.shape[:2]

    bg_like = ((dist < 42) & (sat < 50) & (gray < 118)).astype(np.uint8)
    bg_like = cv2.morphologyEx(bg_like, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    flood = bg_like.copy()
    mask = np.zeros((h + 2, w + 2), np.uint8)

    for x in range(w):
      if flood[0, x]:
          cv2.floodFill(flood, mask, (x, 0), 2)
      if flood[h - 1, x]:
          cv2.floodFill(flood, mask, (x, h - 1), 2)
    for y in range(h):
      if flood[y, 0]:
          cv2.floodFill(flood, mask, (0, y), 2)
      if flood[y, w - 1]:
          cv2.floodFill(flood, mask, (w - 1, y), 2)

    alpha = np.where(flood == 2, 0, 255).astype(np.uint8)
    alpha[:2, :] = 0
    alpha[-2:, :] = 0
    alpha[:, :2] = 0
    alpha[:, -2:] = 0

    count, labels, stats, _ = cv2.connectedComponentsWithStats((alpha > 0).astype(np.uint8), 8)
    if count > 1:
        largest = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
        keep = (labels == largest)
        for label in range(1, count):
            area = stats[label, cv2.CC_STAT_AREA]
            if label != largest and area > 260:
                keep |= labels == label
        alpha = np.where(keep, 255, 0).astype(np.uint8)

    alpha = cv2.morphologyEx(alpha, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    alpha = cv2.GaussianBlur(alpha, (0, 0), 0.55)
    alpha[alpha < 20] = 0
    return alpha


def trim_and_place(rgba):
    alpha = rgba[:, :, 3]
    ys, xs = np.where(alpha > 12)
    if len(xs) == 0 or len(ys) == 0:
        return np.zeros((CANVAS, CANVAS, 4), dtype=np.uint8)

    x0, x1 = xs.min(), xs.max() + 1
    y0, y1 = ys.min(), ys.max() + 1
    subject = rgba[y0:y1, x0:x1]
    h, w = subject.shape[:2]
    scale = min((CANVAS - MARGIN * 2) / w, (CANVAS - MARGIN * 2) / h)
    nw = max(1, int(round(w * scale)))
    nh = max(1, int(round(h * scale)))
    subject = cv2.resize(subject, (nw, nh), interpolation=cv2.INTER_AREA)

    canvas = np.zeros((CANVAS, CANVAS, 4), dtype=np.uint8)
    ox = (CANVAS - nw) // 2
    oy = (CANVAS - nh) // 2
    canvas[oy:oy + nh, ox:ox + nw] = subject
    return canvas


def main():
    source = find_source()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    image = cv2.imdecode(np.fromfile(str(source), dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise SystemExit(f"cannot read source: {source}")

    for name, (x, y, w, h) in POSES.items():
        crop = image[y:y + h, x:x + w].copy()
        alpha = make_alpha(crop)
        rgba = cv2.cvtColor(crop, cv2.COLOR_BGR2RGBA)
        rgba[:, :, 3] = alpha
        canvas = trim_and_place(rgba)
        Image.fromarray(canvas, "RGBA").save(OUT_DIR / f"{name}.png")
        print(f"wrote {OUT_DIR / f'{name}.png'}")


if __name__ == "__main__":
    main()
