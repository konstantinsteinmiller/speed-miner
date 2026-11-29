// WAV reader (PCM 16/24/32-bit int, 32-bit float; any channel count) → { sr, ch: Float32Array[] }
import { readFileSync } from 'node:fs'

export function readWav (path) {
  const b = readFileSync(path)
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') throw new Error(`not a WAV: ${path}`)
  let p = 12; let fmt = null; let data = null
  while (p + 8 <= b.length) {
    const id = b.toString('latin1', p, p + 4); const len = b.readUInt32LE(p + 4)
    if (id === 'fmt ') fmt = { format: b.readUInt16LE(p + 8), chans: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) }
    if (id === 'data') { data = b.subarray(p + 8, p + 8 + Math.min(len, b.length - p - 8)); break }
    p += 8 + len + (len & 1)
  }
  if (!fmt || !data) throw new Error(`bad WAV: ${path}`)
  let { format, chans, sr, bits } = fmt
  if (format === 0xfffe) format = bits === 32 && data.length % 4 === 0 && looksFloat(data) ? 3 : 1
  const bps = bits / 8; const n = Math.floor(data.length / (bps * chans))
  const ch = Array.from({ length: chans }, () => new Float32Array(n))
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < chans; c++) {
      const o = (i * chans + c) * bps
      let v
      if (format === 3) v = bits === 64 ? data.readDoubleLE(o) : data.readFloatLE(o)
      else if (bits === 16) v = data.readInt16LE(o) / 32768
      else if (bits === 24) v = data.readIntLE(o, 3) / 8388608
      else if (bits === 32) v = data.readInt32LE(o) / 2147483648
      else throw new Error(`unsupported bits ${bits}`)
      ch[c][i] = v
    }
  }
  return { sr, ch }
}
const looksFloat = (d) => { for (let i = 0; i < Math.min(d.length, 4000); i += 4) { const v = d.readFloatLE(i); if (!Number.isFinite(v) || Math.abs(v) > 16) return false } return true }
