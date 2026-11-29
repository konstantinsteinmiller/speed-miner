// Minimal Standard MIDI File (type 0, one channel) writer for sfizz_render.
// Times are in BEATS (quarter notes); the tempo is constant for a whole song.
//   events: { t: beat, type: 'on'|'off'|'cc'|'bend', ... }
import { writeFileSync } from 'node:fs'

export const PPQ = 960
const vlq = (n) => { const out = [n & 0x7f]; while ((n >>>= 7)) out.unshift((n & 0x7f) | 0x80); return out }
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const u16 = (n) => [(n >>> 8) & 255, n & 255]
const str = (s) => [...Buffer.from(s, 'latin1')]
const chunk = (type, bytes) => [...str(type), ...u32(bytes.length), ...bytes]
const tick = (beat) => Math.max(0, Math.round(beat * PPQ))

/**
 * notes: [{ p, s, d, v }] (pitch, start beat, duration beats, velocity)
 * ccs:   [{ t, cc, v }]   bends: [{ t, v }] (v -1..1 of the bend range)
 * init:  [{ cc, v }] sent at tick 0 before anything else
 * endBeat: where End Of Track sits (sfizz_render --use-eot stops there)
 */
export function writeMidi (path, { bpm, notes = [], ccs = [], bends = [], init = [], endBeat, name = 'part', ch = 0 }) {
  const ev = []
  const us = Math.round(60000000 / bpm)
  ev.push({ tk: 0, pri: 0, data: [0xff, 0x03, ...vlq(name.length), ...str(name)] })
  ev.push({ tk: 0, pri: 0, data: [0xff, 0x51, 0x03, (us >> 16) & 255, (us >> 8) & 255, us & 255] })
  ev.push({ tk: 0, pri: 0, data: [0xff, 0x58, 0x04, 4, 2, 24, 8] })
  for (const c of init) ev.push({ tk: 0, pri: 1, data: [0xb0 | ch, c.cc, clamp7(c.v)] })
  for (const c of ccs) ev.push({ tk: tick(c.t), pri: 2, data: [0xb0 | ch, c.cc, clamp7(c.v)] })
  for (const b of bends) { const v = Math.max(0, Math.min(16383, Math.round(8192 + b.v * 8191))); ev.push({ tk: tick(b.t), pri: 2, data: [0xe0 | ch, v & 0x7f, (v >> 7) & 0x7f] }) }
  for (const n of notes) {
    const on = tick(n.s); const off = Math.max(on + 1, tick(n.s + n.d))
    ev.push({ tk: on, pri: 3, data: [0x90 | ch, clamp7(n.p), Math.max(1, clamp7(n.v))] })
    ev.push({ tk: off, pri: 1, data: [0x80 | ch, clamp7(n.p), 0] }) // note-offs before note-ons on the same tick
  }
  const end = tick(endBeat)
  ev.sort((a, b) => a.tk - b.tk || a.pri - b.pri)
  const out = []; let last = 0
  for (const e of ev) { const tk = Math.min(e.tk, end); out.push(...vlq(tk - last), ...e.data); last = tk }
  out.push(...vlq(end - last), 0xff, 0x2f, 0x00)
  writeFileSync(path, Buffer.from([...chunk('MThd', [...u16(0), ...u16(1), ...u16(PPQ)]), ...chunk('MTrk', out)]))
}
const clamp7 = (v) => Math.max(0, Math.min(127, Math.round(v)))
