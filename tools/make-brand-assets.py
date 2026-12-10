#!/usr/bin/env python3
"""生成「经穴图志」品牌图标：应用图标、印章、启动图、Android 各密度资源。

用法：python tools/make-brand-assets.py
字体：优先 Noto Serif SC（SIL OFL 1.1），Windows 常见路径；只用其字形，不随包分发字体文件。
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
TEAL = (94, 224, 192)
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


def seal_layer(size, glyph_ratio=0.60, radius_ratio=0.20, pad_ratio=0.045):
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
    txt = '经'
    bbox = d.textbbox((0, 0), txt, font=f)
    gw, gh = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text(((w - gw) / 2 - bbox[0], (w - gh) / 2 - bbox[1] - int(w * 0.004)),
           txt, font=f, fill=IVORY + (255,))
    return img.resize((size, size), Image.LANCZOS)


def app_icon(size, seal_ratio=0.64, round_mask=False):
    w = size * SS
    bg = radial_bg(w, w).convert('RGBA')
    # 暖色微光
    glow = Image.new('RGBA', (w, w), (0, 0, 0, 0))
    gr = int(w * 0.36)
    ImageDraw.Draw(glow).ellipse([w / 2 - gr, w / 2 - gr, w / 2 + gr, w / 2 + gr],
                                 fill=(150, 45, 35, 46))
    bg.alpha_composite(glow.filter(ImageFilter.GaussianBlur(w * 0.05)))
    seal = seal_layer(int(w * seal_ratio))
    bg.alpha_composite(seal, (int((w - seal.width) / 2), int((w - seal.height) / 2)))
    out = bg.resize((size, size), Image.LANCZOS)
    if round_mask:
        mask = Image.new('L', (size * SS, size * SS), 0)
        ImageDraw.Draw(mask).ellipse([0, 0, size * SS - 1, size * SS - 1], fill=255)
        out.putalpha(mask.resize((size, size), Image.LANCZOS))
    return out


def draw_spaced(d, center_x, top, text, f, fill, spacing):
    widths = [d.textlength(ch, font=f) for ch in text]
    total = sum(widths) + spacing * (len(text) - 1)
    x = center_x - total / 2
    for ch, cw in zip(text, widths):
        d.text((x, top), ch, font=f, fill=fill, anchor='lt')
        x += cw + spacing


def splash_image(w, h):
    img = radial_bg(w, h).convert('RGBA')
    d = ImageDraw.Draw(img)
    md = min(w, h)
    seal_sz = int(md * (0.27 if w > h else 0.22))
    seal = seal_layer(seal_sz)
    sx = (w - seal_sz) // 2
    sy = int(h * 0.40 - seal_sz / 2)
    img.alpha_composite(seal, (sx, sy))
    name_f = font(int(md * (0.072 if w > h else 0.062)))
    draw_spaced(d, w / 2, sy + seal_sz + md * 0.055, '经穴图志', name_f, IVORY + (235,), md * 0.012)
    sub_f = font(int(md * 0.026), weight=500)
    sub = '经络穴位 · 3D 解剖图谱'
    sub_w = d.textlength(sub, font=sub_f)
    d.text(((w - sub_w) / 2, sy + seal_sz + md * 0.055 + name_f.size * 1.55),
           sub, font=sub_f, fill=(180, 200, 215, 190))
    return img.convert('RGB')


def lockup():
    w, h = 1440, 460
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    seal = seal_layer(300)
    img.alpha_composite(seal, (40, (h - 300) // 2))
    d = ImageDraw.Draw(img)
    f1 = font(112)
    d.text((400, 104), '经穴图志', font=f1, fill=IVORY + (255,))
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
    # 品牌资产
    save(app_icon(1024), os.path.join(BRAND, 'app-icon-1024.png'))
    save(app_icon(512), os.path.join(BRAND, 'app-icon-512.png'))
    save(app_icon(180), os.path.join(BRAND, 'apple-touch-180.png'))
    save(app_icon(64), os.path.join(BRAND, 'favicon-64.png'))
    save(seal_layer(512), os.path.join(BRAND, 'seal-512.png'))
    save(seal_layer(256), os.path.join(BRAND, 'seal-256.png'))
    save(lockup(), os.path.join(BRAND, 'lockup.png'))

    # Android 传统图标 + 圆形图标
    legacy = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
    for dpi, sz in legacy.items():
        save(app_icon(sz, seal_ratio=0.72), os.path.join(RES, 'mipmap-' + dpi, 'ic_launcher.png'))
        save(app_icon(sz, seal_ratio=0.66, round_mask=True), os.path.join(RES, 'mipmap-' + dpi, 'ic_launcher_round.png'))
    # 自适应图标前景：把深色底也画进前景，避免部分 ROM 忽略 background 层显示白底
    fg = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}
    for dpi, sz in fg.items():
        save(app_icon(sz, seal_ratio=0.58), os.path.join(RES, 'mipmap-' + dpi, 'ic_launcher_foreground.png'))
        # 背景层兜底（部分启动器会用它，保留整张深色位图）
        save(radial_bg(sz, sz), os.path.join(RES, 'mipmap-' + dpi, 'ic_launcher_bg.png'))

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
    save(app_icon(512), os.path.join(store, 'icon-512.png'))
    print('done')


if __name__ == '__main__':
    main()