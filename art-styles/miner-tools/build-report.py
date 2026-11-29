"""Builds art-styles/report/speed-miner-art-styles.html: one self-contained page, images embedded as WebP data URIs."""
import base64, json, os, re
root = os.path.join(os.path.dirname(__file__), '..')
web = os.path.join(root, 'web')
META = json.load(open(os.path.join(os.path.dirname(__file__), 'report-meta.json'), encoding='utf-8'))

def uri(style, sheet):
    p = os.path.join(web, f'{style}-{sheet}.webp')
    if not os.path.exists(p): return None
    return 'data:image/webp;base64,' + base64.b64encode(open(p, 'rb').read()).decode()

def esc(s): return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

styles = META['styles']
order = ['gouache', 'clay', 'neon']

def fig(style, sheet, title):
    u = uri(style, sheet)
    st = styles[style]
    keyed = sheet in META['keyed'] and style != 'neon'
    if u:
        return f'<figure class="fig {"keyed" if keyed else ""} s-{style}"><button class="zoom" data-src="{u}" aria-label="Open {esc(st["name"])} {esc(title)} full size"><img src="{u}" alt="{esc(st["name"])}: {esc(title)}"></button><figcaption><span><b>{st["letter"]}</b> {esc(st["name"])}</span><span class="v">{META["sharp"].get(style + "-" + sheet, "")}</span></figcaption></figure>'
    return f'<figure class="fig missing s-{style}"><div class="ph"><span>Not painted yet</span><small>{esc(META["blocked"])}</small></div><figcaption><b>{st["letter"]}</b> {esc(st["name"])}</figcaption></figure>'

groups = ''
for g in META['groups']:
    groups += f'<section class="group" id="g-{g["id"]}"><div class="ghead"><h3>{esc(g["title"])}</h3><p>{esc(g["note"])}</p></div><div class="row">' + ''.join(fig(s, g['id'], g['title']) for s in order) + '</div></section>'

cards = ''
for s in order:
    st = styles[s]
    chips = ''.join(f'<li><i style="background:{c}"></i><span>{n}<small>{c}</small></span></li>' for c, n in st['palette'])
    cards += f'''<article class="style s-{s}"><header><span class="letter">{st["letter"]}</span><div><h3>{esc(st["name"])}</h3><p class="tag">{esc(st["tag"])}</p></div></header>
<ul class="chips">{chips}</ul>
<dl><dt>Line</dt><dd>{esc(st["line"])}</dd><dt>Light</dt><dd>{esc(st["light"])}</dd><dt>Texture</dt><dd>{esc(st["texture"])}</dd><dt>Forbids</dt><dd>{esc(st["forbids"])}</dd></dl>
<p class="pro"><b>Pro</b> {esc(st["pro"])}</p><p class="con"><b>Con</b> {esc(st["con"])}</p></article>'''

rows = ''
for crit in META['scorecard']:
    cells = ''.join(f'<td><span class="score sc{crit["scores"][s]}">{crit["scores"][s]}</span><span class="why">{esc(crit["why"][s])}</span></td>' for s in order)
    rows += f'<tr><th scope="row">{esc(crit["name"])}</th>{cells}</tr>'
totals = ''.join(f'<td class="tot"><b>{sum(c["scores"][s] for c in META["scorecard"])}</b> / {5*len(META["scorecard"])}</td>' for s in order)

phone = ''
for s in order:
    for sheet, lab in META['phone']:
        u = uri(s, sheet)
        if u:
            phone += f'<figure class="ph390 s-{s}"><div class="frame"><img src="{u}" alt="{esc(styles[s]["name"])} {lab} at 390 px wide"></div><figcaption><b>{styles[s]["letter"]}</b> {lab}</figcaption></figure>'

sharp = ''.join(f'<tr><td>{k}</td><td class="vd vd-{v.lower()}">{v}</td></tr>' for k, v in META['sharp_table'])
log = ''.join(f'<li>{esc(l)}</li>' for l in META['log'])
rec = ''.join(f'<li>{l}</li>' for l in META['rec_reasons'])

html = open(os.path.join(os.path.dirname(__file__), 'report-template.html'), encoding='utf-8').read()
for k, v in {'{{CARDS}}': cards, '{{GROUPS}}': groups, '{{SCORE_ROWS}}': rows, '{{SCORE_TOTALS}}': totals, '{{PHONE}}': phone, '{{SHARP}}': sharp, '{{LOG}}': log,
             '{{REC_TITLE}}': esc(META['rec_title']), '{{REC_LEAD}}': META['rec_lead'], '{{REC_REASONS}}': rec, '{{INTRO}}': META['intro'], '{{DATE}}': META['date']}.items():
    html = html.replace(k, v)
os.makedirs(os.path.join(root, 'report'), exist_ok=True)
out = os.path.join(root, 'report', 'speed-miner-art-styles.html')
open(out, 'w', encoding='utf-8').write(html)
print(out, round(os.path.getsize(out) / 1e6, 2), 'MB')
