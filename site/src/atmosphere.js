// Всё, что есть только на «живой» стороне: небо, свет на снегу, пар, дым и снегопад.
import * as THREE from 'three'
import { rng, canvasTexture } from './kit.js'

export const SUN_DIR = new THREE.Vector3(-0.66, 0.34, 0.5).normalize()

let spillTex
export function spill(x, z, w, d, color, strength = 1, y = 0.09) {
  spillTex ||= canvasTexture(128, 128, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
    gr.addColorStop(0, 'rgba(255,255,255,1)')
    gr.addColorStop(0.35, 'rgba(255,255,255,.55)')
    gr.addColorStop(0.7, 'rgba(255,255,255,.16)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, s, s)
  })
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z),
    new THREE.MeshBasicMaterial({
      map: spillTex, color: new THREE.Color(color).multiplyScalar(strength), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false,
    }),
  )
  m.userData.drawHidden = true
  return m
}

let puffTex
export function steam(parent, origin, { count = 26, rate = 0.085, size = 1, rise = 6, wind = [1.5, -0.5], opacity = 0.34, color = '#f3e3ea' } = {}) {
  puffTex ||= canvasTexture(128, 128, (g, s) => {
    const r = rng(7)
    for (let i = 0; i < 26; i++) {
      const x = s / 2 + (r() - 0.5) * s * 0.42
      const y = s / 2 + (r() - 0.5) * s * 0.42
      const rad = s * (0.12 + r() * 0.16)
      const gr = g.createRadialGradient(x, y, 0, x, y, rad)
      gr.addColorStop(0, 'rgba(255,255,255,.36)')
      gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr
      g.fillRect(0, 0, s, s)
    }
  })
  const r = rng(Math.round(origin.x * 31 + origin.z * 17) + 99)
  const puffs = []
  for (let i = 0; i < count; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: puffTex, color, transparent: true, depthWrite: false, opacity: 0, rotation: r() * 6.28,
    }))
    s.userData.drawHidden = true
    parent.add(s)
    puffs.push({ s, off: (i + r() * 0.6) / count, wob: r() * 6.28 })
  }
  return (t, k = 1) => {
    for (const { s, off, wob } of puffs) {
      const p = (t * rate + off) % 1
      s.position.set(
        origin.x + wind[0] * p * p * 3 + Math.sin(wob + p * 7) * 0.22 * p,
        origin.y + rise * p,
        origin.z + wind[1] * p * p * 3,
      )
      const sc = size * (0.45 + p * 2.3)
      s.scale.set(sc, sc, 1)
      s.material.opacity = opacity * k * Math.min(1, p * 7) * (1 - p) ** 1.2
    }
  }
}

export function snowfall(count = 1500) {
  const r = rng(11)
  const pos = new Float32Array(count * 3)
  const size = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    pos.set([(r() - 0.5) * 130 - 14, r() * 26, (r() - 0.5) * 100 + 4], i * 3)
    size[i] = 0.05 + r() ** 3 * 0.13
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1000 } },
    vertexShader: /* glsl */ `
      attribute float aSize;
      uniform float uTime, uScale;
      void main() {
        vec3 p = position;
        p.y = mod(position.y - uTime * (0.7 + aSize * 5.0), 26.0);
        p.x += sin(uTime * 0.6 + position.z * 2.3) * 0.45;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min(aSize * uScale / -mv.z, 26.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.12, d) * 0.8;
        gl_FragColor = vec4(vec3(1.35, 1.3, 1.4), a);
      }`,
  })
  const points = new THREE.Points(geo, mat)
  points.userData.drawHidden = true
  points.frustumCulled = false
  return points
}

const SKY = /* glsl */ `
  vec3 skyColor(vec3 d, vec3 sun) {
    vec3 top = vec3(0.07, 0.12, 0.36), mid = vec3(0.34, 0.34, 0.68), hor = vec3(1.18, 0.62, 0.46), low = vec3(0.30, 0.36, 0.60);
    vec3 c = d.y > 0.0 ? mix(mix(hor, mid, smoothstep(0.0, 0.2, d.y)), top, smoothstep(0.14, 0.6, d.y))
                       : mix(hor, low, smoothstep(0.0, 0.18, -d.y));
    float s = max(dot(d, sun), 0.0);
    return c + vec3(1.5, 0.62, 0.25) * pow(s, 10.0) * 0.5;
  }`

// Небо, которое видно, когда камера опускается к горизонту
export function skyDome() {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(430, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { uSun: { value: SUN_DIR } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec3 uSun; varying vec3 vP;
        ${SKY}
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vP);
          vec3 c = skyColor(d, uSun) * 0.82;
          vec2 g = vec2(atan(d.x, d.z) * 190.0, d.y * 190.0);
          float star = step(0.9965, h(floor(g))) * smoothstep(0.5, 0.1, length(fract(g) - 0.5)) * smoothstep(0.16, 0.4, d.y);
          gl_FragColor = vec4(c + star * 1.2, 1.0);
        }`,
    }),
  )
  m.userData.drawHidden = true
  m.renderOrder = -10
  m.frustumCulled = false
  return m
}

export function skyEnvironment(renderer) {
  const scene = new THREE.Scene()
  scene.add(new THREE.Mesh(
    new THREE.SphereGeometry(50, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uSun: { value: SUN_DIR } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec3 uSun; varying vec3 vP;
        ${SKY}
        void main() {
          vec3 d = normalize(vP);
          vec3 c = skyColor(d, uSun) + vec3(9.0, 4.6, 2.0) * pow(max(dot(d, uSun), 0.0), 400.0);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  ))
  const pm = new THREE.PMREMGenerator(renderer)
  const tex = pm.fromScene(scene, 0.015).texture
  pm.dispose()
  return tex
}
