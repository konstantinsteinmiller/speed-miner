"""
The press kit (roadmap #press-1) into presskit/: a page, screenshots, key art, transparent logos, the trailer and a
fact sheet, plus presskit.zip. Nothing is published: host the folder wherever you like (itch, a Drive folder, Pages).
    python scripts/presskit.py
Needs the finished screenshots (promotion/screenshots), covers (promotion/) and the trailer (preview-videos/).
"""
import html
import re
import shutil
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'presskit'
PAINTED = ROOT / 'art-sheets' / 'painted'

LINKS = [
    ('Play on itch.io', 'https://konstantinsteinmiller.itch.io/speed-miner'),
    ('Play in the browser (GitHub Pages)', 'https://konstantinsteinmiller.github.io/speed-miner/'),
    ('Developer on itch.io', 'https://konstantinsteinmiller.itch.io/'),
    ('Source', 'https://github.com/konstantinsteinmiller/speed-miner'),
]
FACTS = [
    ('Developer', 'Konstantin'),
    ('Released', 'November 2026'),
    ('Genre', 'Incremental mining / arcade'),
    ('Platforms', 'Web browser, desktop and mobile'),
    ('Price', 'Free'),
    ('Languages', '39'),
    ('Game jam', 'Submitted to Slapjam #3'),
    ('Made with', 'Vue and plain canvas; art generated with AI image tools, trailer narration by an AI voice'),
]
FEATURES = [
    'Steer a drill through rock, grab ores, gems and relics, and get winched back up when the fuel dies',
    'Upgrades that make every dive faster than the last',
    'Magnet, laser and blast bore heads that unlock by depth',
    'Last Dash: one wild final push when the tank is nearly empty',
    'A hidden dwarf town, 36 relics to collect, and the Moon at 500 m',
    'An endless world to the left and right',
]


def section(name):
    text = (ROOT / 'description.md').read_text(encoding='utf-8')
    found = re.search(rf'^## {name}\s*\n(.*?)(?=^## |\Z)', text, re.S | re.M)
    return found.group(1).strip() if found else ''


def keyed_logo():
    """The wordmark cut from the large painting on magenta, with a soft edge and no pink rim."""
    im = np.array(Image.open(PAINTED / 'logo.jpg').convert('RGB')).astype(float)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    alpha = np.clip((np.sqrt((255 - r) ** 2 + g ** 2 + (255 - b) ** 2) - 80) / 55, 0, 1)
    pink = (r > 170) & (b > 150) & (np.abs(r - b) <= 85)
    m = np.minimum(r, b) - g
    alpha = np.where(pink, np.minimum(alpha, 1 - np.clip((m - 45) / 30, 0, 1)), alpha)
    a = Image.fromarray((alpha * 255).astype(np.uint8))
    inner = np.array(a.point(lambda v: 255 if v > 128 else 0).filter(ImageFilter.MinFilter(9)))
    rim = (alpha > 0.08) & (inner == 0) & (m > 8)
    excess = np.clip(m, 0, None)
    im[..., 0] = np.where(rim, r - excess * 0.35, r)
    im[..., 2] = np.where(rim, b - excess * 1.05, b)
    a = a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    out = Image.fromarray(np.dstack([np.clip(im, 0, 255), np.array(a)]).astype(np.uint8), 'RGBA')
    return out.crop(out.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox())


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    for d in ('screenshots', 'art', 'logos', 'trailer'):
        (OUT / d).mkdir(parents=True)

    shots = sorted((ROOT / 'promotion' / 'screenshots').glob('*.png'))
    for f in shots:
        shutil.copy(f, OUT / 'screenshots' / f'speed-miner-{f.name}')

    art = {
        'key-art-town-1920x1080.jpg': ROOT / 'promotion' / 'speed-miner-1920x1080.jpg',
        'key-art-town-1920x1080-logo.jpg': ROOT / 'promotion' / 'speed-miner-1920x1080-logo.jpg',
        'key-art-hero-1920x1080.jpg': ROOT / 'promotion' / 'A' / 'speed-miner-1920x1080.jpg',
        'key-art-hero-1920x1080-logo.jpg': ROOT / 'promotion' / 'A' / 'speed-miner-1920x1080-logo.jpg',
        'key-art-portrait-1080x1920-logo.jpg': ROOT / 'promotion' / 'speed-miner-1080x1920-logo.jpg',
        'key-art-square-800x800-logo.jpg': ROOT / 'promotion' / 'speed-miner-800x800-logo.jpg',
    }
    for name, src in art.items():
        shutil.copy(src, OUT / 'art' / name)

    logo = keyed_logo()
    logo.save(OUT / 'logos' / 'speed-miner-logo-transparent.png')
    logo.resize((600, round(logo.height * 600 / logo.width)), Image.LANCZOS).save(OUT / 'logos' / 'speed-miner-logo-transparent-600.png')
    icon = Image.open(PAINTED / 'app-icon.jpg').convert('RGB')
    icon.save(OUT / 'logos' / 'speed-miner-icon-1024.png')

    ffmpeg = next(ROOT.glob('node_modules/.pnpm/ffmpeg-static*/node_modules/ffmpeg-static/ffmpeg.exe'))
    trailer = OUT / 'trailer' / 'speed-miner-trailer-1080p.mp4'
    subprocess.run([str(ffmpeg), '-y', '-loglevel', 'error', '-i', str(ROOT / 'preview-videos' / 'speed-miner-cinematic-trailer.mp4'),
                    '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-maxrate', '6M', '-bufsize', '12M', '-pix_fmt', 'yuv420p',
                    '-c:a', 'copy', '-movflags', '+faststart', str(trailer)], check=True)
    subprocess.run([str(ffmpeg), '-y', '-loglevel', 'error', '-ss', '0.9', '-i', str(trailer), '-frames:v', '1', '-q:v', '3', str(OUT / 'trailer' / 'poster.jpg')], check=True)

    pitch = section('Short description').split('\n')[0]
    about = section('Description')
    controls = section('Controls')

    sheet = [f'# Speed Miner: fact sheet', '', f'**{pitch}**', '', about, '', '## Facts', '']
    sheet += [f'- **{k}:** {v}' for k, v in FACTS]
    sheet += ['', '## Features', ''] + [f'- {f}' for f in FEATURES]
    sheet += ['', '## Links', ''] + [f'- {k}: {v}' for k, v in LINKS]
    sheet += ['', '## Controls', '', controls, '', '## Use of these files', '', 'Free to use in articles, videos and streams about Speed Miner.', '']
    (OUT / 'factsheet.md').write_text('\n'.join(sheet), encoding='utf-8')

    e = html.escape
    mb = lambda p: f'{p.stat().st_size / 1048576:.1f} MB'

    def tiles(folder, cls=''):
        return ''.join(
            f'<figure class="{cls}"><a href="{folder}/{f.name}" download><img loading="lazy" src="{folder}/{f.name}" alt="{e(f.stem)}"></a>'
            f'<figcaption>{f.name}<br><small>{Image.open(f).width}×{Image.open(f).height} · {mb(f)}</small></figcaption></figure>'
            for f in sorted((OUT / folder).glob('*')) if f.suffix in ('.png', '.jpg'))

    page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Speed Miner: press kit</title>
<style>
:root{{--ink:#3b2416;--paper:#fbeccc;--soil:#2a170c;--gold:#ffd23f;--green:#2f8a2c}}
*{{box-sizing:border-box}} body{{margin:0;background:var(--soil);color:var(--ink);font:16px/1.55 'Baloo 2','Segoe UI',system-ui,sans-serif}}
main{{max-width:1000px;margin:0 auto;background:var(--paper);padding:0 28px 40px}}
header{{margin:0 -28px;background:#1d6c7d;text-align:center;padding:28px}} header img{{max-width:min(420px,80%)}}
h2{{border-bottom:3px solid var(--ink);padding-bottom:4px;margin-top:36px}}
.pitch{{font-size:1.5rem;font-weight:800;text-align:center;margin:24px 0 8px}}
.btns{{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:16px 0}}
a.btn{{background:var(--green);color:#fff;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:800;border:3px solid var(--ink)}}
video{{width:100%;border:3px solid var(--ink);border-radius:10px;background:#000}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}}
figure{{margin:0}} figure img{{width:100%;border:3px solid var(--ink);border-radius:8px;display:block}}
figure.logo img{{background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/24px 24px;max-height:220px;object-fit:contain}}
figcaption{{font-size:.85rem}} table{{border-collapse:collapse;width:100%}} td{{border-bottom:1px solid #c9a56a;padding:6px 8px;vertical-align:top}} td:first-child{{font-weight:800;width:11rem}}
pre{{white-space:pre-wrap;font:inherit}}
</style></head><body><main>
<header><img src="logos/speed-miner-logo-transparent.png" alt="Speed Miner"></header>
<p class="pitch">{e(pitch)}</p>
<div class="btns"><a class="btn" href="{LINKS[0][1]}">Play now</a><a class="btn" href="trailer/{trailer.name}" download>Download trailer ({mb(trailer)})</a><a class="btn" href="presskit.zip" download>Download everything (.zip)</a></div>
<h2>Trailer</h2>
<video controls preload="none" poster="trailer/poster.jpg" src="trailer/{trailer.name}"></video>
<h2>About</h2><p>{e(about)}</p>
<h2>Fact sheet</h2><table>{''.join(f'<tr><td>{e(k)}</td><td>{e(v)}</td></tr>' for k, v in FACTS)}</table>
<h2>Features</h2><ul>{''.join(f'<li>{e(f)}</li>' for f in FEATURES)}</ul>
<h2>Where to play</h2><ul>{''.join(f'<li>{e(k)}: <a href="{v}">{v}</a></li>' for k, v in LINKS)}</ul>
<h2>Screenshots</h2><div class="grid">{tiles('screenshots')}</div>
<h2>Key art</h2><div class="grid">{tiles('art')}</div>
<h2>Logos and icon</h2><div class="grid">{tiles('logos', 'logo')}</div>
<h2>Use of these files</h2><p>Free to use in articles, videos and streams about Speed Miner.</p>
</main></body></html>'''
    (OUT / 'index.html').write_text(page, encoding='utf-8')
    archive = shutil.make_archive(str(ROOT / 'presskit'), 'zip', ROOT, 'presskit')
    shutil.copy(archive, OUT / 'presskit.zip')  # beside the page, so its link works wherever the folder is hosted
    print(f'presskit/: {sum(1 for p in OUT.rglob("*") if p.is_file())} files, trailer {mb(trailer)}; presskit.zip {mb(Path(archive))}')


main()
