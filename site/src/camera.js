// Камера: плавные перелёты между кадрами, поворот рукой и лёгкий параллакс.
import * as THREE from 'three'
import { ease } from './director.js'

const norm = (p) => ({ fov: 26, sx: 0, sy: 0, ...p, target: [...p.target] })
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const lerp = THREE.MathUtils.lerp
const clamp = THREE.MathUtils.clamp

export function createRig(camera, start) {
  let cur = norm(start)
  let from = cur, to = cur, t = 1, dur = 1.8, arc = 0
  const user = { az: 0, el: 0, zoom: 1 }
  const goal = { az: 0, el: 0, zoom: 1 }
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 }
  let spin = 0

  function effective() {
    return { ...cur, target: [...cur.target], az: cur.az + user.az, el: cur.el + user.el, dist: cur.dist * user.zoom }
  }

  function settle() {
    cur = effective()
    Object.assign(user, { az: 0, el: 0, zoom: 1 })
    Object.assign(goal, { az: 0, el: 0, zoom: 1 })
  }

  return {
    pointer,
    go(pose, duration = 1.9) {
      settle()
      spin = 0
      from = cur
      to = norm(pose)
      to.az = from.az + wrap(to.az - from.az)
      const travel = Math.hypot(...to.target.map((v, i) => v - from.target[i]))
      arc = travel > 22 ? 0.09 : 0
      t = 0
      dur = duration
    },
    jump(pose) {
      settle()
      cur = from = to = norm(pose)
      t = 1
    },
    orbit(dAz, dEl) {
      spin = 0
      goal.az += dAz
      goal.el = clamp(cur.el + goal.el + dEl, 0.07, 1.4) - cur.el
    },
    zoom(f) {
      goal.zoom = clamp(goal.zoom * f, 0.55, 1.7)
    },
    autoSpin(speed) { spin = speed },
    reset() { Object.assign(goal, { az: 0, el: 0, zoom: 1 }) },
    update(dt, width, height, lift = 0) {
      if (t < 1) {
        t = Math.min(1, t + dt / dur)
        const k = ease(t)
        cur = {
          target: from.target.map((v, i) => lerp(v, to.target[i], k)),
          az: lerp(from.az, to.az, k),
          el: lerp(from.el, to.el, k) + arc * Math.sin(Math.PI * k),
          dist: lerp(from.dist, to.dist, k) * (1 + arc * 1.4 * Math.sin(Math.PI * k)),
          fov: lerp(from.fov, to.fov, k),
          sx: lerp(from.sx, to.sx, k),
          sy: lerp(from.sy, to.sy, k),
        }
        if (t >= 1) cur = { ...to, target: [...to.target] }
      }
      goal.az += spin * dt
      const q = Math.min(1, dt * 9)
      for (const key of ['az', 'el', 'zoom']) user[key] += (goal[key] - user[key]) * q
      pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 3)
      pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 3)

      // на узких экранах отъезжаем и расширяем угол, чтобы всё помещалось
      const aspect = width / height
      const narrow = Math.max(1, 16 / 9 / aspect)
      const far = narrow <= 1.5 ? 1 + (narrow - 1) * 0.85 : 1.425 + (narrow - 1.5) * 0.25
      const wide = narrow <= 1.5 ? 1 : 1 + (narrow - 1.5) * 0.3
      const dist = cur.dist * user.zoom * far
      const az = cur.az + user.az + pointer.sx * 0.03
      const el = clamp(cur.el + user.el + pointer.sy * 0.018, 0.06, 1.42)
      camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist)
      camera.position.x += cur.target[0]
      camera.position.y += cur.target[1]
      camera.position.z += cur.target[2]
      camera.lookAt(...cur.target)
      camera.fov = cur.fov * wide
      camera.aspect = aspect
      // в вертикальном экране панель снизу, а заголовок сверху: сдвигаем кадр по высоте
      const portrait = narrow > 1.9
      const sx = portrait ? 0 : narrow > 1.15 ? cur.sx * 0.9 : cur.sx
      camera.setViewOffset(width, height, -sx * width, -(portrait ? lift : cur.sy) * height, width, height)
      return { elevation: el, far }
    },
  }
}
