# Writes report-meta.json (texts + verdicts) consumed by build-report.py. Edit the dicts, re-run both.
import json, os, re, pathlib
here = pathlib.Path(__file__).parent
probe = {}
pf = here / 'probe.txt'
if pf.exists():
    cur = None
    for line in pf.read_text(encoding='utf-8').splitlines():
        if line.startswith('## '): cur = line[3:].strip()
        elif 'OVERALL' in line and cur:
            m = re.search(r'OVERALL (\w+)', line); probe[cur] = m.group(1)
fx = json.loads((here / 'flags.json').read_text(encoding='utf-8')) if (here / 'flags.json').exists() else {}
sharp = {k: (v + (' · ' + fx[k] if k in fx else '')) for k, v in probe.items()}
styles = {
 'gouache': dict(letter='A', name='Toy Diorama Gouache', tag='Chunky hand-painted gouache, wooden-toy shapes',
   palette=[['#8b5a33','Topsoil brown'],['#d96a45','Barn red'],['#ffc12e','Sunny yellow'],['#4fb04a','Meadow green'],['#3a8ee8','Sky blue'],['#3b2416','Ink brown']],
   line='Thick warm-brown brushed outline, about 2% of the image, never pure black.', light='Warm sun from the top left, one painted shadow tone and one highlight per shape.',
   texture='Felt-paper grain with visible gouache strokes.', forbids='Glossy plastic, 3D render look, neon glow, flat vector, hairline outlines.',
   pro='Warmest and most handmade. The thick outline survives thumbnails and is the closest relative of the current cartoon drawing.',
   con='Brush texture is the hardest thing to keep identical over 100+ assets, and paper grain can turn into noise at 390 px.'),
 'clay': dict(letter='B', name='Clay Gloss 3D', tag='Soft glossy claymation render',
   palette=[['#ff9a3d','Candy orange'],['#ffd23f','Butter yellow'],['#5fc8ff','Soft sky'],['#7bd86a','Pistachio'],['#a98467','Cocoa clay'],['#fff3e3','Warm white']],
   line='No outlines. Forms are separated by light and value, edges are soft-rounded.', light='Big top-left softbox, soft ambient occlusion, a white specular glint on every glossy part.',
   texture='Faint fingerprint dimples in modelling clay, satin to glossy surface.', forbids='Outlines, brush strokes, flat vector, neon glow, rust and gritty metal.',
   pro='Most premium and most tactile. The rig is a toy you want to touch, which suits skin showcases and store art.',
   con='Lighting is baked into every sprite, so squash, spin and recolour look wrong when code animates it. No outline means small icons rely on value alone.'),
 'neon': dict(letter='C', name='Neon Gem Cavern', tag='Bold glowing graphic on dark',
   palette=[['#080614','Cavern black'],['#1c1440','Deep violet'],['#2ef2ff','Electric cyan'],['#ffb800','Gold glow'],['#ff3355','Ruby red'],['#9cff4a','Acid lime']],
   line='No outlines. Shapes are split by value, with a thin bright rim light on the lit edge.', light='Everything valuable emits light with a soft bloom in its own colour and white four-point sparkles.',
   texture='Clean flat vector with crisp facets, no grain.', forbids='Outlines, brush strokes, paper grain, pastel colours, photoreal rock.',
   pro='Strongest silhouettes and value hierarchy: gems and ores read in a glance. Flat facets and glow layers are cheap to animate and tint per zone.',
   con='A dark cavern look fights the bright meadow surface and risks a generic gem-game feel. Glow layers cost fill rate on weak phones.'),
}
groups = [
 dict(id='brand', title='Logo and drill rigs', note='Logo "SPEED MINER" centred, the default drill and one premium (gold) skin.'),
 dict(id='surface', title='Workshop and derrick surface scene', note='The first planet surface: workshop, derrick, rig at the hole, topsoil cut-away.'),
 dict(id='ground', title='Ground tiles: topsoil, stone, crystal caves, magma', note='Four of the nine zones as swatches.'),
 dict(id='ores', title='Ore and gem icons', note='Coal, copper, gold, ruby, diamond and Helium-3 (the Moon ore).'),
 dict(id='relics', title='Relics and the Moon globe', note='Three relics (ammonite, coin, gear) and the Moon planet globe.'),
 dict(id='ui', title='HUD and UI kit', note='Coin pill, fuel bar, shop upgrade row, big green DRILL button, haul card.'),
 dict(id='cover', title='16:9 cover composition', note='Key art with no text, as a portal would crop it.'),
]
meta = json.loads((here / 'texts.json').read_text(encoding='utf-8'))
meta.update(styles=styles, groups=groups, sharp=sharp, keyed=['brand','ground','ores','relics','ui'],
            sharp_table=[[k, v] for k, v in sorted(probe.items())])
(here / 'report-meta.json').write_text(json.dumps(meta, indent=1, ensure_ascii=False), encoding='utf-8')
print('meta ok', len(probe), 'probes')
