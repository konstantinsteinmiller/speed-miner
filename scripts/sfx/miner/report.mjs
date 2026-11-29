// The selection page: one card per effect, five variants to play and pick; the picks become one install command.
export const reportHtml = (SFX, LETTERS) => {
  const data = Object.entries(SFX).map(([id, d]) => ({ id, label: d.label, loop: !!d.loop }))
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Speed Miner SFX lab</title>
<style>
  body { margin: 0; padding: 24px 16px 150px; background: #2b1b12; color: #fff3dc; font: 15px/1.4 system-ui, sans-serif; }
  main { max-width: 860px; margin: 0 auto; }
  h1 { margin: 0 0 4px; font-size: 26px; } p { margin: 0 0 18px; opacity: .8; }
  section { background: #f6e8c9; color: #3b2416; border: 3px solid #140c07; border-radius: 16px; padding: 12px 14px; margin-bottom: 12px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  section h2 { flex: 1 1 240px; margin: 0; font-size: 16px; } section h2 small { display: block; font-weight: 400; opacity: .65; }
  .v { display: flex; align-items: center; gap: 2px; background: #fff8e8; border: 2px solid #3b2416; border-radius: 12px; padding: 3px; }
  .v.on { background: #ffd23f; }
  button { font: inherit; font-weight: 700; cursor: pointer; border: 0; border-radius: 9px; padding: 8px 11px; background: transparent; color: inherit; }
  button:hover { background: rgba(59,36,22,.12); }
  .pick { font-size: 13px; opacity: .75; }
  footer { position: fixed; left: 0; right: 0; bottom: 0; background: #140c07; padding: 12px 16px; }
  footer div { max-width: 860px; margin: 0 auto; display: flex; gap: 10px; align-items: center; }
  textarea { flex: 1; height: 62px; border-radius: 10px; border: 0; padding: 8px; font: 12px/1.4 ui-monospace, monospace; background: #f6e8c9; color: #3b2416; }
  footer button { background: #7ac142; color: #14260a; }
</style></head><body><main>
<h1>Speed Miner SFX lab</h1>
<p>Click a letter to hear it, then "pick" the one you want. Your picks are kept in this browser; the ones in the game are recorded in scripts/sfx/miner/picks.json.</p>
<div id="list"></div></main>
<footer><div><textarea id="cmd" readonly aria-label="install command"></textarea><button id="copy">Copy</button><button id="stop">Stop loop</button></div></footer>
<script>
const SFX = ${JSON.stringify(data)}, LETTERS = ${JSON.stringify(LETTERS)}
const picks = JSON.parse(localStorage.getItem('speedMinerSfx') || '{}')
let current = null
const stop = () => { if (current) { current.pause(); current = null } }
const play = (id, letter, loop) => { stop(); current = new Audio('audio/' + id + '-' + letter + '.ogg'); current.loop = loop; current.play() }
const command = () => 'node scripts/sfx/miner/install.mjs ' + SFX.map((s) => s.id + '=' + (picks[s.id] || 'A')).join(' ')
const render = () => {
  const list = document.getElementById('list')
  list.textContent = ''
  for (const s of SFX) {
    const sec = document.createElement('section')
    sec.innerHTML = '<h2>' + s.label + '<small>' + s.id + '</small></h2>'
    for (const l of LETTERS) {
      const v = document.createElement('div')
      v.className = 'v' + ((picks[s.id] || 'A') === l ? ' on' : '')
      const p = document.createElement('button'); p.textContent = '▶ ' + l; p.onclick = () => play(s.id, l, s.loop)
      const k = document.createElement('button'); k.className = 'pick'; k.textContent = 'pick'
      k.onclick = () => { picks[s.id] = l; localStorage.setItem('speedMinerSfx', JSON.stringify(picks)); play(s.id, l, s.loop); render() }
      v.append(p, k); sec.append(v)
    }
    list.append(sec)
  }
  document.getElementById('cmd').value = command()
}
document.getElementById('stop').onclick = stop
document.getElementById('copy').onclick = () => { document.getElementById('cmd').select(); navigator.clipboard.writeText(command()) }
render()
</script></body></html>
`
}
