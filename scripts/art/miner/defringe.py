"""
Clean the magenta-key cut of sliced sprites in public/images/art, in place.

The slicer (slice.mjs) keys painted JPEG sheets whose paint meets the magenta within ~1 px, so its alpha ramp barely
engages: sprites come out with a near 0/255 alpha, which left a 1-2 px rim of pink / near-white pixels (the art's
edge blended into the magenta background) and a stair-stepped outline. This:
  1. peels rim pixels that are pinker or much lighter than the paint just inside them (a white sparkle stays: the paint
     inside it is white too),
  2. bleeds the inner paint colour outward so no partially transparent pixel can carry key colour,
  3. rebuilds the alpha from a smoothed contour (4x supersampled, then box-averaged) for an anti-aliased edge.
Sprites that already carry a real soft edge (glows, smoke) are skipped, as are those with no fringe to speak of.
Run it on the slicer's output, not twice on the same file (each pass shaves a little): `git show <rev>:<path>` if in doubt.
Many committed sprites were edited after slicing, so never re-slice them to "get the originals" back.
  python scripts/art/miner/defringe.py load/frame ore/gold ...   # names under public/images/art, no extension
  python scripts/art/miner/defringe.py --all [--dry]             # every sprite whose rim scores as fringed
After load/*: node scripts/art/miner/loadbar.mjs (the splash copies).
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
DIR = ROOT / 'public/images/art'
SOFT_SKIP = 0.6   # soft-alpha px per rim px above which the edge is already painted soft
BAD_MIN = 0.10    # share of the outer rim that must read as fringe for --all to touch a sprite
SS = 4  # supersampling for the contour


def dilate(mask, n=1):
    m = mask.copy()
    for _ in range(n):
        p = np.pad(m, 1)
        m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return m


def erode(mask, n=1):
    return ~dilate(~mask, n)


def bleed(rgb, known, iters=12):
    """Fill unknown pixels with the mean colour of known neighbours, ring by ring."""
    rgb = rgb.copy()
    known = known.copy()
    for _ in range(iters):
        if known.all():
            break
        p = np.pad(rgb * known[..., None], ((1, 1), (1, 1), (0, 0)))
        k = np.pad(known.astype(float), 1)
        s = np.zeros_like(rgb)
        c = np.zeros(known.shape)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy == dx == 0:
                    continue
                s += p[1 + dy:p.shape[0] - 1 + dy, 1 + dx:p.shape[1] - 1 + dx]
                c += k[1 + dy:k.shape[0] - 1 + dy, 1 + dx:k.shape[1] - 1 + dx]
        grow = (~known) & (c > 0)
        rgb[grow] = s[grow] / c[grow, None]
        known = known | grow
    return rgb


def clean(name, force=True, dry=False):
    path = DIR / f'{name}.webp'
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im).astype(float)
    rgb, alpha = a[..., :3], a[..., 3]
    solid = alpha > 127
    if solid.all() or erode(solid, 3).sum() < 50:
        return None

    # the paint 3+ px inside the edge is the reference for what the rim should have been
    deep = erode(solid, 3)
    ref = bleed(rgb, deep, iters=6)
    lum = rgb @ [0.299, 0.587, 0.114]
    rlum = ref @ [0.299, 0.587, 0.114]
    pink = (rgb[..., 0] + rgb[..., 2]) / 2 - rgb[..., 1]
    rpink = (ref[..., 0] + ref[..., 2]) / 2 - ref[..., 1]
    rim = solid & ~erode(solid, 2)
    bad = rim & ((pink > rpink + 22) | (lum > rlum + 45))
    # a speck or a thin line has no inside of its own: its 'reference' would be some far-off paint, so leave it be
    bad &= dilate(deep, 4)
    # a pixel touching the background on its outer side is mixed with key no matter what it looks like
    outer = solid & ~erode(solid, 1)
    soft_ratio = ((alpha > 0) & (alpha < 255)).sum() / max(outer.sum(), 1)
    bad_share = (outer & bad).sum() / max(outer.sum(), 1)
    if soft_ratio > SOFT_SKIP or (not force and bad_share < BAD_MIN):
        return ('skip', name, bad_share, soft_ratio)
    if dry:
        return ('would', name, bad_share, soft_ratio)
    near = dilate(deep, 4)  # speck and thin-line zones are left at their keyed shape
    keep = solid & ~bad & ~(outer & near)
    # drop crumbs the peel isolated
    keep &= dilate(erode(keep, 1), 1) | ~near

    colour = bleed(rgb, keep & erode(solid, 1), iters=8)

    # smooth contour: upsample the mask, blur, threshold, average back down. Grow by half a pixel so the peel does not
    # thin the dark outline more than the rim that was taken off.
    m = Image.fromarray((keep * 255).astype(np.uint8)).resize((im.width * SS, im.height * SS), Image.BILINEAR)
    m = m.filter(ImageFilter.GaussianBlur(SS * 0.9))
    hi = (np.asarray(m).astype(float) > 0.42 * 255).astype(np.uint8) * 255
    soft = Image.fromarray(hi).resize(im.size, Image.BOX)
    na = np.asarray(soft).astype(float)
    na = np.where(near, na, np.maximum(na, solid * 255.0))  # specks keep their keyed size

    out = np.dstack([np.clip(colour, 0, 255), na]).astype(np.uint8)
    out[na == 0, :3] = 0
    before = path.stat().st_size
    Image.fromarray(out, 'RGBA').save(path, 'WEBP', quality=90, alpha_quality=100, method=6)
    return ('done', name, bad_share, soft_ratio, before, path.stat().st_size)


if __name__ == '__main__':
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    dry = '--dry' in sys.argv
    if '--all' in sys.argv:
        names = sorted(str(p.relative_to(DIR).with_suffix('')).replace('\\', '/') for p in DIR.rglob('*.webp'))
    else:
        names = args
    tb = ta = 0
    for n in names:
        r = clean(n, force='--all' not in sys.argv, dry=dry)
        if not r:
            continue
        line = f'{r[0]:5} {r[1]:28} fringe {r[2] * 100:5.1f}%  soft {r[3]:4.2f}'
        if r[0] == 'done':
            tb += r[4]; ta += r[5]; line += f'  {r[4]} -> {r[5]} B'
        print(line)
    if tb:
        print(f'total {tb} -> {ta} bytes')
