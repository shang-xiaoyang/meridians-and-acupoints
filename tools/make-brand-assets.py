#!/usr/bin/env python3
"""生成「循经识穴」品牌图标：应用图标、印章、启动图、Android 各密度资源。

用法：python tools/make-brand-assets.py
字体：优先 Noto Serif SC（SIL OFL 1.1），Windows 常见路径；只用其字形，不随包分发字体文件。

设计：宣纸底 + 墨色人形剪影 + 朱红任脉 + 三枚穴位点（中枚金色）。
图标满版、无深色边框，避免启动器遮罩后被看成「黑边」。
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'app', 'android', 'app', 'src', 'main', 'res')
BRAND = os.path.join(ROOT, 'assets', 'brand')

FONT_CANDIDATES = [
    r'C:\Windows\Fonts\NotoSerifSC-VF.ttf',
    r'C:\Windows\Fonts\NotoSerifSC-Regular.otf',
    r'C:\Windows\Fonts\SourceHanSerifSC-Regular.otf',
    r'C:\Windows\Fonts\simsun.ttc',
]

INK_CENTER = (14, 32, 51)
INK_EDGE = (5, 11, 18)
RED_TOP = (176, 52, 42)
RED_BOT = (136, 34, 28)
IVORY = (246, 235, 215)
PAPER_C = (252, 246, 232)
PAPER_E = (232, 219, 194)
FIGURE_INK = (86, 70, 52)
MERIDIAN = (161, 49, 39)
NODE_DARK = (124, 32, 25)
NODE_GOLD = (178, 124, 50)
SS = 4  # supersampling


def find_font():
    for p in FONT_CANDIDATES:
        if os.path.exists(p):
            return p
    raise SystemExit('找不到中文字体，请安装 Noto Serif SC 或修改 FONT_CANDIDATES')


FONT = find_font()


def font(size, weight=800):
    f = ImageFont.truetype(FONT, size)
    try:
        f.set_variation_by_axes([weight])
    except Exception:
        pass
    return f


def radial_bg(w, h):
    """小图生成径向渐变再放大，避免逐像素处理大图。"""
    small = Image.new('RGB', (256, 256))
    px = small.load()
    cx = cy = 127.5
    maxd = math.hypot(cx, cy)
    for y in range(256):
        for x in range(256):
            t = min(1.0, math.hypot(x - cx, y - cy) / maxd)
            t = t ** 0.85
            px[x, y] = tuple(int(INK_CENTER[i] + (INK_EDGE[i] - INK_CENTER[i]) * t) for i in range(3))
    return small.resize((w, h), Image.LANCZOS)


def paper_bg(size):
    small = Image.new('RGB', (96, 96))
    px = small.load()
    cx = cy = 47.5
    maxd = math.hypot(cx, cy)
    for y in range(96):
        for x in range(96):
            t = min(1.0, math.hypot(x - cx, y - cy) / maxd) ** 1.05
            px[x, y] = tuple(int(PAPER_C[i] + (PAPER_E[i] - PAPER_C[i]) * t) for i in range(3))
    return small.resize((size, size), Image.LANCZOS)


def seal_layer(size, glyph_ratio=0.60, radius_ratio=0.20, pad_ratio=0.045, char='循'):
    w = size * SS
    img = Image.new('RGBA', (w, w), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = int(w * pad_ratio)
    r = int(w * radius_ratio)
    grad = Image.new('RGBA', (w, w), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    span = max(1, w - 2 * pad)
    for y in range(pad, w - pad):
        t = (y - pad) / span
        c = tuple(int(RED_TOP[i] + (RED_BOT[i] - RED_TOP[i]) * t) for i in range(3))
        gd.line([(pad, y), (w - pad, y)], fill=c + (255,))
    mask = Image.new('L', (w, w), 0)
    ImageDraw.Draw(mask).rounded_rectangle([pad, pad, w - pad, w - pad], radius=r, fill=255)
    img.paste(grad, (0, 0), mask)
    inset = int(w * 0.052)
    d.rounded_rectangle([pad + inset, pad + inset, w - pad - inset, w - pad - inset],
                        radius=max(2, r - inset), outline=IVORY + (74,),
                        width=max(2, int(w * 0.0045)))
    f = font(int(w * glyph_ratio))
    bbox = d.textbbox((0, 0), char, font=f)
    gw, gh = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text(((w - gw) / 2 - bbox[0], (w - gh) / 2 - bbox[1] - int(w * 0.004)),
           char, font=f, fill=IVORY + (255,))
    return img.resize((size, size), Image.LANCZOS)


def figure_body(w):
    """正面人形剪影：头、颈、肩、躯干、自然下垂的双臂、双腿。"""
    u = w / 100.0
    m = Image.new('L', (w, w), 0)
    d = ImageDraw.Draw(m)
    d.ellipse([41.4 * u, 11.8 * u, 58.6 * u, 28.6 * u], fill=255)
    d.rectangle([46 * u, 26.6 * u, 54 * u, 33.4 * u], fill=255)
    d.ellipse([33.6 * u, 30.8 * u, 66.4 * u, 45.4 * u], fill=255)
    d.polygon([(36.8 * u, 37.4 * u), (63.2 * u, 37.4 * u), (60.6 * u, 61 * u), (39.4 * u, 61 * u)], fill=255)
    for s in (-1, 1):
        d.line([(50 * u + s * 14.8 * u, 35.4 * u), (50 * u + s * 18.6 * u, 49 * u),
                (50 * u + s * 20 * u, 63.5 * u)], fill=255, width=int(5.9 * u), joint='curve')
        d.ellipse([50 * u + s * 20 * u - 2.95 * u, 60.5 * u, 50 * u + s * 20 * u + 2.95 * u, 66.5 * u], fill=255)
    for s in (-1, 1):
        d.polygon([(50 * u + s * 1.1 * u, 58 * u), (50 * u + s * 10.7 * u, 58 * u),
                   (50 * u + s * 9.7 * u, 88.5 * u), (50 * u + s * 3 * u, 88.5 * u)], fill=255)
    return m.filter(ImageFilter.GaussianBlur(w * 0.0028))


def figure_icon(size, round_mask=False):
    w = size * SS
    img = paper_bg(w).convert('RGBA')
    body = Image.new('RGBA', (w, w), FIGURE_INK + (0,))
    body.putalpha(figure_body(w).point(lambda v: int(v * 0.22)))
    img.alpha_composite(body)
    d = ImageDraw.Draw(img)
    u = w / 100.0
    # 任脉：一条略弯的中线
    d.line([(50 * u, 34 * u), (50.6 * u, 43 * u), (49.4 * u, 52 * u), (50.6 * u, 61 * u), (50 * u, 70 * u)],
           fill=MERIDIAN + (255,), width=max(3, int(w * 0.016)), joint='curve')
    for i, (x, y) in enumerate([(50 * u, 38.5 * u), (50 * u, 49.5 * u), (50 * u, 61 * u)]):
        r = 0.026 * w
        d.ellipse([x - r * 1.7, y - r * 1.7, x + r * 1.7, y + r * 1.7], fill=PAPER_C + (255,))
        d.ellipse([x - r, y - r, x + r, y + r], fill=(NODE_GOLD if i == 1 else NODE_DARK) + (255,))
    out = img.resize((size, size), Image.LANCZOS)
    if round_mask:
        mask = Image.new('L', (size * SS, size * SS), 0)
        ImageDraw.Draw(mask).ellipse([0, 0, size * SS - 1, size * SS - 1], fill=255)
        out.putalpha(mask.resize((size, size), Image.LANCZOS))
    return out


def rounded(img, radius_ratio=0.22):
    w, h = img.size
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], radius=int(w * radius_ratio), fill=255)
    out = img.copy()
    out.putalpha(mask)
    return out


def draw_spaced(d, center_x, top, text, f, fill, spacing):
    widths = [d.textlength(ch, font=f) for ch in text]
    total = sum(widths) + spacing * (len(text) - 1)
    x = center_x - total / 2
    for ch, cw in zip(text, widths):
        d.text((x, top), ch, font=f, fill=fill, anchor='lt')
        x += cw + spacing


def splash_image(w, h):
    """深色底 + 宣纸图标卡：避免夜间启动闪白，也和图标同一套语言。"""
    img = radial_bg(w, h).convert('RGBA')
    md = min(w, h)
    tile = int(md * (0.30 if w > h else 0.26))
    icon = rounded(figure_icon(tile), 0.24)
    sx = (w - tile) // 2
    sy = int(h * 0.40 - tile / 2)
    shadow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        [sx + md * 0.01, sy + md * 0.02, sx + tile + md * 0.01, sy + tile + md * 0.025],
        radius=int(tile * 0.24), fill=(0, 0, 0, 120))
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(md * 0.02)))
    img.alpha_composite(icon, (sx, sy))
    d = ImageDraw.Draw(img)
    name_f = font(int(md * (0.074 if w > h else 0.064)))
    draw_spaced(d, w / 2, sy + tile + md * 0.058, '循经识穴', name_f, IVORY + (238,), md * 0.014)
    sub_f = font(int(md * 0.026), weight=500)
    sub = '经络穴位 · 3D 解剖图谱'
    sub_w = d.textlength(sub, font=sub_f)
    d.text(((w - sub_w) / 2, sy + tile + md * 0.058 + name_f.size * 1.55),
           sub, font=sub_f, fill=(176, 196, 212, 200))
    return img.convert('RGB')


def lockup():
    w, h = 1440, 460
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    tile = 300
    icon = rounded(figure_icon(tile), 0.22)
    img.alpha_composite(icon, (40, (h - tile) // 2))
    d = ImageDraw.Draw(img)
    f1 = font(112)
    d.text((400, 104), '循经识穴', font=f1, fill=IVORY + (255,))
    f2 = font(34, weight=500)
    d.text((406, 250), '经络穴位 · 真实 3D 解剖图谱', font=f2, fill=(160, 190, 210, 230))
    f3 = font(26, weight=500)
    d.text((406, 310), '361 经穴 + 奇穴 · WHO 标准坐标 · GB/T 12346-2021', font=f3, fill=(120, 150, 175, 220))
    return img


def save(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path)
    print('wrote', os.path.relpath(path, ROOT))


def main():
    os.makedirs(BRAND, exist_ok=True)
    # 品牌资产（商店/网页用：不透明纸底）
    save(figure_icon(1024), os.path.join(BRAND, 'app-icon-1024.png'))
    save(figure_icon(512), os.path.join(BRAND, 'app-icon-512.png'))
    save(figure_icon(180), os.path.join(BRAND, 'apple-touch-180.png'))
    save(figure_icon(64), os.path.join(BRAND, 'favicon-64.png'))
    save(seal_layer(512), os.path.join(BRAND, 'seal-512.png'))
    save(seal_layer(256), os.path.join(BRAND, 'seal-256.png'))
    save(lockup(), os.path.join(BRAND, 'lockup.png'))

    # Android 传统图标 + 圆形图标
    legacy = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
    for dpi, sz in legacy.items():
        save(figure_icon(sz), os.path.join(RES, 'mipmap-' + dpi, 'ic_launcher.png'))
        save(figure_icon(sz, round_mask=True), os.path.join(RES, 'mipmap-' + dpi, 'ic_launcher_round.png'))
    # 自适应图标：前景直接用满版纸底图，背景层同色纸底（避免部分 ROM 忽略背景层时露出白底/黑框）
    fg = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}
    for dpi, sz in fg.items():
        save(figure_icon(sz), os.path.join(RES, 'mipmap-' + dpi, 'ic_launcher_foreground.png'))
        save(paper_bg(sz), os.path.join(RES, 'mipmap-' + dpi, 'ic_launcher_bg.png'))

    # 启动图：保持既有尺寸
    splashes = {
        'drawable': (480, 320),
        'drawable-land-mdpi': (480, 320),
        'drawable-land-hdpi': (800, 480),
        'drawable-land-xhdpi': (1280, 720),
        'drawable-land-xxhdpi': (1600, 960),
        'drawable-land-xxxhdpi': (1920, 1280),
        'drawable-port-mdpi': (320, 480),
        'drawable-port-hdpi': (480, 800),
        'drawable-port-xhdpi': (720, 1280),
        'drawable-port-xxhdpi': (960, 1600),
        'drawable-port-xxxhdpi': (1280, 1920),
    }
    for folder, (w, h) in splashes.items():
        save(splash_image(w, h), os.path.join(RES, folder, 'splash.png'))

    # 商店素材
    store = os.path.join(ROOT, 'dist', 'store')
    save(figure_icon(512), os.path.join(store, 'icon-512.png'))
    print('done')


if __name__ == '__main__':
    main()