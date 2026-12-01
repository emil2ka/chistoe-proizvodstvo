// Два взгляда на одну сцену — чертёж и «реальность», луч между ними, ожившие детали и клики.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

const DEPTH = /* glsl */ `
uniform float uNear, uFar;
float linZ(float d) { float z = d * 2.0 - 1.0; return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear)); }`

const OCT = /* glsl */ `
vec3 octDecode(vec2 e) {
  vec3 n = vec3(e.xy, 1.0 - abs(e.x) - abs(e.y));
  if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  return normalize(n);
}`

const pass = (fragmentShader, uniforms) =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false })

// ── геометрический проход: нормаль, номер объекта и место на трубе ──────────────
const gMaterial = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    #include <common>
    attribute float aId;
    attribute float aS;
    varying vec3 vN;
    varying float vId, vS;
    void main() {
      #include <beginnormal_vertex>
      #include <defaultnormal_vertex>
      vN = normalize(transformedNormal);
      #include <begin_vertex>
      #include <project_vertex>
      vId = aId;
      vS = aS;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vN;
    varying float vId, vS;
    void main() {
      vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
      n /= abs(n.x) + abs(n.y) + abs(n.z);
      vec2 e = n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
      gl_FragColor = vec4(e, vId, vS);
    }`,
})

const aoShader = /* glsl */ `
uniform sampler2D tG, tDepth;
uniform mat4 uProj, uProjInv;
uniform vec2 uRes;
uniform float uRadius;
varying vec2 vUv;
${OCT}
vec3 viewPos(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  vec4 p = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  if (texture2D(tDepth, vUv).x >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = viewPos(vUv);
  vec3 N = octDecode(texture2D(tG, vUv).xy);
  float rpx = clamp(uRadius * uProj[1][1] * 0.5 * uRes.y / -P.z, 4.0, 160.0);
  float rot = ign(gl_FragCoord.xy) * 6.2831853;
  float occ = 0.0;
  const int S = 20;
  for (int i = 0; i < S; i++) {
    float fi = float(i) + 0.5;
    float a = fi * 2.3999632 + rot;
    vec2 off = vec2(cos(a), sin(a)) * sqrt(fi / float(S)) * rpx / uRes;
    vec3 v = viewPos(vUv + off) - P;
    float vv = dot(v, v);
    float fall = max(0.0, 1.0 - vv / (uRadius * uRadius * 1.6));
    occ += max(0.0, dot(v, N) - 0.05) / (vv + 0.12) * fall;
  }
  float ao = clamp(1.0 - occ * uRadius * 1.5 / float(S), 0.0, 1.0);
  gl_FragColor = vec4(vec3(ao), 1.0);
}`

const aoBlurShader = /* glsl */ `
uniform sampler2D tAO, tDepth;
uniform vec2 uTexel;
varying vec2 vUv;
${DEPTH}
void main() {
  float zc = linZ(texture2D(tDepth, vUv).x);
  float sum = 0.0, wsum = 0.0;
  for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
    vec2 uv = vUv + vec2(float(x), float(y)) * uTexel;
    float w = exp(-abs(linZ(texture2D(tDepth, uv).x) - zc) * 1.6);
    sum += texture2D(tAO, uv).r * w;
    wsum += w;
  }
  gl_FragColor = vec4(vec3(sum / wsum), 1.0);
}`

// ── свечение ───────────────────────────────────────────────────────────────────
const brightShader = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThr; varying vec2 vUv;
void main() {
  vec3 c = 0.25 * (texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb
                 + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb);
  float br = max(c.r, max(c.g, c.b));
  float knee = uThr * 0.45;
  float soft = clamp(br - uThr + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-4);
  gl_FragColor = vec4(min(c * max(soft, br - uThr) / max(br, 1e-4), vec3(24.0)), 1.0);
}`

const downShader = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
vec3 s(float x, float y) { return texture2D(tSrc, vUv + uTexel * vec2(x, y)).rgb; }
void main() {
  vec3 c = s(0.0, 0.0) * 0.25;
  c += (s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0)) * 0.125;
  c += (s(-2.0, 0.0) + s(2.0, 0.0) + s(0.0, -2.0) + s(0.0, 2.0)) * 0.0625;
  gl_FragColor = vec4(c, 1.0);
}`

const upShader = /* glsl */ `
uniform sampler2D tSrc, tBase; uniform vec2 uTexel; varying vec2 vUv;
vec3 s(float x, float y) { return texture2D(tSrc, vUv + uTexel * vec2(x, y)).rgb; }
void main() {
  vec3 c = s(0.0, 0.0) * 4.0 + (s(-1.0, 0.0) + s(1.0, 0.0) + s(0.0, -1.0) + s(0.0, 1.0)) * 2.0
         + s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0);
  gl_FragColor = vec4(texture2D(tBase, vUv).rgb + c / 16.0, 1.0);
}`

// ── сведение ───────────────────────────────────────────────────────────────────
const SPOTS = 28
const compositeShader = /* glsl */ `
uniform sampler2D tG, tDepth, tReal, tAO, tBloom, tAlive, tTint, tInk, tFx;
uniform vec2 uRes;
uniform float uLine, uCss;
uniform mat4 uProjInv, uViewInv;
uniform vec3 uCam;
uniform vec4 uScan;
uniform float uDraw, uTime, uExposure, uBeam, uHaze, uIsolate, uHoverAmt, uAxis, uZoom;
uniform vec4 uSel, uHover;
uniform vec4 uSpot[${SPOTS}];
uniform int uSpotN;
uniform vec4 uInk[4];
uniform float uInkTilt[4];
varying vec2 vUv;
${DEPTH}
${OCT}

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float gridLine(float c, float w) {
  float fw = max(fwidth(c), 1e-5);
  float d = abs(fract(c - 0.5) - 0.5);
  return 1.0 - smoothstep(w * fw * 0.5, w * fw * 0.5 + fw, d);
}
vec3 worldPos(vec2 uv, float d) {
  vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  v /= v.w;
  return (uViewInv * v).xyz;
}
bool inRange(float id, vec4 r) { return (id >= r.x - 0.5 && id <= r.y + 0.5) || (id >= r.z - 0.5 && id <= r.w + 0.5); }

float edgeAt(vec2 uv, float wc, vec3 nc, float idc) {
  vec2 dirs[4] = vec2[4](vec2(1.0, 0.0), vec2(0.0, 1.0), vec2(0.7071, 0.7071), vec2(0.7071, -0.7071));
  float depthE = 0.0, normE = 0.0, idE = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 off = dirs[k] * uLine / uRes;
    float wa = 1.0 / linZ(texture2D(tDepth, uv + off).x);
    float wb = 1.0 / linZ(texture2D(tDepth, uv - off).x);
    vec4 ga = texture2D(tG, uv + off), gb = texture2D(tG, uv - off);
    if (idc < 1.5 && ga.b < 1.5 && gb.b < 1.5) continue;
    depthE = max(depthE, smoothstep(0.0022, 0.0052, abs(wa + wb - 2.0 * wc) / wc));
    float nd = max(1.0 - dot(octDecode(ga.xy), nc), 1.0 - dot(octDecode(gb.xy), nc));
    normE = max(normE, smoothstep(0.14, 0.34, nd));
    idE = max(idE, max(step(0.5, idc - ga.b), step(0.5, idc - gb.b)));
  }
  return clamp(max(max(depthE, normE * 0.85), idE), 0.0, 1.0);
}

const mat3 ACES_IN = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
const mat3 ACES_OUT = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
vec3 aces(vec3 c) {
  vec3 v = ACES_IN * (c / 0.6);
  v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
  return clamp(ACES_OUT * v, 0.0, 1.0);
}
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

void main() {
  float d = texture2D(tDepth, vUv).x;
  vec3 P = worldPos(vUv, min(d, 0.99999));
  float z = linZ(d);
  vec4 g = texture2D(tG, vUv);
  vec3 nView = octDecode(g.xy);
  float id = floor(g.b + 0.5);
  if (id < 0.5) P = uCam + normalize(P - uCam) * 90.0;
  float ao = texture2D(tAO, vUv).r;
  vec2 css = gl_FragCoord.xy / uCss;
  bool isSky = id < 0.5;
  bool isGround = id > 0.5 && id < 1.5;
  bool inSel = inRange(id, uSel);
  bool hov = !isSky && !isGround && uHoverAmt > 0.0 && inRange(id, uHover);

  // расстояние до плоскости луча: плюс — «реальность», минус — чертёж
  float sd = dot(P, uScan.xyz) - uScan.w;
  float aa = clamp(fwidth(sd), 0.015, 0.12);
  float plane = uScan.w < -164.0 ? 1.0 : uScan.w > 164.0 ? 0.0 : smoothstep(-aa, aa, sd);
  float m = plane * (1.0 - uIsolate);

  // ожившие детали: растут снизу вверх (трубы — вдоль пути)
  float front = 0.0;
  if (id > 1.5) {
    vec4 al = texelFetch(tAlive, ivec2(int(id), 0), 0);
    if (al.r > 0.001) {
      float k = al.b < 0.5 ? P.y - (al.r * (al.g + 0.8) - 0.4) : (g.a - al.r * 1.02 + 0.01) * 9.0;
      float o = al.r > 0.999 ? 1.0 : 1.0 - smoothstep(-0.05, 0.05, k);
      if (!inSel) o *= 1.0 - uIsolate;
      m = max(m, o);
      if (al.r < 0.999) front = exp(-abs(k) / 0.1) * (inSel ? 1.0 : 1.0 - uIsolate);
    }
  }
  // пятна настоящей земли захватывают и то, что стоит на ней: дорогу, забор, ели, фонари, людей, дома
  if (isGround || (id > 1.5 && id < 3.5) || (id > 89.5 && id < 110.5) || (id > 129.5 && id < 133.5)) {
    for (int i = 0; i < ${SPOTS}; i++) {
      if (i >= uSpotN) break;
      vec4 sp = uSpot[i];
      if (sp.z < 0.05) continue;
      float dd = length(P.xz - sp.xy) + (noise(P.xz * 0.55) - 0.5) * 1.5;
      m = max(m, (1.0 - smoothstep(sp.z - 0.45, sp.z + 0.45, dd)) * (1.0 - uIsolate));
      front = max(front, sp.w * exp(-abs(dd - sp.z) / 0.32) * (1.0 - uIsolate));
    }
  }

  // ── чертёж ──
  float fiber = noise(css * 0.85) * 0.55 + noise(css * 0.21) * 0.45;
  vec3 paper = vec3(0.953, 0.936, 0.898) - (fiber - 0.5) * 0.028;
  vec3 draw = paper;
  float farFade = 1.0 - 0.6 * smoothstep(135.0, 215.0, z / uZoom);
  vec3 ink = vec3(0.115, 0.135, 0.165);

  if (isGround) {
    float fade = 1.0 - smoothstep(40.0, 105.0, length((P.xz - vec2(-8.0, 4.0)) * vec2(0.75, 1.05)));
    float g1 = max(gridLine(P.x, 0.7), gridLine(P.z, 0.7));
    float g5 = max(gridLine(P.x / 5.0, 1.1), gridLine(P.z / 5.0, 1.1));
    vec3 blue = vec3(0.30, 0.47, 0.60);
    draw = mix(draw, blue, g1 * 0.11 * fade);
    draw = mix(draw, blue, g5 * 0.22 * fade);
    // разбивочные оси штрихпунктиром
    float axis = 0.0;
    for (int i = 0; i < 3; i++) {
      float ax = -19.5 + float(i) * 10.5;
      float t = mod(P.z, 3.2);
      float dash = step(t, 2.1) + step(2.5, t) * step(t, 2.8);
      float fw = max(fwidth(P.x), 1e-4);
      axis = max(axis, (1.0 - smoothstep(fw * 0.45, fw * 1.25, abs(P.x - ax))) * dash * step(23.4, P.z) * step(P.z, 28.4));
    }
    draw = mix(draw, vec3(0.62, 0.24, 0.16), axis * 0.8 * uAxis * (1.0 - uIsolate));
    draw -= (1.0 - ao) * vec3(0.20, 0.20, 0.19);
  } else if (!isSky) {
    vec3 nW = normalize((uViewInv * vec4(nView, 0.0)).xyz);
    float ndl = max(dot(nW, normalize(vec3(-0.35, 0.82, 0.45))), 0.0);
    draw = paper + 0.016;
    draw -= (1.0 - ndl) * vec3(0.105, 0.102, 0.088);
    draw -= (1.0 - ao) * vec3(0.24, 0.24, 0.23);
    vec4 tint = texelFetch(tTint, ivec2(int(id), 0), 0);
    draw = mix(draw, draw * tint.rgb, tint.a);
    float hatch = smoothstep(0.36, 0.08, ndl) * smoothstep(0.62, 0.92, abs(fract((css.x + css.y) / 4.4) - 0.5) * 2.0);
    draw = mix(draw, ink, hatch * 0.2 * farFade);
    if (hov) draw = mix(draw, vec3(0.46, 0.93, 0.66), 0.34 * uHoverAmt);
  }

  // чуть «дрожащая» линия, будто проведена рукой
  vec2 wob = (vec2(noise(css * 0.07), noise(css * 0.07 + 31.0)) - 0.5) * uCss * 0.9 / uRes;
  float edge = isSky ? 0.0 : edgeAt(vUv + wob, 1.0 / z, nView, id);
  // тонкие конструкции (теплицы, башня) обводим легче, чтобы не сливались в пятно
  if (id > 49.5 && id < 52.5) edge *= 0.58;
  if (id > 129.5 && id < 130.5) edge *= 0.78;
  float beamOn = uBeam * (1.0 - uIsolate) * (1.0 - smoothstep(120.0, 150.0, abs(uScan.w)));
  float nearBeam = exp(-max(-sd, 0.0) / 2.2) * beamOn;
  vec3 lineCol = mix(ink, vec3(0.02, 0.45, 0.25), max(nearBeam * 0.85, hov ? uHoverAmt : 0.0));
  draw = mix(draw, lineCol, edge * 0.93 * farFade);

  // прорисовка при открытии: перо идёт слева направо
  float pen = mix(-125.0, 100.0, uDraw);
  float drawn = 1.0 - smoothstep(pen - 9.0, pen, P.x - P.z * 0.35 + noise(P.xz * 0.45) * 7.0);
  draw = mix(paper, draw, drawn);

  // ── реальность ──
  vec3 hdr = texture2D(tReal, vUv).rgb;
  hdr *= mix(1.0, ao, 0.85);
  hdr += texture2D(tBloom, vUv).rgb * 0.19;
  vec3 real = toSRGB(aces(hdr * uExposure));
  float lum = dot(real, vec3(0.2126, 0.7152, 0.0722));
  real = mix(vec3(lum), real, 1.1);
  real += (1.0 - real) * vec3(0.0, 0.004, 0.022) * (1.0 - lum);
  // вечерняя дымка у верхнего края (когда смотрим сверху)
  real = mix(real, vec3(0.57, 0.63, 0.86), smoothstep(0.74, 1.04, vUv.y) * 0.45 * uHaze);
  real = mix(real, vec3(1.0, 0.70, 0.52), smoothstep(0.78, 1.05, vUv.y) * smoothstep(0.55, 1.0, vUv.x) * 0.42 * uHaze);
  real = mix(real, real * real * (3.0 - 2.0 * real), 0.22);
  if (hov) real = mix(real, real * 0.72 + vec3(0.16, 0.5, 0.32), 0.42 * uHoverAmt);

  // всё, кроме рассматриваемой детали, растворяется в бумаге
  if (uIsolate > 0.0 && !inSel && !isGround) {
    draw = mix(draw, paper, uIsolate);
    real = mix(real, paper, uIsolate);
  }

  // оттиски печатей ложатся прямо на лист
  if (isGround) {
    for (int i = 0; i < 4; i++) {
      if (uInk[i].w <= 0.001) continue;
      vec2 rel = P.xz - uInk[i].xy;
      float c = cos(uInkTilt[i]), s = sin(uInkTilt[i]);
      vec2 l = mat2(c, -s, s, c) * rel / uInk[i].z;
      if (max(abs(l.x), abs(l.y)) < 1.0) {
        float keep = inRange(180.0 + float(i), uSel) ? 1.0 : 1.0 - uIsolate;
        float a = textureLod(tInk, vec2((l.x * 0.5 + 0.5) * 0.25 + 0.25 * float(i), 0.5 - l.y * 0.5), 0.0).a * uInk[i].w * keep;
        a *= 0.86 + 0.14 * noise(P.xz * 3.0);
        draw = mix(draw, draw * vec3(0.76, 0.14, 0.11), a);
        real = mix(real, real * vec3(0.76, 0.14, 0.11), a);
      }
    }
  }

  vec3 col = mix(draw, real, m);
  vec3 beam = vec3(0.30, 1.0, 0.63);
  col = mix(col, vec3(0.78, 1.0, 0.86), front * 0.85);
  col += beam * front * 0.22;
  if (hov) col = mix(col, vec3(0.20, 1.0, 0.55), edge * uHoverAmt * 0.92);

  // ── луч ──
  if (beamOn > 0.001) {
    col = mix(col, vec3(0.55, 0.93, 0.70), exp(-max(-sd, 0.0) / 1.5) * (1.0 - m) * 0.22 * beamOn);
    col += beam * exp(-max(sd, 0.0) / 0.9) * m * 0.16 * beamOn;
    float solid = isSky ? 0.0 : 1.0;
    float core = 1.0 - smoothstep(0.035, 0.035 + aa * 1.5, abs(sd));
    col = mix(col, vec3(0.80, 1.0, 0.88), core * beamOn * solid);
    col += beam * exp(-abs(sd) / 0.2) * 0.38 * beamOn * solid;
    vec3 rd = P - uCam;
    float dist = length(rd);
    rd /= dist;
    float den = dot(rd, uScan.xyz);
    if (abs(den) > 1e-4) {
      float t = (uScan.w - dot(uCam, uScan.xyz)) / den;
      if (t > 0.0 && t < dist - 0.03) {
        vec3 H = uCam + rd * t;
        vec3 tang = normalize(cross(vec3(0.0, 1.0, 0.0), uScan.xyz));
        float along = abs(dot(H, tang));
        float hf = pow(clamp(1.0 - H.y / 10.6, 0.0, 1.0), 1.4) * step(0.0, H.y);
        float zf = 1.0 - smoothstep(19.0, 29.0, along);
        float scan = 0.8 + 0.2 * smoothstep(0.7, 1.0, sin(H.y * 7.0 - uTime * 2.4));
        float a = hf * zf * scan * beamOn;
        col = mix(col, beam, a * 0.27);
        col += beam * a * 0.1;
        vec2 sp = vec2(dot(H, tang) * 2.6, H.y * 2.6 - uTime * 1.5);
        vec2 cell = floor(sp);
        float pick = hash(cell);
        vec2 dp = fract(sp) - 0.2 - 0.6 * vec2(hash(cell + 3.1), hash(cell + 7.7));
        col += vec3(0.75, 1.0, 0.85) * step(0.93, pick) * smoothstep(0.13, 0.02, length(dp)) * hf * zf * beamOn * 0.95;
      }
    }
  }

  vec4 fx = texture2D(tFx, vUv);
  if (fx.a > 0.002) col = mix(col, toSRGB(aces(fx.rgb / fx.a * uExposure)), fx.a * (1.0 - uIsolate));

  // зерно и виньетка
  vec2 q = vUv - 0.5;
  col *= 1.0 - smoothstep(0.42, 0.86, length(q * vec2(1.0, 0.9))) * 0.1;
  col += (hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * 0.014;
  gl_FragColor = vec4(col, 1.0);
}`

export function createPipeline(renderer, scene, camera) {
  const quad = new FullScreenQuad()
  let targets = null

  const dataRow = () => {
    const t = new THREE.DataTexture(new Float32Array(256 * 4), 256, 1, THREE.RGBAFormat, THREE.FloatType)
    t.needsUpdate = true
    return t
  }
  const alive = dataRow()
  const tint = dataRow()

  const ao = pass(aoShader, {
    tG: { value: null }, tDepth: { value: null }, uProj: { value: new THREE.Matrix4() },
    uProjInv: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uRadius: { value: 1.5 },
  })
  const aoBlur = pass(aoBlurShader, {
    tAO: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2() },
    uNear: { value: camera.near }, uFar: { value: camera.far },
  })
  const bright = pass(brightShader, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThr: { value: 1.25 } })
  const down = pass(downShader, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } })
  const up = pass(upShader, { tSrc: { value: null }, tBase: { value: null }, uTexel: { value: new THREE.Vector2() } })
  const composite = pass(compositeShader, {
    tG: { value: null }, tDepth: { value: null }, tReal: { value: null }, tAO: { value: null }, tBloom: { value: null },
    tAlive: { value: alive }, tTint: { value: tint }, tInk: { value: null }, tFx: { value: null },
    uRes: { value: new THREE.Vector2() }, uLine: { value: 1.2 }, uCss: { value: 1 },
    uNear: { value: camera.near }, uFar: { value: camera.far },
    uProjInv: { value: new THREE.Matrix4() }, uViewInv: { value: new THREE.Matrix4() },
    uCam: { value: new THREE.Vector3() }, uScan: { value: new THREE.Vector4(1, 0, 0, 0) },
    uDraw: { value: 1 }, uTime: { value: 0 }, uExposure: { value: 0.88 }, uBeam: { value: 1 },
    uHaze: { value: 1 }, uIsolate: { value: 0 }, uHoverAmt: { value: 0 }, uAxis: { value: 1 }, uZoom: { value: 1 },
    uSel: { value: new THREE.Vector4(-9, -9, -9, -9) }, uHover: { value: new THREE.Vector4(-9, -9, -9, -9) },
    uSpot: { value: Array.from({ length: SPOTS }, () => new THREE.Vector4()) }, uSpotN: { value: 0 },
    uInk: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uInkTilt: { value: [0, 0, 0, 0] },
  })

  const rt = (w, h, opts = {}) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, ...opts })

  function setSize(w, h, cssScale) {
    if (targets) for (const t of targets.all) t.dispose()
    const g = rt(w, h, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true })
    g.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType)
    const real = rt(w, h, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true })
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1)
    const aoA = rt(hw, hh), aoB = rt(hw, hh)
    const mips = [], ups = []
    for (let i = 0; i < 6; i++) {
      const mw = Math.max(1, w >> (i + 1)), mh = Math.max(1, h >> (i + 1))
      mips.push(rt(mw, mh, { type: THREE.HalfFloatType }))
      if (i < 5) ups.push(rt(mw, mh, { type: THREE.HalfFloatType }))
    }
    const fx = rt(hw, hh, { type: THREE.HalfFloatType })
    targets = { g, real, aoA, aoB, fx, mips, ups, all: [g, real, aoA, aoB, fx, ...mips, ...ups], w, h }
    composite.uniforms.uCss.value = cssScale
    composite.uniforms.uLine.value = Math.max(0.9, cssScale * 0.66)
  }

  function draw(material, target) {
    quad.material = material
    renderer.setRenderTarget(target)
    quad.render(renderer)
  }

  const hidden = []
  const collectHidden = () => {
    hidden.length = 0
    scene.traverse((o) => { if (o.userData.drawHidden) hidden.push(o) })
  }

  const clear = new THREE.Color()
  const saved = []

  function render(state) {
    const { g, real, aoA, aoB, fx, mips, ups, w, h } = targets
    camera.updateMatrixWorld()
    alive.needsUpdate = true

    // 1. «реальность»
    renderer.shadowMap.needsUpdate = true
    renderer.setRenderTarget(real)
    renderer.render(scene, camera)

    // 2. нормали, глубина и номера объектов
    const bg = scene.background, alpha = renderer.getClearAlpha()
    renderer.getClearColor(clear)
    saved.length = 0
    for (const o of hidden) { saved.push(o.visible); o.visible = false }
    scene.background = null
    scene.overrideMaterial = gMaterial
    renderer.setClearColor(0x000000, 0)
    renderer.setRenderTarget(g)
    renderer.render(scene, camera)
    scene.overrideMaterial = null
    scene.background = bg
    renderer.setClearColor(clear, alpha)
    for (let i = 0; i < hidden.length; i++) hidden[i].visible = saved[i]

    // 3. затенение в углах
    const au = ao.uniforms
    au.tG.value = g.texture
    au.tDepth.value = g.depthTexture
    au.uProj.value.copy(camera.projectionMatrix)
    au.uProjInv.value.copy(camera.projectionMatrixInverse)
    au.uRes.value.set(w, h)
    draw(ao, aoA)
    aoBlur.uniforms.tAO.value = aoA.texture
    aoBlur.uniforms.tDepth.value = g.depthTexture
    aoBlur.uniforms.uTexel.value.set(1 / aoA.width, 1 / aoA.height)
    draw(aoBlur, aoB)

    // 4. свечение огней
    bright.uniforms.tSrc.value = real.texture
    bright.uniforms.uTexel.value.set(0.5 / w, 0.5 / h)
    draw(bright, mips[0])
    for (let i = 1; i < mips.length; i++) {
      down.uniforms.tSrc.value = mips[i - 1].texture
      down.uniforms.uTexel.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height)
      draw(down, mips[i])
    }
    let low = mips[mips.length - 1]
    for (let i = ups.length - 1; i >= 0; i--) {
      up.uniforms.tSrc.value = low.texture
      up.uniforms.tBase.value = mips[i].texture
      up.uniforms.uTexel.value.set(1 / low.width, 1 / low.height)
      draw(up, ups[i])
      low = ups[i]
    }

    // 5. слой дыма на прозрачном фоне
    renderer.setClearColor(0x000000, 0)
    renderer.setRenderTarget(fx)
    renderer.clear()
    if (state.fx) renderer.render(state.fx, camera)
    renderer.setClearColor(clear, alpha)

    // 6. сведение с лучом
    const u = composite.uniforms
    u.tFx.value = fx.texture
    u.tG.value = g.texture
    u.tDepth.value = g.depthTexture
    u.tReal.value = real.texture
    u.tAO.value = aoB.texture
    u.tBloom.value = ups[0].texture
    u.uRes.value.set(w, h)
    u.uProjInv.value.copy(camera.projectionMatrixInverse)
    u.uViewInv.value.copy(camera.matrixWorld)
    u.uCam.value.copy(camera.position)
    u.uScan.value.set(state.normal.x, state.normal.y, state.normal.z, state.offset)
    u.uDraw.value = state.draw
    u.uTime.value = state.time
    u.uBeam.value = state.beam
    u.uHaze.value = state.haze
    u.uIsolate.value = state.isolate
    u.uAxis.value = state.axis ?? 0
    u.uZoom.value = state.zoom ?? 1
    draw(composite, null)
  }

  const px = new Uint16Array(4)
  return {
    setSize,
    render,
    collectHidden,
    setAlive(id, k, height, mode) {
      const a = alive.image.data
      a[id * 4] = k
      a[id * 4 + 1] = height
      a[id * 4 + 2] = mode
    },
    setTint(id, color, amount) {
      const c = color.clone().convertLinearToSRGB()
      tint.image.data.set([c.r, c.g, c.b, amount], id * 4)
      tint.needsUpdate = true
    },
    setSpots(list) {
      const u = composite.uniforms
      const n = Math.min(SPOTS, list.length)
      for (let i = 0; i < n; i++) u.uSpot.value[i].fromArray(list[i])
      u.uSpotN.value = n
    },
    setInkTexture(texture) { composite.uniforms.tInk.value = texture },
    setInk(i, x, z, r, amount, tilt) {
      composite.uniforms.uInk.value[i].set(x, z, r, amount)
      composite.uniforms.uInkTilt.value[i] = tilt
    },
    setSelection(ids) { composite.uniforms.uSel.value.fromArray(ranges(ids)) },
    setHover(ids, amount) {
      composite.uniforms.uHover.value.fromArray(ranges(ids))
      composite.uniforms.uHoverAmt.value = amount
    },
    /** Номер объекта под точкой экрана (в долях: 0…1 от левого верхнего угла). */
    pick(fx, fy) {
      if (!targets) return 0
      const { g, w, h } = targets
      const x = Math.min(w - 1, Math.max(0, Math.round(fx * w)))
      const y = Math.min(h - 1, Math.max(0, Math.round((1 - fy) * h)))
      renderer.readRenderTargetPixels(g, x, y, 1, 1, px)
      return Math.round(THREE.DataUtils.fromHalfFloat(px[2]))
    },
  }
}

// номера детали → два диапазона для шейдера
function ranges(ids) {
  if (!ids || !ids.length) return [-9, -9, -9, -9]
  const s = [...ids].sort((a, b) => a - b)
  const out = [[s[0], s[0]]]
  for (const id of s.slice(1)) {
    const last = out[out.length - 1]
    if (id <= last[1] + 1) last[1] = id
    else out.push([id, id])
  }
  while (out.length < 2) out.push([-9, -9])
  return [out[0][0], out[0][1], out[1][0], out[1][1]]
}
