# -*- coding: utf-8 -*-
"""生成应用图标（多尺寸 .ico），纯 PIL 绘制，不依赖外部素材。"""

import os

from PIL import Image, ImageDraw

SIZE = 256
OUT_DIR = os.path.dirname(os.path.abspath(__file__))


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def rounded_mask(size, radius):
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return mask


def build_icon(size=256):
    scale = size / 256.0
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # 背景：青绿渐变圆角方块
    top = (24, 178, 170)
    bottom = (12, 108, 104)
    grad = Image.new("RGB", (1, size))
    gd = ImageDraw.Draw(grad)
    for y in range(size):
        gd.point((0, y), lerp(top, bottom, y / max(1, size - 1)))
    grad = grad.resize((size, size))
    mask = rounded_mask(size, int(44 * scale))
    img.paste(grad, (0, 0), mask)

    # 细高光，让方块更有体积感
    hi = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hi)
    hd.ellipse(
        [-size * 0.35, -size * 0.75, size * 0.9, size * 0.3],
        fill=(255, 255, 255, 26),
    )
    img.alpha_composite(Image.composite(hi, Image.new("RGBA", (size, size), (0, 0, 0, 0)), mask))

    # 白色文档卡片
    d = ImageDraw.Draw(img)
    card = [int(58 * scale), int(48 * scale), int(198 * scale), int(208 * scale)]
    d.rounded_rectangle(card, radius=int(18 * scale), fill=(255, 255, 255, 252))

    # 文档里的三条内容行
    line_color = (14, 124, 120, 255)
    x0 = int(82 * scale)
    widths = [int(86 * scale), int(70 * scale), int(52 * scale)]
    for i, w in enumerate(widths):
        y0 = int((92 + i * 34) * scale)
        h = int(13 * scale)
        d.rounded_rectangle(
            [x0, y0, x0 + w, y0 + h], radius=int(h / 2), fill=line_color if i == 0 else (150, 210, 206, 255)
        )

    # 右下角的"步骤对勾"
    cx, cy, r = int(176 * scale), int(176 * scale), int(23 * scale)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255, 255))
    d.line(
        [(cx - int(10 * scale), cy), (cx - int(3 * scale), cy + int(9 * scale)),
         (cx + int(12 * scale), cy - int(9 * scale))],
        fill=(12, 108, 104, 255),
        width=max(2, int(5 * scale)),
        joint="curve",
    )

    return img


def main():
    base = build_icon(256)
    base.save(os.path.join(OUT_DIR, "icon_256.png"))
    sizes = [(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)]
    frames = [build_icon(s).resize((s, s), Image.LANCZOS) for s, _ in sizes]
    ico_path = os.path.join(OUT_DIR, "icon.ico")
    frames[0].save(ico_path, format="ICO", sizes=[(s, s) for s in (256, 128, 64, 48, 32, 16)])
    print("icon written:", ico_path, os.path.getsize(ico_path), "bytes")


if __name__ == "__main__":
    main()
