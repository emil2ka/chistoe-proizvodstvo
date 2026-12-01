// Вся сцена: один лист, на котором живут и наш комплекс, и всё остальное.
import * as THREE from 'three'
import { Registry, v } from '../kit.js'
import { snowfall, skyDome, steam } from '../atmosphere.js'
import { ground, roads, fence, trees, lamps, turbine, baiterek, city } from './around.js'
import { plant } from './plant.js'
import { landfill } from './landfill.js'
import { extras } from './extras.js'

function addSteam(part, emitters) {
  const own = part.tick
  part.tick = (t) => {
    own?.(t)
    for (const e of emitters) e(t, (part.alive ?? 0) * (part.isolated ? 0.35 : 1))
  }
}

export function buildWorld(scene, M) {
  const W = new Registry(scene)
  W.fx = new THREE.Scene()
  ground(scene, M)
  roads(W, M)
  fence(W, M)
  trees(W, M)
  lamps(W, M)
  turbine(W, M)
  baiterek(W, M)
  city(W, M)
  plant(W, M)
  landfill(W, M)
  const { ink } = extras(W, M)

  const chp = W.get('chp'), tank = W.get('tank'), gh = W.get('greenhouse')
  addSteam(chp, [steam(chp.group, v(7.0, 6.5, -0.35), { count: 34, rise: 6.8, size: 1.35, opacity: 0.72 })])
  addSteam(tank, [steam(tank.group, v(-1.0, 1.5, 9.8), { count: 16, rise: 2.6, size: 1.05, opacity: 0.3, rate: 0.07 })])
  addSteam(gh, [steam(gh.group, v(18.0, 3.9, 8.7), { count: 10, rise: 2.2, size: 0.7, opacity: 0.18, rate: 0.08 })])

  const flakes = snowfall()
  const sky = skyDome()
  scene.add(flakes, sky)

  return { registry: W, ink, flakes, sky, fx: W.fx }
}
