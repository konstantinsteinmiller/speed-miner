"""
Cuts the store covers (roadmap #120) from the painted masters into promotion/.
    python scripts/art/miner/promo.py [scene]          default scene: dwarfs
Every size comes from the master nearest its shape (a little is trimmed, never stretched). Clean files carry no text
(Poki wants that); `-logo` files carry the game's painted logo, never in the top-left corner (portal badges sit there).
"""
import sys
from pathlib import Path
from PIL import Image, ImageEnhance, ImageFilter, ImageFile

ImageFile.MAXBLOCK = 1 << 24
ROOT = Path(__file__).resolve().parents[3]
MASTERS = ROOT / 'art-sheets' / 'promotion' / 'painted'
OUT = ROOT / 'promotion' / (sys.argv[2] if len(sys.argv) > 2 else '')   # `plain A` writes the plain set to promotion/A
SCENE = sys.argv[1] if len(sys.argv) > 1 else 'dwarfs'

BOTH = ('clean', 'logo')
JPG_WEBP = ('jpg', 'webp')
# width, height, master shape, formats, variants
SIZES = [
    (1920, 1080, '16x9', JPG_WEBP, BOTH),
    (800, 800, '1x1', JPG_WEBP, BOTH),
    (1080, 1920, '9x16', ('jpg',), BOTH),
    (800, 1200, '2x3', ('webp',), BOTH),
    (1360, 850, '16x9', ('jpg',), ('logo',)),
    (800, 450, '16x9', ('webp',), ('logo',)),
    (400, 225, '16x9', ('jpg',), ('logo',)),
    (512, 512, '1x1', ('jpg',), ('logo',)),
    (628, 628, '1x1', ('jpg',), ('logo',)),
    (512, 384, '4x3', ('jpg',), ('logo',)),
    (512, 340, '4x3', ('jpg',), ('logo',)),
]
# where the trim is taken from, as fractions (0.5 = evenly from both sides)
CROP_AT = {'16x9': (0.62, 0.5), '4x3': (0.5, 0.5), '1x1': (0.5, 0.5), '9x16': (0.5, 0.5), '2x3': (0.5, 0.5)}
# logo: width as a share of the cover, and the corner or edge it stands on (x, y: 0 = left/top, 1 = right/bottom)
LOGO = {
    '16x9': (0.31, 0.01, 0.99),   # bottom left: rocks and a house, the dwarfs stay free
    '4x3': (0.35, 0.01, 0.99),
    '1x1': (0.33, 0.995, 0.01),   # top right: only flying rocks there
    '9x16': (0.46, 0.5, 0.998),   # bottom centre, over the foreground rocks and the dwarfs' feet
    '2x3': (0.42, 0.5, 0.998),
}


def cut(master, w, h, at):
    mw, mh = master.size
    scale = max(w / mw, h / mh)
    cw, ch = w / scale, h / scale
    left, top = (mw - cw) * at[0], (mh - ch) * at[1]
    img = master.resize((w, h), Image.LANCZOS, box=(left, top, left + cw, top + ch))
    # a colour lift: the painting is hazy beside other tiles at card size
    img = ImageEnhance.Contrast(ImageEnhance.Color(img).enhance(1.28)).enhance(1.1)
    # a light sharpen: the largest sizes are about 1.4x the painting
    # (upscaled sizes need more; the threshold keeps the flat paper grain from turning into speckle)
    return img.filter(ImageFilter.UnsharpMask(radius=1.3, percent=130, threshold=4) if scale > 1.05 else ImageFilter.UnsharpMask(radius=1.0, percent=60, threshold=3))


def with_logo(img, shape, logo):
    share, ax, ay = LOGO[shape]
    w = round(img.width * share)
    mark = logo.resize((w, round(logo.height * w / logo.width)), Image.LANCZOS)
    pad = round(img.width * 0.012)
    x = round(pad + (img.width - mark.width - 2 * pad) * ax)
    y = round(pad + (img.height - mark.height - 2 * pad) * ay)
    shadow = Image.new('RGBA', img.size, (0, 0, 0, 0))
    dark = Image.new('RGBA', mark.size, (20, 10, 4, 255))
    dark.putalpha(mark.getchannel('A').point(lambda a: int(a * 0.6)))
    shadow.paste(dark, (x, y + pad // 2))
    out = Image.alpha_composite(img.convert('RGBA'), shadow.filter(ImageFilter.GaussianBlur(max(2, pad * 0.8))))
    out.alpha_composite(mark, (x, y))
    return out.convert('RGB'), (x, y, mark.width, mark.height)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    logo = Image.open(ROOT / 'public/images/art/brand/logo.webp').convert('RGBA')
    logo = logo.crop(logo.getchannel('A').getbbox())
    masters = {s: Image.open(next(MASTERS.glob(f'{SCENE}-{s}.[jp][pn]g'))).convert('RGB') for s in {x[2] for x in SIZES}}
    written = 0
    for w, h, shape, formats, variants in SIZES:
        base = cut(masters[shape], w, h, CROP_AT[shape])
        for variant in variants:
            img = base
            if variant == 'logo':
                img, (x, y, lw, lh) = with_logo(base, shape, logo)
                assert not (x < w / 2 and y < h / 2 and y + lh < h / 2), f'{w}x{h}: the logo sits in the top-left corner'
            name = f'speed-miner-{w}x{h}' + ('-logo' if variant == 'logo' else '')
            for ext in formats:
                kw = {'quality': 92, 'subsampling': 0, 'optimize': True} if ext == 'jpg' else {'quality': 92, 'method': 6}
                img.save(OUT / f'{name}.{ext}', **kw)
                written += 1
    print(f'{written} files in {OUT}')


main()
