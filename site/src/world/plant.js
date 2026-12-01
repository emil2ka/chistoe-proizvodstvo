// Наш комплекс: приём, реакторы, газгольдер, электростанция, теплицы, удобрение, трубы и машины.
// У каждой крупной детали есть «разрез»: крышка поднимается, передняя стенка отъезжает.
import * as THREE from 'three'
import { Kit, tag, along, v, box, cyl, ball, ring, bar, rod, pipeCurve, rng, signMesh } from '../kit.js'
import { spill } from '../atmosphere.js'

const TAU = Math.PI * 2
export const FRONT = 0.75 // куда «смотрит» разрез (как у камеры: 0 — ось +z)
const dirOf = (a) => v(Math.sin(a), 0, Math.cos(a))
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
const sub = (parent) => {
  const g = new THREE.Group()
  parent.add(g)
  return g
}
const m4 = new THREE.Matrix4()
const qq = new THREE.Quaternion()
const one = new THREE.Vector3(1, 1, 1)

// ── приёмный цех ────────────────────────────────────────────────────────────────
function hall(W, M) {
  const cx = -15, cz = 3, Wd = 9, D = 6, H = 3.4
  const part = W.part('hall', [10, 11, 12, 13], {
    height: 8.5, spot: [cx, cz, 8.5],
    focus: { target: [cx, 2.2, cz], dist: 31, az: 0.5, el: 0.52, cut: { target: [cx, 3.4, cz + 0.6], dist: 36, az: 0.34, el: 0.6 } },
  })
  const shell = sub(part.group), front = sub(part.group), lid = sub(part.group), inner = sub(part.group)

  const s = new Kit(shell, 10)
  s.add(box(Wd + 0.25, 0.34, D + 0.25, cx, 0.17, cz), M.concreteDark)
  s.add(box(Wd, H, 0.22, cx, H / 2, cz - D / 2 + 0.11), M.brick)
  for (const side of [-1, 1]) s.add(box(0.22, H, D - 0.44, cx + side * (Wd / 2 - 0.11), H / 2, cz), M.brick)
  for (const z of [1.25, 3.0, 4.75]) {
    s.add(box(0.06, 0.86, 1.0, cx + 4.52, 1.75, z), M.window, { noCast: true })
    s.add(box(0.14, 0.1, 1.16, cx + 4.55, 1.28, z), M.trim)
    s.add(box(0.1, 0.86, 0.06, cx + 4.55, 1.75, z), M.trim)
  }
  s.build()

  const f = new Kit(front, 11)
  const gx = -17.2, fz = cz + D / 2
  f.add(box(Wd, H, 0.22, cx, H / 2, fz - 0.11), M.brick)
  f.add(box(2.7, 2.5, 0.1, gx, 1.28, fz + 0.04), M.gate)
  for (let y = 0.3; y < 2.45; y += 0.31) f.add(box(2.6, 0.045, 0.05, gx, y, fz + 0.12), M.gateLine)
  for (const side of [-1, 1]) f.add(box(0.16, 2.7, 0.2, gx + side * 1.43, 1.35, fz + 0.08), M.trim)
  f.add(box(3.02, 0.18, 0.2, gx, 2.68, fz + 0.08), M.trim)
  f.add(box(0.7, 0.12, 0.34, gx, 3.0, fz + 0.2), M.lamp, { noCast: true })
  for (const x of [-14.4, -12.95, -11.5]) {
    f.add(box(0.86, 0.86, 0.06, x, 1.75, fz + 0.02), M.window, { noCast: true })
    f.add(box(1.02, 0.1, 0.14, x, 1.28, fz + 0.06), M.trim)
    f.add(box(1.02, 0.08, 0.1, x, 2.22, fz + 0.05), M.trim)
    f.add(box(0.06, 0.86, 0.1, x, 1.75, fz + 0.05), M.trim)
  }
  f.build()
  const sign = signMesh('ПРИЁМ ОТХОДОВ', 3.9, 0.64, 11)
  sign.position.set(-12.95, 2.85, fz + 0.07)
  front.add(sign, spill(gx, fz + 1.5, 6.5, 4.6, '#ff9d45', 0.55), spill(-12.9, fz + 1.0, 5.4, 3.2, '#ff9d45', 0.45))

  const l = new Kit(lid, 12)
  l.add(box(Wd + 0.2, 0.18, D + 0.2, cx, 3.47, cz), M.trim)
  const rise = 1.35, w = 3, slope = Math.atan2(rise, w)
  for (let i = 0; i < 3; i++) {
    const x0 = cx - 4.5 + i * w
    const tri = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w, rise)])
    l.add(new THREE.ExtrudeGeometry(tri, { depth: 5.9, bevelEnabled: false }).translate(x0, 3.55, cz - 2.95), M.roof)
    for (let j = -1; j <= 1; j++) {
      const g = new THREE.BoxGeometry(2.45, 0.07, 1.55).rotateZ(slope)
      g.translate(x0 + 1.5 - Math.sin(slope) * 0.1, 3.55 + rise / 2 + Math.cos(slope) * 0.1, cz + j * 1.82)
      l.add(g, M.solar)
    }
    l.add(box(0.05, 0.92, 5.5, x0 + w + 0.025, 4.2, cz), M.windowSoft, { noCast: true })
    for (let z = -2.75; z <= 2.76; z += 0.917) l.add(box(0.1, 1.0, 0.07, x0 + w + 0.04, 4.2, cz + z), M.trim)
  }
  l.build()

  // начинка: бункер → конвейер → измельчитель → обеззараживание
  const n = new Kit(inner, 13)
  n.add(box(Wd - 0.44, 0.06, D - 0.44, cx, 0.37, cz), M.inside, { noCast: true })
  const bx = cx - 2.95, bz = cz - 0.3
  n.add(box(2.5, 0.9, 0.16, bx, 0.84, bz - 1.9), M.steelDark)
  n.add(box(2.5, 0.9, 0.16, bx, 0.84, bz + 1.9), M.steelDark)
  n.add(box(0.16, 0.9, 3.8, bx - 1.25, 0.84, bz), M.steelDark)
  n.add(box(0.16, 0.42, 3.8, bx + 1.25, 0.6, bz), M.steelDark)
  const r = rng(31), foods = [M.foodA, M.foodB, M.foodC, M.foodD]
  for (let i = 0; i < 90; i++) {
    const px = bx + (r() - 0.5) * 2.0, pz = bz + (r() - 0.5) * 3.2
    const hump = Math.max(0, 1 - Math.hypot((px - bx) / 1.3, (pz - bz) / 2)) * 0.8
    n.add(new THREE.IcosahedronGeometry(0.17 + r() * 0.17, 0).translate(px, 0.5 + r() * hump + hump * 0.35, pz), foods[i % 4])
  }
  const beltA = v(bx + 1.2, 0.85, bz), beltB = v(cx + 0.05, 1.95, bz)
  n.add(bar(beltA, beltB, 0.85, 0.12), M.tyre)
  for (const side of [-0.48, 0.48]) n.add(bar(beltA.clone().setZ(bz + side), beltB.clone().setZ(bz + side), 0.07, 0.2), M.steel)
  for (const u of [0.3, 0.72]) {
    const p = beltA.clone().lerp(beltB, u)
    n.add(box(0.14, p.y - 0.4, 0.14, p.x, (p.y + 0.4) / 2 - 0.05, bz - 0.5), M.steelDark)
    n.add(box(0.14, p.y - 0.4, 0.14, p.x, (p.y + 0.4) / 2 - 0.05, bz + 0.5), M.steelDark)
  }
  const sx = cx + 0.75
  n.add(box(1.35, 1.35, 1.35, sx, 1.08, bz), M.engine)
  n.add(new THREE.CylinderGeometry(0.82, 0.42, 0.6, 4).rotateY(Math.PI / 4).translate(sx, 2.05, bz), M.steel)
  const px = cx + 3.0
  n.add(cyl(0.95, 0.95, 2.0, px, 1.65, bz - 0.1, 40), M.chrome)
  n.add(new THREE.SphereGeometry(0.95, 40, 14, 0, TAU, 0, Math.PI / 2).scale(1, 0.45, 1).translate(px, 2.65, bz - 0.1), M.chrome)
  for (const y of [1.05, 1.65, 2.25]) n.add(ring(0.98, 0.06, px, y, bz - 0.1, 48), M.heatCoil)
  for (const [ox, oz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) n.add(box(0.13, 0.4, 0.13, px + ox, 0.55, bz - 0.1 + oz), M.steelDark)
  n.add(rod(v(sx + 0.6, 0.8, bz), v(px - 0.9, 0.8, bz - 0.1), 0.14), M.copper)
  n.add(rod(v(px + 0.6, 0.75, bz + 0.4), v(px + 1.45, 0.9, 1.5), 0.16), M.copper)
  n.add(box(0.7, 1.2, 0.35, cx + 1.6, 1.0, cz - 2.45), M.steel)
  n.add(box(0.12, 0.12, 0.05, cx + 1.45, 1.35, cz - 2.25), M.green, { noCast: true })
  n.build()
  const label = signMesh('70 °C', 1.0, 0.42, 13, { bg: '#7c1f12', fg: '#fff1dd', size: 84 })
  label.position.set(px, 1.36, bz + 0.94)
  inner.add(label)
  const drum = new THREE.Group()
  drum.position.set(sx, 1.05, bz + 0.75)
  const dk = new Kit(drum, 13)
  dk.add(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 28).rotateX(Math.PI / 2), M.chrome)
  for (let i = 0; i < 10; i++) dk.add(new THREE.BoxGeometry(0.16, 0.16, 0.24).translate(0.47, 0, 0).rotateZ((i / 10) * TAU), M.steelDark)
  dk.add(new THREE.BoxGeometry(0.62, 0.1, 0.26), M.heatCoil)
  dk.build()
  inner.add(drum)
  const crumbs = new THREE.InstancedMesh(tag(new THREE.IcosahedronGeometry(0.15, 0), 13), M.foodC, 12)
  crumbs.userData.drawHidden = false
  inner.add(crumbs)
  const lerpP = new THREE.Vector3()

  part.open = (k) => {
    lid.position.y = k * 5.4
    front.position.set(0, 0, k * 4.6)
    inner.visible = k > 0.002
  }
  part.tick = (t) => {
    if (!inner.visible) return
    drum.rotation.z = -t * 3.2
    for (let i = 0; i < 12; i++) {
      const u = (t * 0.22 + i / 12) % 1
      lerpP.lerpVectors(beltA, beltB, u)
      lerpP.y += 0.17
      lerpP.z += Math.sin(i * 7.3) * 0.28
      qq.setFromAxisAngle(v(0.5, 1, 0.2).normalize(), i * 2.1)
      crumbs.setMatrixAt(i, m4.compose(lerpP, qq, one))
    }
    crumbs.instanceMatrix.needsUpdate = true
  }
  part.open(0)
}

// ── биореакторы ─────────────────────────────────────────────────────────────────
function reactor(W, M, key, x, z, R, H, D, base) {
  const part = W.part(key, [base, base + 1, base + 2], {
    height: H + D + 2.2, spot: [x, z, R + 2.6],
    focus: {
      target: [x, (H + D) * 0.52, z], dist: R * 6.4, az: FRONT, el: 0.4,
      cut: { target: [x, H * 1.05, z], dist: R * 7.4, az: FRONT, el: 0.42 },
    },
  })
  const back = sub(part.group), front = sub(part.group), lid = sub(part.group), inner = sub(part.group)
  const half = 1.15
  const s = new Kit(back, base), f = new Kit(front, base)
  s.add(cyl(R + 0.22, R + 0.22, 0.4, x, 0.2, z, 80), M.concreteDark)
  s.add(new THREE.CylinderGeometry(R, R, H, 80, 1, true, FRONT + half, TAU - 2 * half).translate(x, H / 2, z), M.shell)
  f.add(new THREE.CylinderGeometry(R, R, H, 48, 1, true, FRONT - half, 2 * half).translate(x, H / 2, z), M.shell)
  const ribs = Math.round(R * 6)
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * TAU
    const kit = Math.abs(angDiff(a, FRONT)) < half ? f : s
    kit.add(box(0.2, H - 0.5, 0.2, x + Math.sin(a) * (R + 0.04), H / 2 + 0.12, z + Math.cos(a) * (R + 0.04), a), M.concrete)
  }
  // лестница и смотровой люк — на передней стенке
  const la = 0.59, ld = dirOf(la), ls = v(-ld.z, 0, ld.x)
  const foot = v(x, 0, z).addScaledVector(ld, R + 0.4)
  for (const side of [-0.28, 0.28]) {
    const a = foot.clone().addScaledVector(ls, side)
    f.add(rod(a, a.clone().setY(H + 0.8), 0.04), M.steelDark)
  }
  for (let y = 0.3; y < H + 0.4; y += 0.32) {
    f.add(rod(foot.clone().addScaledVector(ls, -0.28).setY(y), foot.clone().addScaledVector(ls, 0.28).setY(y), 0.028, 6), M.steelDark)
  }
  const ha = 0.12
  const hx = x + Math.sin(ha) * (R + 0.12), hz = z + Math.cos(ha) * (R + 0.12)
  f.add(new THREE.CylinderGeometry(0.55, 0.55, 0.24, 28).rotateX(Math.PI / 2).rotateY(ha).translate(hx, 1.35, hz), M.steel)
  f.add(new THREE.CylinderGeometry(0.28, 0.28, 0.28, 24).rotateX(Math.PI / 2).rotateY(ha).translate(hx, 1.35, hz), M.windowSoft, { noCast: true })
  s.build()
  f.build()

  const l = new Kit(lid, base + 1)
  l.add(ring(R + 0.08, 0.17, x, H, z, 96), M.concreteDark)
  const Rs = (R * R + D * D) / (2 * D)
  const th = Math.asin(Math.min(1, R / Rs))
  const cy = H - (Rs - D)
  l.add(new THREE.SphereGeometry(Rs, 96, 28, 0, TAU, 0, th).translate(x, cy, z), M.membrane)
  for (let i = 0; i < 12; i++) {
    const phi = (i / 12) * TAU + 0.26
    const pts = []
    for (let j = 0; j <= 20; j++) {
      const t = 0.08 + (th - 0.08) * (j / 20)
      pts.push(v(x + (Rs + 0.015) * Math.sin(t) * Math.cos(phi), cy + (Rs + 0.015) * Math.cos(t), z + (Rs + 0.015) * Math.sin(t) * Math.sin(phi)))
    }
    l.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.035, 5), M.seam, { noCast: true })
  }
  l.add(cyl(0.45, 0.55, 0.3, x, H + D + 0.05, z, 24), M.steel)
  const posts = Math.round(R * 6.5)
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * TAU
    l.add(box(0.07, 0.75, 0.07, x + Math.cos(a) * (R + 0.34), H + 0.4, z + Math.sin(a) * (R + 0.34)), M.steelDark)
  }
  l.add(ring(R + 0.34, 0.045, x, H + 0.78, z, 96), M.steelDark)
  l.add(ring(R + 0.22, 0.09, x, H + 0.06, z, 96), M.steel)
  l.build()

  // внутри: масса, мешалка, греющие трубы, пузырьки газа
  const level = H * 0.76
  const n = new Kit(inner, base + 2)
  n.add(new THREE.CircleGeometry(R - 0.08, 72).rotateX(-Math.PI / 2).translate(x, 0.43, z), M.inside, { noCast: true })
  for (let y = 0.75; y < level - 0.1; y += 0.58) n.add(ring(R - 0.26, 0.075, x, y, z, 96, TAU - 2 * half, FRONT + half), M.heatCoil, { noCast: true })
  n.add(ring(R - 0.14, 0.05, x, level, z, 96), M.brass, { noCast: true })
  n.add(new THREE.CircleGeometry(R - 0.14, 72).rotateX(-Math.PI / 2).translate(x, level, z), M.slurryTop, { drawHidden: true, noCast: true })
  n.add(new THREE.CylinderGeometry(R - 0.14, R - 0.14, level - 0.45, 72, 1, true).translate(x, (level + 0.45) / 2, z), M.slurry, { drawHidden: true, noCast: true })
  n.add(cyl(0.13, 0.13, H + D * 0.45, x, (H + D * 0.45) / 2 + 0.4, z, 16), M.chrome)
  n.add(box(0.7, 0.45, 0.7, x, H + D * 0.45 + 0.55, z), M.engine)
  n.build()
  const mixer = new THREE.Group()
  mixer.position.set(x, 0, z)
  const mk = new Kit(mixer, base + 2)
  for (const [y, turn] of [[0.85, 0], [level - 0.45, Math.PI / 2]]) {
    for (let i = 0; i < 2; i++) {
      const a = turn + (i * Math.PI) / 2
      mk.add(new THREE.BoxGeometry(R * 1.4, 0.1, 0.12).rotateY(a).translate(0, y, 0), M.chrome)
      for (const e of [-1, 1]) {
        mk.add(new THREE.BoxGeometry(0.5, 0.46, 0.09).rotateX(0.6 * e).translate(e * R * 0.66, 0, 0).rotateY(a).translate(0, y, 0), M.chrome)
      }
    }
  }
  mk.build()
  inner.add(mixer)
  const count = Math.round(R * 18)
  const bubbles = new THREE.InstancedMesh(tag(new THREE.IcosahedronGeometry(0.1, 1), base + 2), M.bubble, count)
  bubbles.frustumCulled = false
  inner.add(bubbles)
  const rr = rng(base * 13)
  const seeds = Array.from({ length: count }, () => ({ a: rr() * TAU, d: Math.sqrt(rr()) * (R - 0.55), off: rr(), s: 0.45 + rr() * 1.1 }))
  const p = new THREE.Vector3(), sc = new THREE.Vector3()

  part.open = (k) => {
    lid.position.y = k * (R * 0.8 + 0.9)
    front.position.copy(dirOf(FRONT)).multiplyScalar(k * R * 0.98)
    inner.visible = k > 0.002
  }
  part.tick = (t) => {
    if (!inner.visible) return
    mixer.rotation.y = t * 1.25
    seeds.forEach((b, i) => {
      const u = (b.off + t * (0.09 + b.s * 0.05)) % 1
      const top = H + D * 0.55
      const y = 0.55 + u * (top - 0.55)
      const wob = Math.sin(t * 3 + i) * 0.1
      p.set(x + Math.sin(b.a) * b.d + wob, y, z + Math.cos(b.a) * b.d)
      sc.setScalar(b.s * (y > level ? 0.65 : 1) * Math.min(1, u * 8) * Math.min(1, (1 - u) * 6))
      bubbles.setMatrixAt(i, m4.compose(p, qq.identity(), sc))
    })
    bubbles.instanceMatrix.needsUpdate = true
  }
  part.open(0)
}

// ── газгольдер ──────────────────────────────────────────────────────────────────
function gasHolder(W, M) {
  const x = -13.2, z = -9.2, R = 2.6, cy = 4.2, half = 1.25
  const part = W.part('holder', [30, 31], {
    height: 8, spot: [x, z, 5.4],
    focus: { target: [x, 3.7, z], dist: 23, az: FRONT, el: 0.3, cut: { target: [x + 0.7, 3.7, z + 0.7], dist: 27, az: 0.35, el: 0.34 } },
  })
  const back = sub(part.group), front = sub(part.group), inner = sub(part.group)
  const s = new Kit(back, 30), f = new Kit(front, 30)
  s.add(new THREE.SphereGeometry(R, 64, 40, Math.PI / 2 + FRONT + half, TAU - 2 * half).translate(x, cy, z), M.white)
  f.add(new THREE.SphereGeometry(R, 40, 40, Math.PI / 2 + FRONT - half, 2 * half).translate(x, cy, z), M.white)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2, b = ((i + 1) / 8) * TAU + 0.2
    const foot = v(x + Math.cos(a) * 2.35, 0, z + Math.sin(a) * 2.35)
    const top = v(x + Math.cos(a) * 2.3, 3.2, z + Math.sin(a) * 2.3)
    s.add(rod(foot, top, 0.1), M.steel)
    s.add(rod(top.clone().setY(2.7), v(x + Math.cos(b) * 2.35, 0.25, z + Math.sin(b) * 2.35), 0.035, 6), M.steelDark)
    s.add(box(0.5, 0.22, 0.5, foot.x, 0.11, foot.z), M.concreteDark)
  }
  const arcs = [[s, TAU - 2 * half, FRONT + half], [f, 2 * half, FRONT - half]]
  const band = Math.sqrt(R * R - 1) + 0.03
  for (const [kit, arc, from] of arcs) {
    kit.add(ring(R + 0.2, 0.07, x, cy, z, 64, arc, from), M.steelDark)
    kit.add(ring(R + 0.28, 0.035, x, cy + 0.6, z, 64, arc, from), M.steelDark)
    kit.add(ring(band, 0.13, x, cy - 1, z, 64, arc, from), M.dozer)
  }
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU
    const kit = Math.abs(angDiff(a, FRONT)) < half ? f : s
    kit.add(box(0.05, 0.62, 0.05, x + Math.sin(a) * (R + 0.25), cy + 0.3, z + Math.cos(a) * (R + 0.25)), M.steelDark)
  }
  s.add(cyl(0.34, 0.4, 0.45, x, cy + R + 0.1, z), M.steelDark)
  s.build()
  f.build()
  const n = new Kit(inner, 31)
  n.add(rod(v(x, cy - R + 0.1, z), v(x, cy - 1.7, z), 0.2), M.steelDark)
  n.build()
  const balloon = new THREE.Group()
  balloon.position.set(x, cy - 0.05, z)
  const bk = new Kit(balloon, 31)
  bk.add(ball(2.05, 0, 0, 0, 48, 32), M.biogas, { noCast: true })
  bk.add(ring(2.07, 0.04, 0, 0, 0, 64), M.brass, { noCast: true })
  bk.add(ring(1.78, 0.03, 0, 1.03, 0, 64), M.brass, { noCast: true })
  bk.build()
  inner.add(balloon)
  part.open = (k) => {
    front.position.copy(dirOf(FRONT)).multiplyScalar(k * 4.0)
    inner.visible = k > 0.002
  }
  part.tick = (t) => balloon.scale.setScalar(0.93 + 0.07 * Math.sin(t * 1.15))
  part.open(0)
}

// ── когенерационная установка ───────────────────────────────────────────────────
function chp(W, M) {
  const part = W.part('chp', [40, 41], {
    height: 7.4, spot: [4.5, 0.7, 5.6],
    focus: { target: [4.6, 1.9, 0.8], dist: 22, az: 0.42, el: 0.4, cut: { target: [4.4, 2.2, 1.5], dist: 23, az: 0.3, el: 0.5 } },
  })
  const shell = sub(part.group), front = sub(part.group), lid = sub(part.group), inner = sub(part.group)
  const s = new Kit(shell, 40)
  s.add(box(4.9, 0.22, 2.5, 4.0, 0.11, 0.8), M.concreteDark)
  s.add(box(4.6, 2.2, 0.1, 4.0, 1.32, -0.25), M.blue)
  s.add(box(0.1, 2.2, 2.0, 1.75, 1.32, 0.8), M.blue)
  s.add(box(0.1, 2.2, 2.0, 6.25, 1.32, 0.8), M.blue)
  s.add(cyl(0.3, 0.3, 5.9, 7.0, 3.15, -0.35, 28), M.steel)
  for (const y of [2.2, 4.1, 6.0]) s.add(ring(0.34, 0.06, 7.0, y, -0.35, 36), M.steelDark)
  s.add(cyl(0.38, 0.3, 0.3, 7.0, 6.24, -0.35, 28), M.steelDark)
  s.add(rod(v(6.2, 1.5, -0.1), v(7.0, 1.5, -0.35), 0.17), M.steelDark)
  s.build()
  const f = new Kit(front, 40)
  f.add(box(4.6, 2.2, 0.1, 4.0, 1.32, 1.85), M.blue)
  for (let x = 1.95; x < 4.4; x += 0.4) f.add(box(0.09, 1.9, 0.07, x, 1.32, 1.93), M.blueDark)
  f.add(box(0.85, 1.65, 0.08, 4.9, 1.07, 1.93), M.blueDark)
  f.add(box(0.08, 0.28, 0.06, 5.18, 1.1, 1.99), M.steel)
  f.add(box(0.55, 0.42, 0.08, 5.82, 1.7, 1.93), M.window, { noCast: true })
  f.build()
  front.add(spill(5.4, 2.9, 4.2, 3.2, '#ffa24d', 0.45))
  const l = new Kit(lid, 40)
  l.add(box(4.7, 0.12, 2.3, 4.0, 2.47, 0.8), M.blue)
  for (const x of [2.85, 4.75]) {
    l.add(cyl(0.7, 0.7, 0.24, x, 2.62, 0.8, 32), M.steel)
    l.add(cyl(0.54, 0.54, 0.06, x, 2.76, 0.8, 32), M.steelDark)
    for (let a = 0; a < 3; a++) l.add(box(1.0, 0.04, 0.09, x, 2.8, 0.8, (a / 3) * Math.PI), M.steel)
  }
  l.build()
  const n = new Kit(inner, 41)
  n.add(box(3.7, 0.18, 1.2, 3.75, 0.33, 0.85), M.steelDark)
  n.add(box(1.75, 0.8, 0.82, 3.05, 0.84, 0.85), M.engine)
  n.add(box(1.9, 0.14, 0.95, 3.05, 0.47, 0.85), M.engine)
  n.add(rod(v(2.2, 1.68, 0.55), v(3.95, 1.68, 0.55), 0.11), M.copper)
  n.add(rod(v(2.2, 1.55, 1.18), v(3.95, 1.55, 1.18), 0.13), M.steelDark)
  n.add(rod(v(3.95, 1.55, 1.18), v(4.1, 1.55, -0.1), 0.13), M.steelDark)
  n.add(rod(v(4.1, 1.55, -0.1), v(6.2, 1.5, -0.1), 0.13), M.steelDark)
  n.add(new THREE.CylinderGeometry(0.52, 0.52, 1.15, 32).rotateZ(Math.PI / 2).translate(4.85, 0.92, 0.85), M.copper)
  for (let x = 4.45; x < 5.35; x += 0.18) n.add(new THREE.TorusGeometry(0.54, 0.025, 6, 32).rotateY(Math.PI / 2).translate(x, 0.92, 0.85), M.steelDark)
  n.add(box(0.42, 1.25, 0.95, 5.82, 1.0, 0.6), M.steel)
  for (let y = 0.5; y < 1.6; y += 0.16) n.add(box(0.5, 0.04, 1.0, 5.82, y, 0.6), M.heatCoil, { noCast: true })
  n.add(box(0.4, 0.8, 0.3, 2.05, 0.82, 0.15), M.white)
  n.add(box(0.1, 0.1, 0.04, 2.0, 1.0, 0.32), M.green, { noCast: true })
  n.add(box(0.1, 0.1, 0.04, 2.15, 1.0, 0.32), M.beacon, { noCast: true })
  n.build()
  const heads = []
  for (let i = 0; i < 6; i++) {
    const h = new THREE.Group()
    const hk = new Kit(h, 41)
    hk.add(box(0.19, 0.2, 0.44, 2.37 + i * 0.275, 1.35, 0.85), M.chrome)
    hk.add(cyl(0.07, 0.07, 0.18, 2.37 + i * 0.275, 1.5, 0.85, 10), M.steelDark)
    hk.build()
    inner.add(h)
    heads.push(h)
  }
  const coupling = new THREE.Group()
  coupling.position.set(4.1, 0.92, 0.85)
  const ck = new Kit(coupling, 41)
  ck.add(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 20).rotateZ(Math.PI / 2), M.chrome)
  ck.add(new THREE.BoxGeometry(0.1, 0.52, 0.1), M.heatCoil)
  ck.build()
  inner.add(coupling)
  part.open = (k) => {
    lid.position.y = k * 2.5
    front.position.set(0, 0, k * 2.5)
    inner.visible = k > 0.002
  }
  part.tick = (t) => {
    if (!inner.visible) return
    heads.forEach((h, i) => (h.position.y = Math.sin(t * 13 + i * 2.1) * 0.055))
    coupling.rotation.x = t * 9
  }
  part.open(0)
}

// ── теплицы ─────────────────────────────────────────────────────────────────────
function greenhouses(W, M) {
  const part = W.part('greenhouse', [50, 51, 52], {
    height: 4.2, spot: [14.6, 8.7, 11.6],
    focus: { target: [14.6, 1.7, 8.7], dist: 36, az: 0.42, el: 0.52, cut: { target: [14.6, 2.6, 8.7], dist: 40, az: 0.42, el: 0.56 } },
  })
  const x = 14.6, L = 13, w = 3.6, base = 0.28, wallH = 2.0, ridge = 3.35
  const wy = base + wallH, ry = base + ridge
  const r = rng(404)
  const lids = [], lights = []
  const glass = { drawHidden: true, noCast: true }
  const slopeLen = Math.hypot(w / 2, ridge - wallH)
  ;[4.4, 8.7, 13.0].forEach((z, gi) => {
    const id = 50 + gi
    const body = sub(part.group), lid = sub(part.group)
    lids.push(lid)
    const k = new Kit(body, id), t = new Kit(lid, id)
    k.add(box(L + 0.3, base, w + 0.3, x, base / 2, z), M.concreteDark)
    k.add(box(L - 0.1, 0.05, w - 0.1, x, base + 0.02, z), M.soil, { noCast: true })
    for (let i = 0; i <= 9; i++) {
      const xi = x - L / 2 + (i * L) / 9
      for (const s of [-1, 1]) {
        k.add(box(0.09, wallH, 0.09, xi, base + wallH / 2, z + (s * w) / 2), M.frame)
        t.add(bar(v(xi, wy, z + (s * w) / 2), v(xi, ry, z), 0.075), M.frame)
      }
    }
    for (const s of [-1, 1]) {
      k.add(box(L + 0.12, 0.11, 0.11, x, wy, z + (s * w) / 2), M.frame)
      k.add(box(L, 0.05, 0.07, x, base + 1.0, z + (s * w) / 2), M.frame, { drawHidden: true })
      t.add(box(L, 0.05, 0.05, x, (wy + ry) / 2, z + (s * w) / 4), M.frame, { drawHidden: true })
    }
    t.add(box(L + 0.14, 0.13, 0.13, x, ry, z), M.frame)
    for (const e of [-1, 1]) {
      const ex = x + (e * L) / 2
      for (const o of [-0.9, -0.45, 0.45, 0.9]) {
        const h = wallH + (ridge - wallH) * (1 - Math.abs(o) / (w / 2))
        k.add(box(0.07, Math.min(h, wallH), 0.07, ex, base + Math.min(h, wallH) / 2, z + o), M.frame, { drawHidden: Math.abs(o) > 0.5 })
      }
      k.add(box(0.07, 0.07, 0.9, ex, base + 1.75, z), M.frame)
    }
    for (const s of [-1, 1]) {
      k.add(new THREE.PlaneGeometry(L, wallH).translate(x, base + wallH / 2, z + (s * w) / 2), M.glass, glass)
      const phi = Math.atan2((-s * w) / 2, ridge - wallH)
      t.add(new THREE.PlaneGeometry(L, slopeLen).rotateX(phi).translate(x, (wy + ry) / 2, z + (s * w) / 4), M.glass, glass)
    }
    const rect = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, wallH), new THREE.Vector2(-w / 2, wallH)])
    const tri = new THREE.Shape([new THREE.Vector2(-w / 2, wallH), new THREE.Vector2(w / 2, wallH), new THREE.Vector2(0, ridge)])
    for (const e of [-1, 1]) {
      k.add(new THREE.ShapeGeometry(rect).rotateY(Math.PI / 2).translate(x + (e * L) / 2, base, z), M.glass, glass)
      t.add(new THREE.ShapeGeometry(tri).rotateY(Math.PI / 2).translate(x + (e * L) / 2, base, z), M.glass, glass)
    }
    for (const o of [-1.08, 0, 1.08]) k.add(box(L - 0.7, 0.34, 0.62, x, base + 0.2, z + o), M.soil, { drawHidden: true })
    for (const o of [-0.55, 0.55]) t.add(box(L - 1.0, 0.06, 0.1, x, wy + 0.1, z + o), M.growLamp, { noCast: true, drawHidden: true })
    k.build()
    t.build()
    const spots = []
    for (const o of [-1.08, 0, 1.08]) {
      for (let px = x - L / 2 + 0.55; px < x + L / 2 - 0.45; px += 0.3) spots.push([px + (r() - 0.5) * 0.14, z + o + (r() - 0.5) * 0.26])
    }
    const leaf = new THREE.IcosahedronGeometry(0.25, 0)
    const e = new THREE.Euler()
    const set = [[M.leafA, []], [M.leafB, []], [M.tomato, []]]
    for (const [px, pz] of spots) {
      const h = 0.7 + r() * 0.75
      qq.setFromEuler(e.set(r() * 0.5, r() * TAU, r() * 0.5))
      set[r() < 0.55 ? 0 : 1][1].push(new THREE.Matrix4().compose(v(px, base + 0.34 + 0.2 * h, pz), qq, v(0.75 + r() * 0.45, h * 1.15, 0.75 + r() * 0.45)))
      if (r() < 0.3) set[2][1].push(new THREE.Matrix4().compose(v(px + (r() - 0.5) * 0.3, base + 0.55 + r() * 0.35, pz + (r() < 0.5 ? -0.2 : 0.2)), qq, v(0.3, 0.3, 0.3)))
    }
    for (const [mat, list] of set) {
      const mesh = new THREE.InstancedMesh(tag(leaf.clone(), id), mat, list.length)
      list.forEach((m, i) => mesh.setMatrixAt(i, m))
      mesh.userData.drawHidden = true
      body.add(mesh)
    }
    body.add(spill(x, z, L + 7.0, w + 4.6, '#ff8424', 0.55))
    const light = new THREE.PointLight('#ff9238', 0, 11, 1.8)
    light.position.set(x, 2.7, z)
    W.scene.add(light)
    lights.push(light)
  })
  part.lights = lights.map((l) => ({ light: l, power: 22 }))
  part.open = (k) => lids.forEach((l, i) => (l.position.y = k * (3.1 + i * 0.15)))
  part.open(0)
}

// ── хранилище удобрения ─────────────────────────────────────────────────────────
function tank(W, M) {
  const x = -1.5, z = 10.2, R = 3.2, H = 1.35, half = 1.1
  const part = W.part('tank', [60, 61], {
    height: 2.6, spot: [x, z, 5.4],
    focus: { target: [x, 0.9, z], dist: 19, az: FRONT, el: 0.55, cut: { target: [x + 0.5, 0.8, z + 0.5], dist: 21, az: FRONT, el: 0.46 } },
  })
  const back = sub(part.group), front = sub(part.group), inner = sub(part.group)
  const sector = (from, arc) => {
    const b0 = from - Math.PI / 2, b1 = b0 + arc
    const sh = new THREE.Shape()
    sh.absarc(0, 0, R, b0, b1, false)
    sh.absarc(0, 0, R - 0.28, b1, b0, true)
    return new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: false, curveSegments: 48 }).rotateX(-Math.PI / 2).translate(x, 0, z)
  }
  const s = new Kit(back, 60), f = new Kit(front, 60)
  s.add(sector(FRONT + half, TAU - 2 * half), M.concrete)
  f.add(sector(FRONT - half, 2 * half), M.concrete)
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU
    const kit = Math.abs(angDiff(a, FRONT)) < half ? f : s
    kit.add(box(0.16, H - 0.2, 0.16, x + Math.sin(a) * (R + 0.03), H / 2, z + Math.cos(a) * (R + 0.03), a), M.concrete)
  }
  s.add(bar(v(x - R, H + 0.16, z), v(x + R, H + 0.16, z), 0.22, 0.12), M.steel)
  s.add(cyl(0.34, 0.34, 0.5, x, H + 0.4, z), M.steelDark)
  s.build()
  f.build()
  const n = new Kit(inner, 61)
  n.add(cyl(R - 0.3, R - 0.3, 0.34, x, 0.17, z, 72), M.soil)
  n.add(new THREE.CircleGeometry(R - 0.28, 72).rotateX(-Math.PI / 2).translate(x, H - 0.34, z), M.liquid, { noCast: true })
  n.add(new THREE.CylinderGeometry(R - 0.3, R - 0.3, H - 0.7, 72, 1, true).translate(x, (H - 0.34 + 0.34) / 2, z), M.slurry, { drawHidden: true, noCast: true })
  n.add(cyl(0.1, 0.1, H, x, H / 2 + 0.3, z, 12), M.chrome)
  n.build()
  part.open = (k) => front.position.copy(dirOf(FRONT)).multiplyScalar(k * 2.8)
  part.open(0)
}

// ── трубы ───────────────────────────────────────────────────────────────────────
function pipes(W, M) {
  const up = v(0, 1, 0)
  const run = (part, id, pts, radius, mat, bend = 0.7) => {
    const k = new Kit(part.group, id)
    const curve = pipeCurve(pts.map((p) => v(...p)), bend)
    const len = curve.getLength()
    k.add(along(new THREE.TubeGeometry(curve, Math.ceil(len * 9), radius, 14), (u) => u, (u) => u * len), mat)
    for (let s = 0.7; s < len - 0.4; s += 2.5) {
      const u = s / len
      const p = curve.getPointAt(u), t = curve.getTangentAt(u).normalize()
      const g = new THREE.CylinderGeometry(radius * 1.45, radius * 1.45, 0.13, 16)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, t))
      k.add(along(g.translate(p.x, p.y, p.z), u, s), M.flange)
    }
    for (let s = 1.9; s < len - 0.8; s += 3.4) {
      const u = s / len
      const p = curve.getPointAt(u), t = curve.getTangentAt(u)
      if (p.y > 1.15 && p.y < 4 && Math.abs(t.y) < 0.3) k.add(along(box(0.14, p.y - radius, 0.14, p.x, (p.y - radius) / 2, p.z), u, s), M.steelDark)
      else if (p.y <= 1.15) k.add(along(box(0.42, p.y - radius + 0.02, 0.42, p.x, (p.y - radius) / 2, p.z), u, s), M.concreteDark)
    }
    k.build()
  }
  const make = (key, ids, focus) => W.part(key, ids, { height: 8, path: true, focus })

  const slurry = make('pipeSlurry', [70, 71, 72], { target: [-4, 1.2, -3], dist: 34, az: 0.4, el: 0.6 })
  run(slurry, 70, [[-10.6, 0.9, 1.5], [-6.5, 0.9, 1.5], [-6.5, 0.9, -5.9]], 0.25, M.pipeSlurry)
  run(slurry, 71, [[1.2, 0.8, -7.0], [4.7, 0.8, -7.0]], 0.24, M.pipeSlurry)
  run(slurry, 72, [[12.9, 0.8, -8.0], [15.7, 0.8, -8.0]], 0.22, M.pipeSlurry)

  const gas = make('pipeGas', [74, 73, 75], { target: [-3, 3.5, -5], dist: 42, az: 0.4, el: 0.55 })
  run(gas, 73, [[-3, 5.95, -9], [-3, 7.2, -9], [-9.2, 7.2, -9.2], [-11.3, 5.6, -9.2]], 0.17, M.pipeGas)
  run(gas, 74, [[8.6, 5.95, -9.4], [8.6, 7.9, -9.4], [-2.2, 7.9, -9.4], [-2.2, 5.9, -9.4]], 0.17, M.pipeGas)
  run(gas, 75, [[-13.2, 1.75, -9.2], [-13.2, 1.55, -3.4], [0.9, 1.55, -3.4], [0.9, 1.55, 0.2], [1.9, 1.55, 0.2]], 0.17, M.pipeGas)

  const heat = make('pipeHeat', [76, 77], { target: [8, 1, 7], dist: 28, az: 0.2, el: 0.6 })
  run(heat, 76, [[6.0, 0.95, 1.55], [7.4, 0.95, 1.55], [7.4, 0.95, 13.2]], 0.2, M.pipeHeat)
  for (const z of [4.4, 8.7, 13.0]) run(heat, 77, [[7.4, 0.95, z], [8.35, 0.95, z]], 0.17, M.pipeHeat)

  const soil = make('pipeSoil', [78, 79], { target: [1, 0.8, 4], dist: 32, az: 0.35, el: 0.65 })
  run(soil, 78, [[-3.2, 0.62, -4.6], [-3.2, 0.62, 6.0], [-2.4, 0.62, 7.5]], 0.23, M.pipeSoil)
  run(soil, 79, [[1.4, 0.5, 11.0], [8.3, 0.5, 11.0]], 0.2, M.pipeSoil)
}

// ── машины и люди ───────────────────────────────────────────────────────────────
function wheel(k, M, x, y, z, r = 0.42) {
  k.add(new THREE.CylinderGeometry(r, r, 0.32, 24).rotateX(Math.PI / 2).translate(x, y, z), M.tyre)
  k.add(new THREE.CylinderGeometry(r * 0.46, r * 0.46, 0.36, 18).rotateX(Math.PI / 2).translate(x, y, z), M.rim)
}

function cabin(k, M, color) {
  k.add(box(4.5, 0.26, 1.35, 0, 0.62, 0), M.steelDark)
  k.add(box(1.35, 1.36, 1.62, 1.65, 1.42, 0), color)
  k.add(box(0.06, 0.62, 1.4, 2.33, 1.72, 0), M.glassDark)
  for (const s of [-1, 1]) {
    k.add(box(0.78, 0.55, 0.05, 1.78, 1.74, s * 0.815), M.glassDark)
    k.add(box(0.06, 0.16, 0.28, 2.34, 0.92, s * 0.52), M.headlight, { noCast: true })
    k.add(box(0.06, 0.16, 0.18, -2.32, 0.95, s * 0.6), M.tail, { noCast: true })
    for (const wx of [1.55, -0.65, -1.62]) wheel(k, M, wx, 0.42, s * 0.76)
  }
  k.add(cyl(0.12, 0.14, 0.18, 1.55, 2.19, 0, 12), M.beacon, { noCast: true })
}

// путь машины: задаётся точками, положение — долей пути
function route(part, points) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => v(x, 0, z)), false, 'catmullrom', 0.15)
  part.place = (u) => {
    const p = curve.getPointAt(Math.min(0.999, Math.max(0.001, u)))
    const t = curve.getTangentAt(Math.min(0.999, Math.max(0.001, u)))
    part.group.position.set(p.x, 0, p.z)
    part.group.rotation.y = Math.atan2(-t.z, t.x)
  }
}

function trucks(W, M) {
  const part = W.part('truck', [80, 81], { height: 3.4 })
  const body = sub(part.group), side = sub(part.group), inner = sub(part.group)
  const k = new Kit(body, 80)
  cabin(k, M, M.orange)
  // кузов: стенки по отдельности, чтобы борт можно было открыть
  k.add(box(2.9, 0.1, 1.72, -0.6, 0.85, 0), M.truckBody)
  k.add(box(2.9, 0.1, 1.72, -0.6, 2.32, 0), M.truckBody)
  k.add(box(2.9, 1.5, 0.08, -0.6, 1.58, -0.82), M.truckBody)
  k.add(box(0.1, 1.5, 1.72, 0.82, 1.58, 0), M.truckBody)
  k.add(new THREE.CylinderGeometry(0.78, 0.78, 1.72, 24, 1, true, Math.PI, Math.PI).rotateX(Math.PI / 2).translate(-2.05, 1.58, 0), M.truckBody)
  k.build()
  const sk = new Kit(side, 80)
  sk.add(box(2.9, 1.5, 0.08, -0.6, 1.58, 0.82), M.truckBody)
  sk.add(box(2.7, 0.14, 0.04, -0.65, 1.35, 0.88), M.trim)
  for (const ox of [-1.5, -0.65, 0.2]) sk.add(box(0.09, 1.42, 0.05, ox, 1.58, 0.875), M.truckBody)
  sk.build()
  const nk = new Kit(inner, 81)
  const r = rng(808), foods = [M.foodA, M.foodB, M.foodC, M.foodD]
  for (let i = 0; i < 3; i++) {
    const x = -1.5 + i * 0.86
    nk.add(box(0.7, 0.75, 1.2, x, 1.3, 0.02), [M.binGreen, M.binGreen, M.binGreen][i])
    for (let j = 0; j < 9; j++) nk.add(new THREE.IcosahedronGeometry(0.14 + r() * 0.1, 0).translate(x + (r() - 0.5) * 0.45, 1.72 + r() * 0.12, (r() - 0.5) * 0.9), foods[(i + j) % 4])
  }
  nk.build()
  const glow = spill(4.8, 0, 5.6, 3.0, '#ffe2b0', 0.55)
  part.group.add(glow)
  route(part, [[-78, 9.4], [-50, 9.4], [-30, 9.4], [-22, 9.35], [-19.4, 9.2]])
  part.focus = () => ({ target: [part.group.position.x, 1.3, part.group.position.z], dist: 16, az: 0.35, el: 0.36, cut: { target: [part.group.position.x, 1.5, part.group.position.z + 0.5], dist: 17, az: 0.15, el: 0.3 } })
  part.open = (o) => {
    side.position.set(0, -o * 0.2, o * 1.9)
    inner.visible = o > 0.002
  }
  part.open(0)
  part.place(1)

  const veg = W.part('vegTruck', [83], { height: 3.2 })
  const g = new Kit(veg.group, 83)
  cabin(g, M, M.binGreen)
  g.add(box(3.0, 0.16, 1.75, -0.65, 0.86, 0), M.vegBody)
  for (const s of [-1, 1]) g.add(box(3.0, 0.4, 0.08, -0.65, 1.12, s * 0.84), M.vegBody)
  g.add(box(0.08, 0.4, 1.75, -2.14, 1.12, 0), M.vegBody)
  const greens = [M.leafA, M.leafB, M.tomato, M.foodA]
  for (let i = 0; i < 6; i++) {
    const x = -1.75 + (i % 3) * 0.95, z = i < 3 ? -0.4 : 0.4
    g.add(box(0.8, 0.45, 0.68, x, 1.18, z), M.wood)
    for (let j = 0; j < 8; j++) g.add(new THREE.IcosahedronGeometry(0.16, 0).translate(x + (r() - 0.5) * 0.55, 1.46 + r() * 0.1, z + (r() - 0.5) * 0.4), greens[i % 4])
  }
  g.build()
  veg.group.add(spill(4.8, 0, 5.6, 3.0, '#ffe2b0', 0.55))
  route(veg, [[8.6, 15.85], [0, 15.85], [-7.6, 15.7], [-9.0, 13.6], [-9.2, 11.0], [-11.5, 9.55], [-18, 9.4], [-40, 9.4], [-76, 9.4]])
  veg.focus = () => ({ target: [veg.group.position.x, 1.3, veg.group.position.z], dist: 16, az: 0.35, el: 0.36 })
  veg.place(0)

  const car = W.part('car', [82], { height: 2, pick: false })
  const c = new Kit(car.group, 82)
  const cx = -21.1, cz = -3.2
  c.add(box(1.5, 0.5, 2.8, cx, 0.64, cz), M.coatBlue)
  c.add(box(1.34, 0.46, 1.45, cx, 1.1, cz - 0.15), M.coatBlue)
  c.add(box(1.38, 0.32, 1.2, cx, 1.12, cz - 0.15), M.glassDark)
  for (const s of [-1, 1]) for (const wz of [-0.9, 0.92]) c.add(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 20).rotateZ(Math.PI / 2).translate(cx + s * 0.74, 0.34, cz + wz), M.tyre)
  c.build()
}

function people(W, M) {
  const part = W.part('people', [90], { height: 2, pick: false })
  const k = new Kit(part.group, 90)
  const list = [[-14.1, 8.25, M.coatYellow], [-13.35, 8.55, M.coatRed], [6.7, 15.5, M.coatRed], [2.9, 3.5, M.coatYellow], [-8.9, 13.6, M.coatBlue], [22.7, 15.7, M.coatYellow]]
  for (const [x, z, coat] of list) {
    for (const s of [-0.09, 0.09]) k.add(cyl(0.07, 0.07, 0.42, x + s, 0.24, z, 8), M.pants)
    k.add(new THREE.CapsuleGeometry(0.19, 0.36, 4, 12).translate(x, 0.74, z), coat)
    k.add(ball(0.14, x, 1.2, z, 14, 10), M.skin)
    k.add(ball(0.15, x, 1.26, z - 0.01, 14, 8), coat)
  }
  k.build()
}

export function plant(W, M) {
  hall(W, M)
  reactor(W, M, 'reactor', -3, -9, 4.8, 3.2, 2.8, 20)
  reactor(W, M, 'reactor2', 8.7, -9.4, 4.8, 3.2, 2.8, 23)
  reactor(W, M, 'post', 18.7, -8.0, 3.3, 2.5, 1.9, 26)
  gasHolder(W, M)
  chp(W, M)
  greenhouses(W, M)
  tank(W, M)
  pipes(W, M)
  trucks(W, M)
  people(W, M)
}
