// Слева от площадки — как сейчас: полигон, старый завод, ворота, контейнеры и «экспонаты» для ползунка лет.
import * as THREE from 'three'
import { Kit, tag, v, box, cyl, ball, ring, rng, signMesh } from '../kit.js'
import { spill, steam } from '../atmosphere.js'

const TAU = Math.PI * 2
const sub = (parent) => {
  const g = new THREE.Group()
  parent.add(g)
  return g
}

function heap(W, M) {
  const part = W.part('landfill', [140, 142], {
    height: 7.5, spot: [-50, -7, 15], rise: 8,
    focus: { target: [-48.5, 2.4, -5.5], dist: 44, az: 0.4, el: 0.42 },
  })
  const cx = -50, cz = -7.5
  const mound = sub(part.group)
  mound.position.set(cx, 0, cz)
  const geo = new THREE.SphereGeometry(1, 64, 22, 0, TAU, 0, Math.PI / 2)
  const p = geo.attributes.position
  const bump = (x, y, z) => 1 + 0.12 * Math.sin(x * 9 + z * 4) * Math.cos(z * 7 - y * 5) + 0.07 * Math.sin(x * 17 - y * 11 + z * 13)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const b = bump(x, y, z)
    p.setXYZ(i, x * 10.5 * b, y * 4.4 * b, z * 7.6 * b)
  }
  geo.computeVertexNormals()
  const mk = new Kit(mound, 140)
  mk.add(geo, M.dump)
  mk.build()
  const r = rng(140)
  const shapes = [new THREE.BoxGeometry(1, 0.62, 0.8), new THREE.CylinderGeometry(0.36, 0.36, 1.0, 10), new THREE.IcosahedronGeometry(0.58, 0)]
  const colors = [M.trashRed, M.trashBlue, M.trashPale, M.trashGreen, M.trashOchre, M.trashDark]
  const buckets = shapes.flatMap((s) => colors.map((m) => ({ s, m, list: [] })))
  const e = new THREE.Euler(), q = new THREE.Quaternion()
  const put = (pos, sc) => {
    const b = buckets[Math.floor(r() * buckets.length)]
    q.setFromEuler(e.set(r() * TAU, r() * TAU, r() * TAU))
    b.list.push(new THREE.Matrix4().compose(pos, q, v(sc, sc * (0.6 + r() * 0.7), sc)))
  }
  for (let i = 0; i < 300; i++) {
    const a = r() * TAU, u = Math.acos(r())
    const x = Math.sin(u) * Math.cos(a), y = Math.cos(u), z = Math.sin(u) * Math.sin(a)
    const b = bump(x, y, z) * 1.01
    put(v(x * 10.5 * b, y * 4.4 * b, z * 7.6 * b), 0.45 + r() * 0.75)
  }
  for (let i = 0; i < 110; i++) {
    const a = r() * TAU, d = 1.02 + r() * 0.42
    const x = Math.cos(a) * 10.5 * d, z = Math.sin(a) * 7.6 * d
    if (z > 8.6 || x > 12.8) continue
    put(v(x, 0.12 + r() * 0.2, z), 0.3 + r() * 0.5)
  }
  for (const b of buckets) {
    if (!b.list.length) continue
    const mesh = new THREE.InstancedMesh(tag(b.s.clone(), 140), b.m, b.list.length)
    b.list.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.castShadow = true
    mesh.receiveShadow = true
    mound.add(mesh)
  }
  const dz = sub(part.group)
  dz.position.set(-37.2, 0, -4.6)
  dz.rotation.y = 2.7
  const d = new Kit(dz, 142)
  for (const s of [-0.85, 0.85]) {
    d.add(box(3.2, 0.6, 0.55, 0, 0.32, s), M.tyre)
    for (const x of [-1.25, 0, 1.25]) d.add(new THREE.CylinderGeometry(0.28, 0.28, 0.62, 16).rotateX(Math.PI / 2).translate(x, 0.32, s), M.steelDark)
  }
  d.add(box(2.4, 0.75, 1.35, 0.1, 0.98, 0), M.dozer)
  d.add(box(1.15, 1.05, 1.2, -0.45, 1.85, 0), M.dozer)
  d.add(box(1.18, 0.6, 1.23, -0.45, 1.98, 0), M.glassDark)
  d.add(cyl(0.1, 0.1, 0.9, 0.85, 1.75, 0.45, 10), M.steelDark)
  d.add(box(0.28, 1.05, 2.9, 2.0, 0.65, 0), M.dozer)
  for (const s of [-0.65, 0.65]) d.add(box(0.85, 0.16, 0.14, 1.55, 0.7, s), M.steelDark)
  d.add(cyl(0.1, 0.12, 0.14, -0.45, 2.45, 0, 10), M.beacon)
  d.build()
  part.group.add(spill(-36.6, -3.4, 7, 5, '#ffb35a', 0.35))
}

function factory(W, M) {
  const part = W.part('factory', [143, 144], {
    height: 15, spot: [-63, -18, 11], rise: 16,
    focus: { target: [-63, 5.5, -18], dist: 40, az: 0.45, el: 0.3 },
  })
  const k = new Kit(part.group, 143)
  const x = -63, z = -17.5
  k.add(box(10.5, 4.6, 7, x, 2.3, z), M.oldBrick)
  const roof = new THREE.Shape([new THREE.Vector2(-5.4, 0), new THREE.Vector2(5.4, 0), new THREE.Vector2(0, 1.7)])
  k.add(new THREE.ExtrudeGeometry(roof, { depth: 7.1, bevelEnabled: false }).translate(x, 4.6, z - 3.55), M.roof)
  for (let i = -4; i <= 4; i += 2) {
    k.add(box(0.95, 1.3, 0.08, x + i, 2.4, z + 3.52), i === 0 ? M.window : M.glassDark)
    k.add(box(1.1, 0.12, 0.16, x + i, 1.7, z + 3.56), M.concreteDark)
  }
  k.add(box(4.2, 2.8, 4.5, x + 7.0, 1.4, z + 0.6), M.concreteDark)
  k.build()
  const c = new Kit(part.group, 144)
  const tops = []
  for (const cx of [x - 2.6, x + 2.6]) {
    const cz = z - 2.2
    for (let i = 0; i < 8; i++) {
      const rb = 0.82 - i * 0.045
      c.add(cyl(rb - 0.045, rb, 1.5, cx, 4.2 + i * 1.5 + 0.75, cz, 24), i % 2 ? M.chimneyWhite : M.chimneyRed)
    }
    c.add(ring(0.52, 0.09, cx, 16.25, cz, 24), M.steelDark)
    tops.push(v(cx, 16.5, cz))
  }
  c.build()
  const smoke = tops.map((t, i) => steam(W.fx, t, { count: 30, rise: 10, size: 1.9, opacity: 0.8, color: i ? '#5b5058' : '#6d6068', wind: [3.4, -1.2], rate: 0.07 }))
  part.tick = (t) => smoke.forEach((s) => s(t, part.alive ?? 0))
  part.off = () => smoke.forEach((s) => s(0, 0))
}

function gate(W, M) {
  const part = W.part('gate', [141], {
    height: 5.5, spot: [-33, 5, 6.5], rise: 6,
    focus: { target: [-32.9, 1.8, 6], dist: 20, az: 0.3, el: 0.32 },
  })
  const k = new Kit(part.group, 141)
  for (const x of [-35.4, -30.4]) {
    k.add(box(0.5, 3.6, 0.5, x, 1.8, 6.4), M.concreteDark)
    k.add(box(0.62, 0.16, 0.62, x, 3.66, 6.4), M.trim)
  }
  k.add(box(5.5, 0.18, 0.22, -32.9, 3.55, 6.4), M.steelDark)
  k.add(box(1.5, 2.0, 1.4, -37.0, 1.0, 6.2), M.blue)
  k.add(box(0.8, 0.7, 0.06, -37.0, 1.35, 6.93), M.window)
  k.add(box(1.75, 0.14, 1.65, -37.0, 2.08, 6.2), M.roof)
  k.build()
  const sign = signMesh('ПОЛИГОН', 3.4, 0.8, 141, { bg: '#33241c', fg: '#ffd9a0', size: 80 })
  sign.position.set(-32.9, 4.1, 6.52)
  part.group.add(sign)
  const arm = new THREE.Group()
  arm.position.set(-35.1, 1.45, 6.75)
  const a = new Kit(arm, 141)
  for (let i = 0; i < 7; i++) a.add(box(0.66, 0.2, 0.14, 0.33 + i * 0.66, 0, 0), i % 2 ? M.chimneyWhite : M.chimneyRed)
  a.add(box(0.5, 0.45, 0.3, -0.1, 0, 0), M.steelDark)
  a.build()
  part.group.add(arm)
  const alarm = new THREE.Group()
  const al = new Kit(alarm, 141)
  for (const x of [-35.4, -30.4]) al.add(ball(0.3, x, 3.95, 6.4, 18, 12), M.alarm, { noCast: true })
  al.build()
  alarm.add(spill(-32.9, 7.5, 10, 6, '#ff3020', 0.85))
  part.group.add(alarm)
  alarm.visible = false
  part.arm = (open) => (arm.rotation.z = open * 1.25)
  part.alarm = (on) => (alarm.visible = on)
  part.arm(0)
}

function bins(W, M) {
  const part = W.part('bins', [145], {
    height: 3, spot: [-26.5, 1.4, 5.2], rise: 3.6,
    focus: { target: [-26.5, 1.2, 1.6], dist: 16, az: 0.22, el: 0.42 },
  })
  const k = new Kit(part.group, 145)
  const list = [[-29.0, 'ПЛАСТИК', M.binYellow], [-27.3, 'БУМАГА', M.binBlue], [-25.6, 'СТЕКЛО', M.binGreen], [-23.9, 'АКБ', M.binRed]]
  for (const [x, name, mat] of list) {
    const z = 1.6
    k.add(box(1.45, 1.35, 1.3, x, 0.8, z), mat)
    k.add(new THREE.BoxGeometry(1.5, 0.1, 1.37).rotateX(-0.28).translate(x, 1.68, z - 0.14), mat)
    for (const s of [-0.55, 0.55]) k.add(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 12).rotateZ(Math.PI / 2).translate(x + s, 0.13, z + 0.55), M.tyre)
    const label = signMesh(name, 1.3, 0.42, 145, { bg: '#fbf5e8', fg: '#1b2128', size: 62 })
    label.position.set(x, 0.85, z + 0.67)
    part.group.add(label)
  }
  k.build()
}

function sulfur(W, M) {
  const part = W.part('sulfur', [146], {
    height: 5, spot: [-31, -10.5, 8.5], rise: 6,
    focus: { target: [-30.5, 1.6, -10.4], dist: 24, az: 0.4, el: 0.42 },
  })
  const k = new Kit(part.group, 146)
  const r = rng(146)
  for (const [x, z, levels] of [[-33.4, -9.0, 3], [-27.6, -11.6, 4]]) {
    for (let i = 0; i < levels; i++) {
      k.add(box(5.0 - i * 0.55, 0.82, 3.6 - i * 0.45, x + (r() - 0.5) * 0.25, 0.43 + i * 0.86, z + (r() - 0.5) * 0.2), M.sulfur)
    }
  }
  k.build()
  const label = signMesh('СЕРА', 1.9, 0.62, 146, { bg: '#2a2410', fg: '#ffe45c', size: 78 })
  label.position.set(-33.4, 0.62, -7.18)
  part.group.add(label)
  part.group.add(spill(-30.5, -9.5, 13, 9, '#ffd21c', 0.2))
}

// крупные «экспонаты»: сколько лежит на свалке
function items(W, M) {
  const plinths = W.part('plinths', [153], { height: 1, rise: 6, pick: false })
  const pk = new Kit(plinths.group, 153)
  const spots = [[-50.6, '5 лет'], [-45.4, '100 лет'], [-40.2, '500 лет']]
  for (const [x, label] of spots) {
    pk.add(cyl(1.75, 1.9, 0.5, x, 0.25, 3.4, 40), M.stone)
    const s = signMesh(label, 2.8, 0.7, 153, { bg: '#f6efe0', fg: '#1b2128', size: 88 })
    s.position.set(x, 0.4, 5.36)
    plinths.group.add(s)
  }
  pk.build()

  const make = (key, id, x, build) => {
    const part = W.part(key, [id], {
      height: 5, spot: [x, 3.4, 3.2], rise: 6,
      focus: { target: [x, 2.1, 3.4], dist: 14.5, az: 0.25, el: 0.26 },
    })
    const g = new THREE.Group()
    g.position.set(x, 0.5, 3.4)
    const k = new Kit(g, id)
    build(k)
    k.build()
    part.group.add(g)
    const dust = steam(part.group, v(x, 0.7, 3.4), { count: 16, rise: 2.8, size: 1.25, opacity: 0.85, color: '#d9c4a6', wind: [0.6, 0.2], rate: 0.45 })
    let gone = 0
    part.decay = (k2) => {
      gone = k2
      g.visible = k2 < 0.995
      g.scale.set(1 + k2 * 0.15, Math.max(0.001, 1 - k2), 1 + k2 * 0.15)
      g.rotation.z = Math.sin(k2 * 9) * 0.1 * k2
    }
    part.tick = (t) => dust(t, Math.sin(Math.PI * Math.min(1, gone)) * (part.alive ?? 0))
  }
  const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg)
  make('cup', 150, -50.6, (k) => {
    k.add(lathe([[0.001, 0.12], [0.8, 0.12], [0.82, 0], [0.86, 0], [1.24, 3.05], [1.34, 3.1], [1.34, 3.22], [1.2, 3.22], [1.16, 3.05], [0.82, 0.22], [0.001, 0.22]]), M.paper)
    k.add(new THREE.CylinderGeometry(1.145, 0.99, 1.15, 48, 1, true).translate(0, 1.6, 0), M.paperBand)
  })
  make('can', 151, -45.4, (k) => {
    k.add(cyl(1.1, 1.1, 3.0, 0, 1.5, 0, 48), M.tin)
    k.add(new THREE.CylinderGeometry(1.125, 1.125, 1.9, 48, 1, true).translate(0, 1.5, 0), M.tinLabel)
    for (const y of [0.07, 0.3, 2.7, 2.96]) k.add(ring(1.11, 0.06, 0, y, 0, 48), M.tin)
    k.add(ring(0.3, 0.07, 0.35, 3.05, 0, 24), M.steelDark)
  })
  make('bottle', 152, -40.2, (k) => {
    k.add(lathe([[0.001, 0.14], [0.55, 0], [0.86, 0.14], [0.9, 0.45], [0.86, 0.9], [0.74, 1.15], [0.86, 1.4], [0.9, 2.35], [0.78, 2.8], [0.36, 3.35], [0.33, 3.72], [0.001, 3.72]]), M.pet)
    k.add(new THREE.CylinderGeometry(0.915, 0.9, 0.7, 48, 1, true).translate(0, 1.9, 0), M.petCap)
    k.add(cyl(0.4, 0.4, 0.36, 0, 3.86, 0, 32), M.petCap)
  })
}

// мелкие предметы для «ворот»: летят к полигону и разворачиваются туда, куда им можно
function flyers(W, M) {
  const part = W.part('flyers', [147], { height: 6, pick: false })
  const things = {
    plastic: (k) => {
      k.add(cyl(0.42, 0.42, 1.15, 0, 0, 0, 24), M.pet)
      k.add(cyl(0.18, 0.42, 0.35, 0, 0.75, 0, 24), M.pet)
      k.add(cyl(0.2, 0.2, 0.2, 0, 1.0, 0, 16), M.petCap)
    },
    paper: (k) => {
      for (let i = 0; i < 6; i++) k.add(box(1.25, 0.1, 0.9, 0, i * 0.12 - 0.3, 0, i * 0.09), i % 2 ? M.paper : M.chimneyWhite)
    },
    glass: (k) => {
      k.add(cyl(0.45, 0.45, 0.95, 0, 0, 0, 24), M.tinLabel)
      k.add(cyl(0.2, 0.45, 0.4, 0, 0.67, 0, 24), M.tinLabel)
      k.add(cyl(0.2, 0.2, 0.35, 0, 1.0, 0, 16), M.tinLabel)
    },
    food: (k) => {
      const r = rng(5)
      const mats = [M.foodA, M.foodB, M.foodC, M.foodD]
      for (let i = 0; i < 16; i++) k.add(new THREE.IcosahedronGeometry(0.24 + r() * 0.16, 0).translate((r() - 0.5) * 0.9, (r() - 0.5) * 0.7, (r() - 0.5) * 0.9), mats[i % 4])
    },
    battery: (k) => {
      k.add(box(1.3, 0.8, 0.7, 0, 0, 0), M.trashDark)
      for (const s of [-0.38, 0.38]) k.add(cyl(0.12, 0.12, 0.22, s, 0.5, 0, 12), M.brass)
      k.add(box(1.32, 0.2, 0.72, 0, 0.08, 0), M.green)
    },
  }
  const groups = {}
  for (const [key, build] of Object.entries(things)) {
    const g = new THREE.Group()
    const k = new Kit(g, 147)
    build(k)
    k.build()
    g.visible = false
    g.scale.setScalar(1.25)
    part.group.add(g)
    groups[key] = g
  }
  const dest = { plastic: [-29.0, 2.2, 1.5], paper: [-27.3, 2.2, 1.5], glass: [-25.6, 2.2, 1.5], battery: [-23.9, 2.2, 1.5], food: [-17.2, 1.7, 6.2] }
  const A = v(-32.9, 1.6, 14.5), B = v(-32.9, 2.1, 7.6), tmp = new THREE.Vector3()
  const live = []
  part.throw = (key, time) => {
    const i = live.findIndex((f) => f.key === key)
    if (i >= 0) live.splice(i, 1)
    live.push({ key, t0: time })
  }
  part.reset = () => {
    live.length = 0
    for (const g of Object.values(groups)) g.visible = false
  }
  // возвращает true, пока ворота «отказывают»
  part.fly = (time) => {
    let refusing = false
    for (const g of Object.values(groups)) g.visible = false
    for (let i = live.length - 1; i >= 0; i--) {
      const { key, t0 } = live[i]
      const t = time - t0
      if (t > 4.2) { live.splice(i, 1); continue }
      const g = groups[key]
      g.visible = true
      if (t < 1.0) {
        const u = t
        tmp.lerpVectors(A, B, u)
        tmp.y += Math.sin(u * Math.PI) * 2.4
      } else if (t < 2.0) {
        refusing = true
        tmp.copy(B)
        tmp.x += Math.sin(t * 34) * 0.22 * (2 - t)
        tmp.z += Math.sin(Math.min(1, (t - 1) * 3) * Math.PI) * 1.2
      } else {
        const u = Math.min(1, (t - 2.0) / 1.5)
        const k = u * u * (3 - 2 * u)
        tmp.lerpVectors(B, v(...dest[key]), k)
        tmp.y += Math.sin(k * Math.PI) * 4.2
      }
      g.position.copy(tmp)
      g.rotation.set(t * 1.7, t * 2.3, t * 0.9)
      g.scale.setScalar(1.25 * (t > 3.5 ? Math.max(0.01, 1 - (t - 3.5) / 0.7) : 1))
    }
    return refusing
  }
}

// мусор у дороги — для слайда о штрафах
function litter(W, M) {
  const part = W.part('litter', [148], { height: 1.4, rise: 1.2, pick: false })
  const k = new Kit(part.group, 148)
  const r = rng(148)
  const mats = [M.trashRed, M.trashBlue, M.trashPale, M.trashGreen, M.trashOchre, M.trashDark]
  for (let i = 0; i < 34; i++) {
    const x = -26.6 + (r() - 0.5) * 3.6, z = 12.9 + (r() - 0.5) * 1.8
    const g = i % 3 === 0 ? new THREE.CylinderGeometry(0.13, 0.13, 0.55, 10).rotateZ(1.45) : i % 3 === 1 ? new THREE.IcosahedronGeometry(0.2 + r() * 0.14, 0) : new THREE.BoxGeometry(0.42, 0.1, 0.3)
    k.add(g.rotateY(r() * 6.28).translate(x, 0.16 + r() * 0.12, z), mats[i % 6])
  }
  k.build()
}

export function landfill(W, M) {
  litter(W, M)
  heap(W, M)
  factory(W, M)
  gate(W, M)
  bins(W, M)
  sulfur(W, M)
  items(W, M)
  flyers(W, M)
}
