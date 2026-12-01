// Кольца мер и опоры принципов (слайд 3), датчики (слайд 6), печати законов (слайд 7).
import * as THREE from 'three'
import { Kit, v, box, cyl, ball, ring, rod, rng } from '../kit.js'
import { spill } from '../atmosphere.js'

const TAU = Math.PI * 2

export const RINGS = { cx: 0.9, cz: 0.8, list: [
  { key: 'ringOuter', id: 173, rx: 36.6, rz: 29.6 },
  { key: 'ringMiddle', id: 174, rx: 32.6, rz: 25.6 },
  { key: 'ringInner', id: 175, rx: 28.6, rz: 21.6 },
] }

function rings(W, M) {
  const { cx, cz, list } = RINGS
  const mats = [M.ringOuter, M.ringMiddle, M.ringInner]
  list.forEach((rg, i) => {
    const part = W.part(rg.key, [rg.id], {
      height: 1, rise: 0.6, spot: null,
      focus: { target: [cx, 0, cz], dist: 150, az: 0, el: 1.2 },
    })
    const t = 1.9
    const s = new THREE.Shape()
    s.absellipse(0, 0, rg.rx + t / 2, rg.rz + t / 2, 0, TAU, false)
    const hole = new THREE.Path()
    hole.absellipse(0, 0, rg.rx - t / 2, rg.rz - t / 2, 0, TAU, true)
    s.holes.push(hole)
    const k = new Kit(part.group, rg.id)
    k.add(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 160 }).rotateX(-Math.PI / 2).translate(cx, 0.02 + i * 0.004, cz), mats[i], { noCast: true })
    k.build()
  })
}

function pillars(W, M) {
  const spots = [[-30.8, 15.6], [32.6, 15.6], [0.9, -28.8]]
  spots.forEach(([x, z], i) => {
    const id = 170 + i
    const part = W.part(`pillar${i + 1}`, [id], {
      height: 13, spot: [x, z, 4.2], rise: 13,
      focus: { target: [x, 5.2, z], dist: 30, az: i === 1 ? -0.35 : 0.4, el: 0.34 },
    })
    const k = new Kit(part.group, id)
    k.add(box(4.6, 0.5, 4.6, x, 0.25, z), M.stone)
    k.add(box(3.9, 0.45, 3.9, x, 0.72, z), M.stone)
    k.add(ring(1.5, 0.22, x, 1.12, z, 40), M.stone)
    k.add(cyl(1.15, 1.32, 7.4, x, 4.85, z, 28), M.stone)
    for (let f = 0; f < 16; f++) {
      const a = (f / 16) * TAU
      k.add(rod(v(x + Math.sin(a) * 1.33, 1.2, z + Math.cos(a) * 1.33), v(x + Math.sin(a) * 1.16, 8.5, z + Math.cos(a) * 1.16), 0.085, 6), M.stone)
    }
    k.add(ring(1.3, 0.2, x, 8.55, z, 40), M.stone)
    k.add(box(4.2, 0.75, 4.2, x, 9.1, z), M.stone)
    // римская цифра, выложенная на капители
    const n = i + 1
    for (let j = 0; j < n; j++) {
      const ox = (j - (n - 1) / 2) * 0.82
      k.add(box(0.38, 0.28, 2.2, x + ox, 9.6, z), M.sensorAccent)
    }
    for (const oz of [-1.2, 1.2]) k.add(box(n * 0.82 + 0.35, 0.28, 0.32, x, 9.6, z + oz), M.sensorAccent)
    k.build()
    part.group.add(spill(x, z, 12, 12, '#46ff9a', 0.28))
  })
}

function sensors(W, M) {
  const ticks = []
  {
    const x = -26.4, z = 14.4
    const part = W.part('sensorAir', [160], {
      height: 7, spot: [x, z, 4.2], rise: 7,
      focus: { target: [x, 3.2, z], dist: 17, az: 0.45, el: 0.24 },
    })
    const k = new Kit(part.group, 160)
    k.add(cyl(0.9, 1.05, 0.35, x, 0.17, z, 28), M.concreteDark)
    k.add(cyl(0.11, 0.15, 5.2, x, 2.75, z, 14), M.steel)
    for (const [y, w] of [[2.0, 1.1], [3.2, 0.85]]) {
      k.add(box(w, 0.72, 0.6, x, y, z + 0.3), M.sensorBody)
      k.add(box(w * 0.6, 0.1, 0.05, x, y + 0.1, z + 0.62), M.sensorAccent)
    }
    for (let i = 0; i < 5; i++) k.add(cyl(0.45 - i * 0.02, 0.45 - i * 0.02, 0.07, x, 4.15 + i * 0.14, z, 24), M.sensorBody)
    k.add(new THREE.BoxGeometry(1.3, 0.06, 0.85).rotateX(0.55).translate(x - 0.1, 1.15, z + 0.72), M.solar)
    k.build()
    const cups = new THREE.Group()
    cups.position.set(x, 5.5, z)
    const c = new Kit(cups, 160)
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU
      c.add(rod(v(0, 0, 0), v(Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85), 0.035, 6), M.steelDark)
      c.add(ball(0.2, Math.cos(a) * 0.92, 0, Math.sin(a) * 0.92, 14, 10), M.sensorAccent)
    }
    c.build()
    part.group.add(cups, spill(x, z, 8, 8, '#2cff8e', 0.35))
    part.tick = (t) => (cups.rotation.y = t * 3.4)
    ticks.push(part)
  }
  {
    const x = 27.6, z = 13.2
    const part = W.part('sensorWell', [161], {
      height: 3.4, spot: [x, z, 4], rise: 4,
      focus: { target: [x, 1.0, z], dist: 12.5, az: 0.5, el: 0.42 },
    })
    const k = new Kit(part.group, 161)
    k.add(ring(1.5, 0.09, x, 0.1, z, 48), M.sensorAccent)
    k.add(cyl(0.85, 0.9, 0.3, x, 0.15, z, 28), M.concreteDark)
    k.add(cyl(0.42, 0.42, 1.5, x, 0.95, z, 24), M.binBlue)
    k.add(cyl(0.52, 0.52, 0.22, x, 1.78, z, 24), M.sensorBody)
    k.add(box(0.16, 0.16, 0.05, x, 1.35, z + 0.44), M.green)
    k.add(box(0.75, 1.0, 0.45, x - 1.15, 0.9, z), M.sensorBody)
    k.add(box(0.45, 0.28, 0.05, x - 1.15, 1.1, z + 0.25), M.sensorAccent)
    k.add(rod(v(x - 0.35, 1.7, z), v(x - 1.15, 1.45, z), 0.06), M.steelDark)
    k.build()
    part.group.add(spill(x, z, 7, 7, '#2cff8e', 0.35))
  }
  {
    const x = 4.4, z = 6.4
    const part = W.part('sensorSoil', [162], {
      height: 3.4, spot: [x, z, 4], rise: 4,
      focus: { target: [x, 1.1, z], dist: 12.5, az: 0.4, el: 0.4 },
    })
    const k = new Kit(part.group, 162)
    k.add(ring(1.5, 0.09, x, 0.1, z, 48), M.sensorAccent)
    k.add(cyl(0.1, 0.1, 1.7, x, 0.95, z, 12), M.steel)
    k.add(box(1.0, 0.75, 0.55, x, 1.85, z), M.sensorBody)
    k.add(box(0.6, 0.1, 0.05, x, 1.95, z + 0.3), M.sensorAccent)
    k.add(rod(v(x + 0.35, 2.2, z), v(x + 0.6, 3.1, z), 0.025, 6), M.steelDark)
    k.add(ball(0.09, x + 0.6, 3.14, z, 10, 8), M.green)
    for (const [ox, oz] of [[0.95, 0.6], [-0.9, -0.5]]) {
      k.add(cyl(0.09, 0.03, 0.9, x + ox, 0.45, z + oz, 10), M.sensorAccent)
      k.add(rod(v(x + ox, 0.9, z + oz), v(x, 1.6, z), 0.03, 6), M.steelDark)
    }
    k.build()
    part.group.add(spill(x, z, 7, 7, '#2cff8e', 0.35))
  }
}

export const STAMPS = [
  { x: -19.2, top: 'КОНСТИТУЦИЯ РК', mid: ['СТАТЬЯ 37', 'БЕРЕЧЬ ПРИРОДУ'], bottom: '15.03.2026', tilt: -0.09 },
  { x: -8.8, top: 'ЭКОЛОГИЧЕСКИЙ КОДЕКС', mid: ['ЗАГРЯЗНИТЕЛЬ', 'ПЛАТИТ'], bottom: '№ 400-VI · 2021', tilt: 0.07 },
  { x: 1.6, top: 'ВОДНЫЙ КОДЕКС РК', mid: ['ОХРАНА ВОДЫ', 'СТАТЬЯ 4'], bottom: '№ 178-VIII · 2025', tilt: -0.05 },
  { x: 12.0, top: 'ОРГАНИЧЕСКАЯ ПРОДУКЦИЯ', mid: ['СТАТЬИ 12 И 18', 'СЕРТИФИКАТ'], bottom: '№ 89-VIII · 2024', tilt: 0.1 },
]
export const STAMP_Z = 38.4
export const STAMP_R = 4.5

// оттиски: рисуются один раз в общий лист и накладываются на землю в сведении
function inkAtlas() {
  const S = 640
  const c = document.createElement('canvas')
  c.width = S * 4
  c.height = S
  const g = c.getContext('2d')
  const r = rng(1995)
  STAMPS.forEach((st, i) => {
    g.save()
    g.translate(S * i + S / 2, S / 2)
    g.strokeStyle = g.fillStyle = '#000'
    for (const [rad, w] of [[300, 16], [276, 5], [186, 6]]) {
      g.lineWidth = w
      g.beginPath()
      g.arc(0, 0, rad, 0, TAU)
      g.stroke()
    }
    const arcText = (text, rad, mid, flip, size) => {
      g.font = `700 ${size}px "Golos Text", sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      const widths = [...text].map((ch) => g.measureText(ch).width + 5)
      const total = widths.reduce((a, b) => a + b, 0)
      let a = mid - (flip ? -1 : 1) * (total / rad / 2)
      ;[...text].forEach((ch, k) => {
        const step = widths[k] / rad
        const at = a + (flip ? -1 : 1) * (step / 2)
        g.save()
        g.rotate(at)
        g.translate(0, -rad)
        if (flip) g.rotate(Math.PI)
        g.fillText(ch, 0, 0)
        g.restore()
        a += (flip ? -1 : 1) * step
      })
    }
    arcText(st.top, 231, 0, false, st.top.length > 18 ? 42 : 50)
    arcText(st.bottom, 231, Math.PI, true, 44)
    for (const a of [Math.PI / 2, -Math.PI / 2]) {
      g.save()
      g.rotate(a)
      g.beginPath()
      g.arc(0, -231, 9, 0, TAU)
      g.fill()
      g.restore()
    }
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    st.mid.forEach((line, k) => {
      g.font = `800 ${k === 0 ? 52 : 40}px "Golos Text", sans-serif`
      g.fillText(line, 0, -28 + k * 66, 320)
    })
    g.fillRect(-120, 5, 240, 5)
    g.restore()
  })
  // непропечатанные крапины
  g.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 5200; i++) {
    g.globalAlpha = 0.35 + r() * 0.65
    g.beginPath()
    g.arc(r() * c.width, r() * c.height, r() ** 3 * 5 + 0.6, 0, TAU)
    g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 8
  return t
}

function stamps(W, M) {
  const frames = W.part('frames', [188], { height: 1, rise: 0.4, pick: false })
  const fk = new Kit(frames.group, 188)
  const line = (w, d, x, z) => fk.add(box(w, 0.08, d, x, 0.05, z), M.steelDark, { noCast: true })
  const half = 4.95
  for (const s of STAMPS) {
    line(half * 2, 0.07, s.x, STAMP_Z - half)
    line(half * 2, 0.07, s.x, STAMP_Z + half)
    line(0.07, half * 2, s.x - half, STAMP_Z)
    line(0.07, half * 2, s.x + half, STAMP_Z)
  }
  const x0 = STAMPS[0].x - half - 0.7, x1 = STAMPS[3].x + half + 0.7
  for (const z of [STAMP_Z - half - 0.7, STAMP_Z + half + 0.7]) line(x1 - x0, 0.16, (x0 + x1) / 2, z)
  for (const x of [x0, x1]) line(0.16, half * 2 + 1.55, x, STAMP_Z)
  fk.build()

  STAMPS.forEach((s, i) => {
    const id = 180 + i
    const part = W.part(`stamp${i + 1}`, [id], {
      height: 9, rise: 8,
      focus: { target: [s.x, 0.6, STAMP_Z - 1.2], dist: 25, az: 0.05, el: 0.9 },
    })
    const g = new THREE.Group()
    const k = new Kit(g, id)
    k.add(cyl(1.75, 1.75, 0.34, 0, 0.17, 0, 48), M.rubber)
    k.add(cyl(1.9, 1.9, 0.5, 0, 0.58, 0, 48), M.woodDark)
    k.add(ring(1.9, 0.09, 0, 0.62, 0, 64), M.brass)
    k.add(new THREE.LatheGeometry([
      [0.001, 0.8], [1.25, 0.8], [1.05, 1.15], [0.52, 1.45], [0.46, 2.1], [0.72, 2.55], [0.9, 3.0], [0.82, 3.45], [0.48, 3.72], [0.001, 3.8],
    ].map(([rr, y]) => new THREE.Vector2(rr, y)), 48), M.wood)
    k.add(ring(0.52, 0.09, 0, 1.55, 0, 40), M.brass)
    k.build()
    part.group.add(g)
    const park = v(s.x, 0, STAMP_Z - 7.4), over = v(s.x, 8.5, STAMP_Z), down = v(s.x, 0, STAMP_Z)
    const ease = (u) => u * u * (3 - 2 * u)
    // p: 0 — ждёт позади, 0.45 — удар, 1 — вернулась на место
    part.press = (p) => {
      let sq = 1
      if (p <= 0 || p >= 1) g.position.copy(park)
      else if (p < 0.3) g.position.lerpVectors(park, over, ease(p / 0.3))
      else if (p < 0.45) g.position.lerpVectors(over, down, ((p - 0.3) / 0.15) ** 2)
      else if (p < 0.62) {
        g.position.copy(down)
        sq = 1 - Math.sin(((p - 0.45) / 0.17) * Math.PI) * 0.14
      } else if (p < 0.76) g.position.lerpVectors(down, over, ease((p - 0.62) / 0.14))
      else g.position.lerpVectors(over, park, ease((p - 0.76) / 0.24))
      g.scale.set(2 - sq, sq, 2 - sq)
    }
    part.press(0)
  })
}

export function extras(W, M) {
  rings(W, M)
  pillars(W, M)
  sensors(W, M)
  stamps(W, M)
  return { ink: inkAtlas() }
}
