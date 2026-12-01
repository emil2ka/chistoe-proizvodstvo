// Окружение площадки: степь, дороги, забор, деревья, фонари, ветряк, Байтерек и город.
import * as THREE from 'three'
import { Kit, tag, v, box, cyl, ball, ring, bar, rng } from '../kit.js'
import { spill } from '../atmosphere.js'

const TAU = Math.PI * 2

function hill(x, z) {
  const n = (a, b) => Math.sin(a * 1.7 + Math.cos(b * 1.3)) * Math.cos(b * 0.9 - a * 0.4)
  return n(x * 0.055, z * 0.065) * 0.7 + n(x * 0.15 + 3, z * 0.13 - 2) * 0.3
}

export function ground(scene, M) {
  const geo = new THREE.PlaneGeometry(900, 900, 380, 380).rotateX(-Math.PI / 2)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    const out = Math.max(x - 31, -x - 74, -z - 28, z - 52, 0)
    const k = Math.min(1, out / 16)
    p.setY(i, k * Math.max(-0.05, hill(x, z) * 0.75 + 0.18))
  }
  geo.computeVertexNormals()
  const m = new THREE.Mesh(tag(geo, 1), M.ground)
  m.receiveShadow = true
  scene.add(m)
}

export function roads(W, M) {
  const part = W.part('roads', [2], { height: 1, pick: false })
  const k = new Kit(part.group, 2)
  const flat = { noCast: true }
  k.add(box(70, 0.06, 3.0, -44.8, 0.03, 9.4), M.asphalt, flat)
  k.add(box(190, 0.06, 3.6, 0, 0.03, 20.8), M.asphalt, flat)
  k.add(box(6.2, 0.05, 2.1, -16.4, 0.027, 6.95), M.asphalt, flat)
  k.add(box(3.4, 0.05, 5.6, -21.1, 0.026, -2.6), M.asphalt, flat)
  k.add(box(1.8, 0.05, 7.8, -9.0, 0.028, 12.1), M.asphalt, flat)
  k.add(box(32.4, 0.05, 1.7, 6.6, 0.024, 15.85), M.asphalt, flat)
  for (let x = -78; x < 90; x += 3.2) k.add(box(1.5, 0.02, 0.14, x, 0.068, 20.8), M.mark, flat)
  for (let x = -76; x < -11; x += 2.7) k.add(box(1.2, 0.02, 0.12, x, 0.068, 9.4), M.mark, flat)
  const r = rng(5)
  const bank = (x, z) => new THREE.SphereGeometry(1, 12, 6).scale(1.1 + r() * 0.9, 0.12 + r() * 0.12, 0.26 + r() * 0.2).translate(x, 0.02, z)
  for (let x = -60; x < 62; x += 2.1) {
    k.add(bank(x + r(), 18.75 - r() * 0.2), M.bank, { drawHidden: true })
    k.add(bank(x + r(), 22.9 + r() * 0.2), M.bank, { drawHidden: true })
  }
  for (let x = -62; x < -36; x += 2.1) {
    k.add(bank(x + r(), 7.6), M.bank, { drawHidden: true })
    k.add(bank(x + r(), 11.2), M.bank, { drawHidden: true })
  }
  k.build()
}

export function fence(W, M) {
  const part = W.part('fence', [3], { height: 2, pick: false, flat: true })
  const k = new Kit(part.group, 3)
  const x0 = -23, x1 = 24.8, z0 = -16, z1 = 17.6
  const run = (a, b) => {
    const n = Math.max(1, Math.round(a.distanceTo(b) / 1.9))
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n)
      k.add(box(0.11, 1.0, 0.11, p.x, 0.5, p.z), M.fence)
    }
    for (const y of [0.48, 0.86]) k.add(bar(v(a.x, y, a.z), v(b.x, y, b.z), 0.05), M.fence)
  }
  run(v(x0, 0, z0), v(x1, 0, z0))
  run(v(x1, 0, z0), v(x1, 0, z1))
  run(v(x1, 0, z1), v(x0, 0, z1))
  run(v(x0, 0, z1), v(x0, 0, 11.4))
  run(v(x0, 0, 7.4), v(x0, 0, z0))
  for (const z of [7.4, 11.4]) k.add(box(0.3, 1.6, 0.3, x0, 0.8, z), M.concreteDark)
  k.build()
}

export function trees(W, M) {
  const part = W.part('trees', [100], { height: 5, pick: false, flat: true })
  const r = rng(20261201)
  const cone = (rad, h, y) => new THREE.ConeGeometry(rad, h, 14, 1, false).translate(0, y, 0)
  const crown = new THREE.Group()
  const ck = new Kit(crown, 100)
  ck.add(cone(1.05, 1.5, 1.2), M.spruce).add(cone(0.82, 1.35, 2.05), M.spruce).add(cone(0.55, 1.2, 2.85), M.spruce)
  const [crownMesh] = ck.build()
  const trunkGeo = tag(cyl(0.13, 0.18, 0.8, 0, 0.4, 0, 8), 100)
  const spots = []
  const zone = (x0, x1, z0, z1, n, s0 = 0.75, s1 = 1.3) => {
    let tries = 0, made = 0
    while (made < n && tries++ < n * 30) {
      const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0)
      if (spots.some((p) => Math.hypot(p[0] - x, p[1] - z) < 1.5)) continue
      if (Math.abs(z - 9.4) < 2.9 && x < -23) continue
      spots.push([x, z, s0 + r() * (s1 - s0)])
      made++
    }
  }
  zone(-31, 31, -23, -17.4, 30)
  zone(26.6, 33, -16, 17, 17)
  zone(-58, -43, 24.8, 30, 8)
  zone(26, 42, 26.4, 31, 7, 0.6, 1.0)
  zone(-22, -17.6, -14.8, -11.6, 4, 0.7, 1.0)
  zone(-12, -9.6, 17.9, 18.4, 1, 0.6, 0.8)
  zone(-62, -34, -36, -24.5, 22, 0.7, 1.4)
  zone(-76, -67, -22, 5, 12, 0.8, 1.4)
  zone(34, 64, -40, 12, 34, 0.7, 1.4)
  zone(-52, -22, -42, -26, 18, 0.8, 1.5)
  zone(2, 50, -42, -27, 26, 0.8, 1.5)
  zone(13, 27.5, -34, -25, 14, 0.6, 1.05)
  zone(35, 48, -62, -42, 18, 0.7, 1.2)
  zone(-74, -46, 30, 52, 20)
  zone(27, 62, 32, 50, 18)
  const crowns = new THREE.InstancedMesh(crownMesh.geometry, M.spruce, spots.length)
  const trunks = new THREE.InstancedMesh(trunkGeo, M.trunk, spots.length)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion()
  spots.forEach(([x, z, s], i) => {
    q.setFromAxisAngle(v(0, 1, 0), r() * TAU)
    m4.compose(v(x, 0, z), q, v(s, s * (0.9 + r() * 0.3), s))
    crowns.setMatrixAt(i, m4)
    trunks.setMatrixAt(i, m4)
  })
  for (const m of [crowns, trunks]) {
    m.castShadow = true
    m.receiveShadow = true
    part.group.add(m)
  }
}

export function lamps(W, M) {
  const part = W.part('lamps', [110], { height: 4, pick: false, flat: true })
  const k = new Kit(part.group, 110)
  const list = [[-22.2, 6.9], [-11.3, 11.4], [-7.4, 17.0], [5.9, 16.9], [23.7, 1.8], [-5.2, 4.9], [-42, 18.4], [25, 23.4], [23.4, -13.4]]
  for (const [x, z] of list) {
    k.add(cyl(0.065, 0.095, 2.9, x, 1.45, z, 10), M.pole)
    k.add(box(0.55, 0.08, 0.08, x + 0.22, 2.9, z), M.pole)
    k.add(box(0.42, 0.13, 0.26, x + 0.5, 2.84, z), M.lamp, { noCast: true })
    part.group.add(spill(x + 0.5, z, 6.2, 6.2, '#ffa445', 0.72))
  }
  k.build()
}

export function turbine(W, M) {
  const part = W.part('turbine', [120, 121], {
    height: 18,
    spot: [22.3, -13.2, 5],
    focus: { target: [22.3, 8.2, -13.2], dist: 40, az: 0.55, el: 0.2 },
  })
  const g = new THREE.Group()
  g.position.set(22.3, 0, -13.2)
  g.rotation.y = 0.55
  const k = new Kit(g, 120)
  k.add(cyl(0.17, 0.42, 11.6, 0, 5.8, 0, 28), M.white)
  k.add(cyl(0.7, 0.75, 0.35, 0, 0.17, 0, 28), M.concreteDark)
  k.add(box(0.55, 0.55, 1.35, 0, 11.75, 0.05), M.white)
  k.build()
  const rotor = new THREE.Group()
  rotor.position.set(0, 11.75, 0.86)
  const rk = new Kit(rotor, 121)
  const blade = new THREE.Shape([
    new THREE.Vector2(-0.14, 0.2), new THREE.Vector2(0.34, 1.2), new THREE.Vector2(0.1, 4.9),
    new THREE.Vector2(-0.02, 5.0), new THREE.Vector2(-0.2, 1.0),
  ])
  for (let i = 0; i < 3; i++) rk.add(new THREE.ExtrudeGeometry(blade, { depth: 0.07, bevelEnabled: false }).rotateZ((i / 3) * TAU), M.white)
  rk.add(ball(0.32, 0, 0, 0.08, 20, 14), M.steel)
  rk.build()
  g.add(rotor)
  part.group.add(g)
  part.tick = (t) => (rotor.rotation.z = -t * 0.8 - 0.35)
}

export function baiterek(W, M) {
  const part = W.part('baiterek', [130, 131, 132], {
    height: 18,
    spot: [-8.4, -40.5, 9],
    focus: { target: [-8.4, 6.4, -40.5], dist: 36, az: 0.5, el: 0.22 },
  })
  const g = new THREE.Group()
  g.position.set(-8.4, 0, -40.5)
  g.scale.setScalar(0.8)
  const k = new Kit(g, 130)
  k.add(cyl(2.9, 3.3, 0.7, 0, 0.35, 0, 48), M.towerWhite)
  k.add(cyl(1.9, 2.3, 0.7, 0, 1.0, 0, 48), M.towerWhite)
  k.add(cyl(0.38, 0.58, 11.6, 0, 6.6, 0, 24), M.towerWhite)
  const profile = [[1.2, 1.95], [3.6, 1.2], [6.8, 0.78], [9.6, 0.86], [11.4, 1.35], [13.0, 2.05], [14.5, 2.32]]
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU
    const pts = profile.map(([h, rad]) => v(Math.cos(a + h * 0.025) * rad, h, Math.sin(a + h * 0.025) * rad))
    k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.14, 6), M.towerWhite)
  }
  k.add(ring(1.0, 0.09, 0, 8.2, 0, 36), M.towerWhite)
  k.build()
  const gk = new Kit(g, 132)
  gk.add(ball(1.85, 0, 13.9, 0, 48, 32), M.gold)
  gk.build()
  part.group.add(g)
  part.group.add(spill(-8.4, -40.5, 12, 12, '#ffb35e', 0.45))
}

export function city(W, M) {
  const part = W.part('city', [133], { height: 14, pick: false, flat: true })
  const r = rng(77)
  const k = new Kit(part.group, 133)
  let made = 0, tries = 0
  const used = []
  while (made < 46 && tries++ < 1600) {
    const x = -90 + r() * 160, z = -92 + r() * 38
    if (Math.abs(x + 8.4) < 8.5 && z > -62) continue
    const w = 2.2 + r() * 2.8, d = 2.2 + r() * 2.2, h = 2.6 + r() ** 1.6 * 9
    if (used.some((u) => Math.abs(u[0] - x) < (u[2] + w) / 2 + 0.8 && Math.abs(u[1] - z) < (u[3] + d) / 2 + 0.8)) continue
    used.push([x, z, w, d])
    made++
    k.add(box(w, h, d, x, h / 2, z), M.farCity)
    k.add(box(w * 0.5, 0.5, d * 0.5, x, h + 0.25, z), M.farCity)
    for (let fy = 1.32; fy < h - 0.3; fy += 0.9) k.add(box(w + 0.1, 0.07, d + 0.1, x, fy, z), M.farCity, { noCast: true })
    for (let wy = 0.9; wy < h - 0.4; wy += 0.9) {
      for (let wx = -w / 2 + 0.45; wx < w / 2 - 0.3; wx += 0.7) if (r() < 0.46) k.add(box(0.3, 0.36, 0.05, x + wx, wy, z + d / 2 + 0.07), M.farWindow, { drawHidden: true, noCast: true })
      for (let wz = -d / 2 + 0.45; wz < d / 2 - 0.3; wz += 0.7) if (r() < 0.36) k.add(box(0.05, 0.36, 0.3, x + w / 2 + 0.07, wy, z + wz), M.farWindow, { drawHidden: true, noCast: true })
    }
  }
  k.build()
}
