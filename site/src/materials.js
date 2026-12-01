// Материалы «живой» стороны: зимняя Астана на закате.
import * as THREE from 'three'

const SNOW = { value: new THREE.Color('#f8faff') }
export const CLOCK = { value: 0 }
export const DUMP_DIRT = { value: 0 } // грязный снег под полигоном виден только вместе с полигоном

const NOISE = /* glsl */ `
float sHash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float sNoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sHash(i), sHash(i + vec2(1,0)), f.x), mix(sHash(i + vec2(0,1)), sHash(i + vec2(1,1)), f.x), f.y);
}`

const std = (color, roughness = 0.82, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })

const glow = (color, intensity) =>
  new THREE.MeshStandardMaterial({ color: '#1a120a', emissive: color, emissiveIntensity: intensity, roughness: 0.6 })

function snowPatch(sh, lo, hi, amount, breakup) {
  sh.uniforms.uSnowColor = SNOW
  sh.uniforms.uSnow = { value: new THREE.Vector4(lo, hi, amount, breakup) }
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSnowPos;')
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 snowP = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        snowP = instanceMatrix * snowP;
      #endif
      vSnowPos = (modelMatrix * snowP).xyz;`,
    )
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform vec3 uSnowColor;\nuniform vec4 uSnow;\nvarying vec3 vSnowPos;\n${NOISE}`)
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      {
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float br = sNoise(vSnowPos.xz * 2.1) * 0.6 + sNoise(vSnowPos.xz * 6.3) * 0.4;
        float s = smoothstep(uSnow.x, uSnow.y, wn.y + (br - 0.5) * uSnow.w) * uSnow.z;
        #ifdef DOUBLE_SIDED
          s *= float(gl_FrontFacing);
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb, uSnowColor, s);
        roughnessFactor = mix(roughnessFactor, 0.9, s);
        metalnessFactor = mix(metalnessFactor, 0.0, s);
      }`,
    )
}

// Снег ложится на всё, что смотрит вверх
function snowy(mat, lo = 0.62, hi = 0.93, amount = 1, breakup = 0.28) {
  mat.onBeforeCompile = (sh) => snowPatch(sh, lo, hi, amount, breakup)
  mat.customProgramCacheKey = () => 'snow'
  return mat
}

// Труба с бегущим по ней свечением: видно, что внутри что-то течёт
function flow(mat, color, snow) {
  const on = { value: 1 }
  mat.userData.flow = on
  mat.onBeforeCompile = (sh) => {
    if (snow) snowPatch(sh, 0.84, 1.0, 1, 0.28)
    sh.uniforms.uFlow = on
    sh.uniforms.uClock = CLOCK
    sh.uniforms.uFlowColor = { value: new THREE.Color(color) }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aD;\nvarying float vFlowD;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlowD = aD;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFlow, uClock;\nuniform vec3 uFlowColor;\nvarying float vFlowD;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float pulse = smoothstep(0.62, 1.0, sin((vFlowD - uClock * 2.6) * 2.5));
        totalEmissiveRadiance += uFlowColor * pulse * uFlow * 1.35;`,
      )
  }
  mat.customProgramCacheKey = () => (snow ? 'flow-snow' : 'flow')
  return mat
}

function snowField() {
  const mat = std('#e2ecfb', 0.94)
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDump = DUMP_DIRT
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uDump;\nvarying vec3 vGround;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 p = vGround.xz;
          float big = sNoise(p * 0.07) * 0.65 + sNoise(p * 0.23) * 0.35;
          diffuseColor.rgb *= 0.9 + big * 0.17;
          // грязный снег вокруг полигона
          float dump = 1.0 - smoothstep(9.0, 19.0, length((p - vec2(-49.0, -7.0)) * vec2(0.85, 1.1)) + sNoise(p * 0.5) * 4.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.17, 0.12), uDump * dump * (0.55 + 0.4 * sNoise(p * 1.7)));
          float drift = sNoise(vec2(p.x * 0.05 + p.y * 0.02, p.y * 0.55));
          diffuseColor.rgb *= 0.965 + drift * 0.07;
        }`,
      )
  }
  mat.customProgramCacheKey = () => 'ground'
  return mat
}

export function makeMaterials() {
  const DS = THREE.DoubleSide
  return {
    ground: snowField(),
    concrete: snowy(std('#cbbba9', 0.88)),
    shell: snowy(std('#cbbba9', 0.88, 0, { side: DS })),
    inside: std('#7d746b', 0.92, 0, { side: DS }),
    concreteDark: snowy(std('#8f857c', 0.9)),
    membrane: snowy(std('#217257', 0.4, 0, { side: DS }), 0.925, 0.975, 0.96, 0.07),
    seam: std('#3f8d6f', 0.5),
    white: snowy(std('#ece8df', 0.42, 0, { side: DS }), 0.82, 0.99),
    steel: snowy(std('#a7b0b9', 0.36, 0.65), 0.75, 0.97),
    steelDark: std('#4b525c', 0.45, 0.55),
    chrome: std('#cfd6dd', 0.22, 0.9),
    frame: std('#d7dde2', 0.4, 0.35),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#cfe6f5', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.17,
      emissive: '#ff9f4a', emissiveIntensity: 0.05, side: DS, depthWrite: false,
      clearcoat: 1, clearcoatRoughness: 0.05,
    }),
    soil: std('#3a271d', 0.95),
    leafA: std('#4fa23c', 0.7, 0, { emissive: '#173d0b', emissiveIntensity: 0.55 }),
    leafB: std('#7cc04a', 0.7, 0, { emissive: '#2a4a0d', emissiveIntensity: 0.55 }),
    tomato: std('#e0482c', 0.5, 0, { emissive: '#5a1206', emissiveIntensity: 0.7 }),
    growLamp: glow('#ffac52', 5.2),
    window: glow('#ffb04a', 3.1),
    windowSoft: glow('#ffb860', 1.35),
    lamp: glow('#ffd291', 9),
    headlight: glow('#fff0cf', 8),
    tail: glow('#ff3a22', 4),
    beacon: glow('#ff9a1f', 5),
    alarm: glow('#ff2a17', 9),
    green: glow('#36ff8e', 4),
    brick: snowy(std('#c4603f', 0.82, 0, { side: DS })),
    trim: snowy(std('#efe3d0', 0.75)),
    roof: snowy(std('#3a424f', 0.6, 0.2, { side: DS }), 0.58, 0.9),
    gate: std('#2f3947', 0.55, 0.35),
    gateLine: std('#586578', 0.5, 0.35),
    solar: std('#16264c', 0.22, 0.65),
    blue: snowy(std('#2f6aa8', 0.5, 0.15, { side: DS }), 0.75, 0.97),
    blueDark: std('#244f7c', 0.5, 0.2),
    orange: snowy(std('#f07a24', 0.45, 0.1), 0.8, 0.98),
    truckBody: snowy(std('#2e9a72', 0.5, 0.1, { side: DS }), 0.75, 0.96),
    vegBody: snowy(std('#ede8dc', 0.5, 0.1), 0.75, 0.96),
    glassDark: std('#1b2634', 0.12, 0.4),
    tyre: std('#17191d', 0.9),
    rim: std('#aab0b8', 0.4, 0.6),
    pipeGas: flow(std('#f2bb22', 0.42, 0.2), '#fff2a8', true),
    pipeSlurry: flow(std('#9a5a36', 0.5, 0.15), '#ffb27a', true),
    pipeHeat: flow(std('#e0432f', 0.42, 0.2, { emissive: '#4d0d06', emissiveIntensity: 0.6 }), '#ffd08a', false),
    pipeSoil: flow(std('#6f9136', 0.5, 0.15), '#d5ff8c', true),
    flange: std('#6c737d', 0.4, 0.6),
    liquid: std('#241a10', 0.12, 0.25),
    slurry: std('#8a6a30', 0.25, 0.1, { transparent: true, opacity: 0.46, depthWrite: false, emissive: '#4a2e0a', emissiveIntensity: 0.7, side: DS }),
    slurryTop: std('#6a4c20', 0.22, 0.2, { transparent: true, opacity: 0.85, side: DS }),
    bubble: std('#e9ffd0', 0.15, 0, { emissive: '#9be86a', emissiveIntensity: 1.5 }),
    heatCoil: std('#e0432f', 0.4, 0.2, { emissive: '#ff4a1c', emissiveIntensity: 1.6 }),
    biogas: std('#d8f26a', 0.3, 0, { transparent: true, opacity: 0.42, emissive: '#7d9a14', emissiveIntensity: 0.9, side: DS, depthWrite: false }),
    engine: std('#3d7f66', 0.38, 0.5),
    copper: std('#c8794a', 0.3, 0.8),
    foodA: std('#d9612f', 0.75), foodB: std('#7fa83a', 0.75), foodC: std('#e8c75a', 0.75), foodD: std('#8a4a2c', 0.8),
    asphalt: std('#4c5262', 0.72, 0.05),
    mark: std('#e9e2cd', 0.7),
    bank: std('#eef2fb', 0.95),
    fence: snowy(std('#6a625a', 0.75, 0.2)),
    trunk: std('#4a3124', 0.9),
    spruce: snowy(std('#2d6650', 0.85), 0.3, 0.74, 0.86, 0.55),
    pole: std('#454b55', 0.5, 0.55),
    skin: std('#d49a72', 0.8),
    coatRed: std('#d8452f', 0.7),
    coatYellow: std('#f2b705', 0.7),
    coatBlue: snowy(std('#2767c9', 0.6, 0.1), 0.8, 0.98),
    pants: std('#252a33', 0.85),
    towerWhite: std('#e7e4ee', 0.5, 0.2, { emissive: '#3b3150', emissiveIntensity: 0.35 }),
    gold: std('#e5a93c', 0.24, 1, { emissive: '#8a4f08', emissiveIntensity: 0.75 }),
    farCity: snowy(std('#6f7395', 0.75, 0.15)),
    farWindow: glow('#ffc070', 2.2),
    // полигон и старый завод
    dump: snowy(std('#5d4a3a', 0.95), 0.8, 1.0, 0.55, 0.7),
    trashRed: std('#b4483a', 0.7), trashBlue: std('#3c66a8', 0.55), trashPale: std('#cfc8b8', 0.7),
    trashGreen: std('#47845a', 0.6), trashOchre: std('#c1923a', 0.75), trashDark: std('#3a3533', 0.8),
    dozer: snowy(std('#eab21f', 0.5, 0.2), 0.8, 0.98),
    oldBrick: snowy(std('#7c4a40', 0.9)),
    chimneyRed: std('#b8402f', 0.7), chimneyWhite: std('#d9d2c6', 0.7),
    sulfur: std('#f2cf16', 0.65, 0, { emissive: '#5a4800', emissiveIntensity: 0.45 }),
    binYellow: snowy(std('#edb21c', 0.55), 0.82, 0.98), binBlue: snowy(std('#2c6fc0', 0.55), 0.82, 0.98),
    binGreen: snowy(std('#2f9357', 0.55), 0.82, 0.98), binRed: snowy(std('#c2412f', 0.55), 0.82, 0.98),
    // выставочные «экспонаты»
    paper: std('#f1ead9', 0.75, 0, { emissive: '#33291a', emissiveIntensity: 0.4, side: DS }),
    paperBand: std('#c2543c', 0.65, 0, { emissive: '#3a1008', emissiveIntensity: 0.4 }),
    tin: std('#c9ced4', 0.28, 0.9),
    tinLabel: std('#2d7a60', 0.45, 0.2, { emissive: '#0c2a20', emissiveIntensity: 0.5 }),
    pet: new THREE.MeshPhysicalMaterial({ color: '#7fd4f0', roughness: 0.08, transparent: true, opacity: 0.62, emissive: '#1d6a86', emissiveIntensity: 0.55, clearcoat: 1, side: DS, depthWrite: false }),
    petCap: std('#1f66d0', 0.4, 0.1),
    // принципы, датчики, печати
    stone: snowy(std('#e6dccb', 0.8), 0.75, 0.98),
    ringOuter: std('#e0875a', 0.7, 0, { emissive: '#7a3012', emissiveIntensity: 0.5 }),
    ringMiddle: std('#e9bd54', 0.7, 0, { emissive: '#6a4a06', emissiveIntensity: 0.5 }),
    ringInner: std('#6794cc', 0.7, 0, { emissive: '#123a6a', emissiveIntensity: 0.55 }),
    sensorBody: snowy(std('#eef1f2', 0.4, 0.2), 0.82, 0.99),
    sensorAccent: std('#1fb46a', 0.4, 0.2, { emissive: '#0a5a32', emissiveIntensity: 0.9 }),
    wood: std('#9b6136', 0.55, 0.05),
    woodDark: std('#6e3f22', 0.6, 0.05),
    brass: std('#c79a45', 0.3, 0.85),
    rubber: std('#9c2c1f', 0.75),
  }
}
