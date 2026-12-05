import * as THREE from 'three';
import type { ChimneyAnchor, SnowIntensity, VillageMood } from '../../types/village';
import type { VillageMaterials } from '../materials';

export interface AtmosphereResult {
  group: THREE.Group;
  setMood: (mood: VillageMood) => void;
  setSnowIntensity: (intensity: SnowIntensity) => void;
  registerChimneys: (chimneys: ChimneyAnchor[]) => void;
  spawnSparkleBurst: (worldPoint: THREE.Vector3, colorHex?: number, count?: number) => void;
  getLampFactor: () => number;
  update: (dt: number, elapsed: number) => void;
}

interface MoodPreset {
  skyZenith: THREE.Color;
  skyMid: THREE.Color;
  skyHorizon: THREE.Color;
  skyNadir: THREE.Color;
  ridgeFar: THREE.Color;
  ridgeNear: THREE.Color;
  mistColor: THREE.Color;
  mistStrength: number;
  sunGlowColor: THREE.Color;
  sunGlowStrength: number;
  keyColor: THREE.Color;
  keyIntensity: number;
  keyPosition: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  rimPosition: THREE.Vector3;
  fogColor: THREE.Color;
  fogDensity: number;
  windowGlow: number;
  lanternGlow: number;
  starOpacity: number;
  lampFactor: number;
  snowTint: THREE.Color;
}

const MOOD_PRESETS: Record<VillageMood, MoodPreset> = {
  dusk: {
    skyZenith: new THREE.Color('#121b33'),
    skyMid: new THREE.Color('#352e4f'),
    skyHorizon: new THREE.Color('#7a4654'),
    skyNadir: new THREE.Color('#171b33'),
    ridgeFar: new THREE.Color('#3b2d4c'),
    ridgeNear: new THREE.Color('#1f1b36'),
    mistColor: new THREE.Color('#a46874'),
    mistStrength: 0.54,
    sunGlowColor: new THREE.Color('#ffa26a'),
    sunGlowStrength: 0.56,
    keyColor: new THREE.Color('#ffbc7d'),
    keyIntensity: 1.55,
    keyPosition: new THREE.Vector3(20, 16, 14),
    hemiSky: new THREE.Color('#9ea7de'),
    hemiGround: new THREE.Color('#3b2836'),
    hemiIntensity: 0.82,
    rimColor: new THREE.Color('#80a8ea'),
    rimIntensity: 0.5,
    rimPosition: new THREE.Vector3(-18, 10, -16),
    fogColor: new THREE.Color('#2c253d'),
    fogDensity: 0.0056,
    windowGlow: 1.42,
    lanternGlow: 2.15,
    starOpacity: 0.72,
    lampFactor: 0.86,
    snowTint: new THREE.Color('#fff5ee')
  },
  night: {
    skyZenith: new THREE.Color('#060b1c'),
    skyMid: new THREE.Color('#0c1733'),
    skyHorizon: new THREE.Color('#132242'),
    skyNadir: new THREE.Color('#050814'),
    ridgeFar: new THREE.Color('#132140'),
    ridgeNear: new THREE.Color('#0a1226'),
    mistColor: new THREE.Color('#243b6b'),
    mistStrength: 0.4,
    sunGlowColor: new THREE.Color('#7faeff'),
    sunGlowStrength: 0.32,
    keyColor: new THREE.Color('#90b4ff'),
    keyIntensity: 0.88,
    keyPosition: new THREE.Vector3(-16, 22, 16),
    hemiSky: new THREE.Color('#5270b8'),
    hemiGround: new THREE.Color('#1b1628'),
    hemiIntensity: 0.58,
    rimColor: new THREE.Color('#ffc27c'),
    rimIntensity: 0.38,
    rimPosition: new THREE.Vector3(16, 9, -14),
    fogColor: new THREE.Color('#0c162e'),
    fogDensity: 0.0068,
    windowGlow: 1.95,
    lanternGlow: 2.65,
    starOpacity: 1.0,
    lampFactor: 1.0,
    snowTint: new THREE.Color('#d8e6ff')
  },
  morning: {
    skyZenith: new THREE.Color('#5b94d4'),
    skyMid: new THREE.Color('#9bc5ec'),
    skyHorizon: new THREE.Color('#e3f1fc'),
    skyNadir: new THREE.Color('#8bb4dc'),
    ridgeFar: new THREE.Color('#a7c2df'),
    ridgeNear: new THREE.Color('#86a7cc'),
    mistColor: new THREE.Color('#eaf5fe'),
    mistStrength: 0.56,
    sunGlowColor: new THREE.Color('#fff6db'),
    sunGlowStrength: 0.46,
    keyColor: new THREE.Color('#fff2d9'),
    keyIntensity: 2.05,
    keyPosition: new THREE.Vector3(22, 26, 16),
    hemiSky: new THREE.Color('#dceeff'),
    hemiGround: new THREE.Color('#7a6c68'),
    hemiIntensity: 0.88,
    rimColor: new THREE.Color('#9ec6f2'),
    rimIntensity: 0.42,
    rimPosition: new THREE.Vector3(-18, 12, -16),
    fogColor: new THREE.Color('#cce2f5'),
    fogDensity: 0.0038,
    windowGlow: 0.42,
    lanternGlow: 0.62,
    starOpacity: 0.0,
    lampFactor: 0.16,
    snowTint: new THREE.Color('#ffffff')
  }
};

interface SnowConfig {
  activeCount: number;
  fallSpeed: number;
  windX: number;
  windZ: number;
  swayAmp: number;
  opacity: number;
}

const SNOW_CONFIGS: Record<SnowIntensity, SnowConfig> = {
  calm: {
    activeCount: 380,
    fallSpeed: 0.95,
    windX: 0.18,
    windZ: 0.08,
    swayAmp: 0.32,
    opacity: 0.72
  },
  flurry: {
    activeCount: 900,
    fallSpeed: 1.75,
    windX: 0.55,
    windZ: 0.25,
    swayAmp: 0.52,
    opacity: 0.86
  },
  blizzard: {
    activeCount: 1500,
    fallSpeed: 3.15,
    windX: 2.35,
    windZ: 1.15,
    swayAmp: 0.78,
    opacity: 0.95
  }
};

function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.32, 'rgba(248, 252, 255, 0.85)');
    grad.addColorStop(0.68, 'rgba(225, 240, 255, 0.26)');
    grad.addColorStop(1.0, 'rgba(210, 232, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle 6-point crystalline core highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * 14, cx - Math.sin(a) * 14);
      ctx.lineTo(cx + Math.cos(a) * 14, cx + Math.sin(a) * 14);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSparkleStarTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.24, 'rgba(255, 248, 224, 0.78)');
    grad.addColorStop(0.55, 'rgba(255, 224, 150, 0.18)');
    grad.addColorStop(1.0, 'rgba(255, 200, 100, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Crisp 4-point sugar-star glint cross
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.moveTo(cx, 3);
    ctx.quadraticCurveTo(cx + 3, cx - 3, size - 3, cx);
    ctx.quadraticCurveTo(cx + 3, cx + 3, cx, size - 3);
    ctx.quadraticCurveTo(cx - 3, cx + 3, 3, cx);
    ctx.quadraticCurveTo(cx - 3, cx - 3, cx, 3);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSmokePuffTexture(): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(255, 250, 244, 0.85)');
    grad.addColorStop(0.42, 'rgba(246, 240, 236, 0.48)');
    grad.addColorStop(0.75, 'rgba(232, 230, 236, 0.14)');
    grad.addColorStop(1.0, 'rgba(220, 222, 232, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Painterly storybook alpine sky dome with 4-stop gradient, warm directional alpenglow scatter,
 * subtle high twilight cloud wisps, and two layered distant silhouette alpine mountain ridges
 * wrapped in soft atmospheric valley mist bands.
 */
function buildSkyDome(initial: MoodPreset): {
  mesh: THREE.Mesh;
  uniforms: {
    uZenith: { value: THREE.Color };
    uMid: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uNadir: { value: THREE.Color };
    uRidgeFar: { value: THREE.Color };
    uRidgeNear: { value: THREE.Color };
    uMistColor: { value: THREE.Color };
    uMistStrength: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uSunGlowColor: { value: THREE.Color };
    uSunGlowStrength: { value: number };
  };
} {
  const uniforms = {
    uZenith: { value: initial.skyZenith.clone() },
    uMid: { value: initial.skyMid.clone() },
    uHorizon: { value: initial.skyHorizon.clone() },
    uNadir: { value: initial.skyNadir.clone() },
    uRidgeFar: { value: initial.ridgeFar.clone() },
    uRidgeNear: { value: initial.ridgeNear.clone() },
    uMistColor: { value: initial.mistColor.clone() },
    uMistStrength: { value: initial.mistStrength },
    uSunDir: { value: initial.keyPosition.clone().normalize() },
    uSunGlowColor: { value: initial.sunGlowColor.clone() },
    uSunGlowStrength: { value: initial.sunGlowStrength }
  };

  const mat = new THREE.ShaderMaterial({
    name: 'alpenglowSkyDome',
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uNadir;
      uniform vec3 uRidgeFar;
      uniform vec3 uRidgeNear;
      uniform vec3 uMistColor;
      uniform float uMistStrength;
      uniform vec3 uSunDir;
      uniform vec3 uSunGlowColor;
      uniform float uSunGlowStrength;
      varying vec3 vWorldDir;

      // Crisp triangular alpine peak harmonic for distant storybook mountain silhouettes
      float peakWave(float x) {
        return 1.0 - abs(sin(x));
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        // Shift effective horizon to dir.y = -0.34 so the painterly twilight gradient,
        // alpenglow horizon, and distant alpine ridges shine in BOTH overview & close-up views!
        float h = dir.y + 0.34;
        float az = atan(dir.z, dir.x);

        vec3 sky;
        if (h >= 0.0) {
          float t1 = smoothstep(0.0, 0.14, h);
          float t2 = smoothstep(0.1, 0.44, h);
          sky = mix(uHorizon, uMid, t1);
          sky = mix(sky, uZenith, t2);
        } else {
          float tn = smoothstep(0.0, -0.38, h);
          sky = mix(uHorizon, uNadir, tn);
        }

        // Soft directional alpine sun/moon alpenglow near horizon
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float horizonBand = exp(-abs(h - 0.05) * 5.2);
        float glow = pow(sunDot, 4.0) * 0.62 + pow(sunDot, 18.0) * 0.42;
        sky += uSunGlowColor * glow * uSunGlowStrength * (0.4 + 0.6 * horizonBand);

        // Delicate painterly high twilight cirrus wisps
        float wispBand = smoothstep(0.06, 0.18, h) * smoothstep(0.46, 0.2, h);
        float wispNoise =
          0.5 +
          0.28 * sin(az * 4.0 + h * 15.0 + 0.6) +
          0.22 * cos(az * 7.0 - h * 20.0 + 1.9);
        float wispMask = smoothstep(0.56, 0.9, wispNoise) * wispBand;
        sky = mix(sky, mix(uHorizon, uSunGlowColor, 0.45), wispMask * 0.16);

        // Distant alpine ridge layer 1 (far snow-veiled peaks)
        float farProfile =
          0.022 +
          0.044 * peakWave(az * 2.5 + 0.4) +
          0.024 * peakWave(az * 5.0 - 1.2) +
          0.013 * sin(az * 9.0 + 0.8);
        float farMask = smoothstep(farProfile + 0.008, farProfile - 0.005, h) * smoothstep(-0.2, -0.02, h);
        float farCrestGlow = smoothstep(farProfile - 0.025, farProfile, h) * (0.35 + 0.65 * pow(sunDot, 2.5));
        vec3 farCol = mix(uRidgeFar, uMistColor, 0.3 + 0.25 * farCrestGlow);
        sky = mix(sky, farCol, farMask * 0.78);

        // Mid-horizon soft alpine valley mist band weaving between far & near ridges
        float valleyMist = exp(-pow((h - 0.022) * 16.0, 2.0)) * (0.68 + 0.32 * sin(az * 3.0 + 1.1));
        sky = mix(sky, uMistColor, valleyMist * uMistStrength * 0.46);

        // Closer alpine silhouette ridge layer 2 (rich deeper indigo-violet foothills)
        float nearProfile =
          0.002 +
          0.028 * peakWave(az * 3.0 + 2.15) +
          0.016 * peakWave(az * 6.0 + 0.5) +
          0.009 * cos(az * 11.0 - 0.7);
        float nearMask = smoothstep(nearProfile + 0.006, nearProfile - 0.005, h) * smoothstep(-0.26, -0.04, h);
        float nearBaseFade = smoothstep(-0.1, 0.03, h);
        vec3 nearCol = mix(uNadir, uRidgeNear, nearBaseFade);
        sky = mix(sky, nearCol, nearMask * 0.86);

        // Soft glowing mist cushion right along the distant valley floor
        float lowMist = exp(-pow((h + 0.01) * 16.0, 2.0));
        sky = mix(sky, uMistColor, lowMist * uMistStrength * 0.32);

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(110, 40, 24), mat);
  mesh.name = 'skyDome';
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/**
 * Twinkling alpine starfield visible during Dusk and Night.
 */
function buildStarfield(): {
  points: THREE.Points;
  uniforms: { uTime: { value: number }; uOpacity: { value: number } };
} {
  const starCount = 520;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  const phases = new Float32Array(starCount);

  const palette = [
    new THREE.Color('#fff7e2'),
    new THREE.Color('#e6f0ff'),
    new THREE.Color('#ffe2b8'),
    new THREE.Color('#ffffff')
  ];

  let s = 9187;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const elev = -0.25 + Math.pow(rand(), 0.78) * 1.2; // Visible across both overview twilight & high zenith
    const phi = Math.acos(THREE.MathUtils.clamp(elev, -0.98, 0.99));
    const rad = 96;

    positions[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = rad * Math.cos(phi);
    positions[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);

    const col = palette[Math.floor(rand() * palette.length)];
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;

    sizes[i] = 1.6 + Math.pow(rand(), 2.2) * 3.4;
    phases[i] = rand() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: MOOD_PRESETS.dusk.starOpacity }
  };

  const mat = new THREE.ShaderMaterial({
    name: 'alpineStars',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms,
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 color;
      uniform float uTime;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vColor = color;
        vTwinkle = 0.62 + 0.38 * sin(uTime * 1.9 + aPhase * 5.0);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (1.0 + 0.25 * vTwinkle) * (240.0 / -mvPos.z);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;
        float alpha = pow(1.0 - d, 2.2) * vTwinkle * uOpacity;
        gl_FragColor = vec4(vColor, alpha);
      }
    `
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'starfield';
  points.frustumCulled = false;
  return { points, uniforms };
}

interface ChimneySmokePuff {
  sprite: THREE.Sprite;
  velocity: THREE.Vector3;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  active: boolean;
}

interface SparkleParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  baseSize: number;
  color: THREE.Color;
}

/**
 * Builds the 3-mood lighting rig, sky dome, twinkling stars, snowfall system,
 * curling chimney smoke system, and reusable sugar-sparkle burst pool.
 */
export function buildAtmosphere(scene: THREE.Scene, mats: VillageMaterials): AtmosphereResult {
  const group = new THREE.Group();
  group.name = 'villageAtmosphere';

  let targetMood: VillageMood = 'dusk';
  let snowIntensity: SnowIntensity = 'flurry';

  const initial = MOOD_PRESETS.dusk;

  // --- 1. Sky Dome & Starfield ---
  const sky = buildSkyDome(initial);
  group.add(sky.mesh);

  const stars = buildStarfield();
  group.add(stars.points);

  // --- 2. Scene Fog & Background ---
  const fog = new THREE.FogExp2(initial.fogColor.getHex(), initial.fogDensity);
  scene.fog = fog;
  scene.background = initial.fogColor.clone();

  // --- 3. Lighting Rig ---
  const keyLight = new THREE.DirectionalLight(initial.keyColor, initial.keyIntensity);
  keyLight.position.copy(initial.keyPosition);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -22;
  keyLight.shadow.camera.right = 22;
  keyLight.shadow.camera.top = 22;
  keyLight.shadow.camera.bottom = -22;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 75;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  group.add(keyLight);
  group.add(keyLight.target);

  const hemiLight = new THREE.HemisphereLight(
    initial.hemiSky,
    initial.hemiGround,
    initial.hemiIntensity
  );
  group.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(initial.rimColor, initial.rimIntensity);
  rimLight.position.copy(initial.rimPosition);
  group.add(rimLight);

  let currentWindowGlow = initial.windowGlow;
  let currentLanternGlow = initial.lanternGlow;
  let currentLampFactor = initial.lampFactor;
  mats.setWindowGlow(currentWindowGlow);
  mats.lanternGlow.emissiveIntensity = currentLanternGlow;

  // --- 4. Snowfall Particle System (1,500 radial-gradient snowflakes) ---
  const MAX_SNOW = 1500;
  const SNOW_BOUNDS = 22;
  const SNOW_MIN_Y = -1.6;
  const SNOW_MAX_Y = 22.0;

  const snowPositions = new Float32Array(MAX_SNOW * 3);
  const snowSeeds = new Float32Array(MAX_SNOW * 3); // [speedFactor, phase, swayFreq]

  let sn = 31337;
  const randSnow = () => {
    sn = (sn + 0x6d2b79f5) >>> 0;
    let t = Math.imul(sn ^ (sn >>> 15), 1 | sn);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let i = 0; i < MAX_SNOW; i++) {
    snowPositions[i * 3] = (randSnow() * 2 - 1) * SNOW_BOUNDS;
    snowPositions[i * 3 + 1] = SNOW_MIN_Y + randSnow() * (SNOW_MAX_Y - SNOW_MIN_Y);
    snowPositions[i * 3 + 2] = (randSnow() * 2 - 1) * SNOW_BOUNDS;

    snowSeeds[i * 3] = 0.65 + randSnow() * 0.72;
    snowSeeds[i * 3 + 1] = randSnow() * Math.PI * 2;
    snowSeeds[i * 3 + 2] = 0.6 + randSnow() * 0.9;
  }

  const snowGeo = new THREE.BufferGeometry();
  const snowPosAttr = new THREE.BufferAttribute(snowPositions, 3);
  snowPosAttr.setUsage(THREE.DynamicDrawUsage);
  snowGeo.setAttribute('position', snowPosAttr);
  snowGeo.setDrawRange(0, SNOW_CONFIGS[snowIntensity].activeCount);

  const snowTex = createSnowflakeTexture();
  const snowMat = new THREE.PointsMaterial({
    name: 'powderedSnowfall',
    map: snowTex,
    color: initial.snowTint.clone(),
    size: 0.34,
    sizeAttenuation: true,
    transparent: true,
    opacity: SNOW_CONFIGS[snowIntensity].opacity,
    depthWrite: false
  });

  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.name = 'snowfallParticles';
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  let currentSnowCount = SNOW_CONFIGS[snowIntensity].activeCount;
  let currentFallSpeed = SNOW_CONFIGS[snowIntensity].fallSpeed;
  let currentWindX = SNOW_CONFIGS[snowIntensity].windX;
  let currentWindZ = SNOW_CONFIGS[snowIntensity].windZ;
  let currentSwayAmp = SNOW_CONFIGS[snowIntensity].swayAmp;

  // --- 5. Chimney Smoke System ---
  let chimneys: ChimneyAnchor[] = [];
  const smokeTex = createSmokePuffTexture();
  const SMOKE_POOL_SIZE = 96;
  const smokePool: ChimneySmokePuff[] = [];
  for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      color: new THREE.Color('#fff9f3'),
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    group.add(sprite);
    smokePool.push({
      sprite,
      velocity: new THREE.Vector3(),
      age: 0,
      maxAge: 2.6,
      startScale: 0.18,
      endScale: 0.95,
      active: false
    });
  }
  let smokeCursor = 0;
  let chimneyEmitTimers: number[] = [];

  const registerChimneys = (anchors: ChimneyAnchor[]): void => {
    chimneys = anchors;
    chimneyEmitTimers = anchors.map((_, idx) => (idx * 0.13) % 0.42);
  };

  // --- 6. Sparkle Burst Pool ---
  const SPARKLE_POOL_SIZE = 200;
  const sparklePositions = new Float32Array(SPARKLE_POOL_SIZE * 3);
  const sparkleColors = new Float32Array(SPARKLE_POOL_SIZE * 3);
  const sparkleSizes = new Float32Array(SPARKLE_POOL_SIZE);
  const sparkleAlphas = new Float32Array(SPARKLE_POOL_SIZE);

  const sparkles: SparkleParticle[] = [];
  for (let i = 0; i < SPARKLE_POOL_SIZE; i++) {
    sparkles.push({
      active: false,
      pos: new THREE.Vector3(0, -100, 0),
      vel: new THREE.Vector3(),
      age: 0,
      maxAge: 0.85,
      baseSize: 0.4,
      color: new THREE.Color('#ffe08a')
    });
    sparklePositions[i * 3 + 1] = -100;
    sparkleAlphas[i] = 0;
  }

  const sparkleGeo = new THREE.BufferGeometry();
  const spPosAttr = new THREE.BufferAttribute(sparklePositions, 3);
  const spColAttr = new THREE.BufferAttribute(sparkleColors, 3);
  const spSizeAttr = new THREE.BufferAttribute(sparkleSizes, 1);
  const spAlphaAttr = new THREE.BufferAttribute(sparkleAlphas, 1);
  spPosAttr.setUsage(THREE.DynamicDrawUsage);
  spColAttr.setUsage(THREE.DynamicDrawUsage);
  spSizeAttr.setUsage(THREE.DynamicDrawUsage);
  spAlphaAttr.setUsage(THREE.DynamicDrawUsage);
  sparkleGeo.setAttribute('position', spPosAttr);
  sparkleGeo.setAttribute('color', spColAttr);
  sparkleGeo.setAttribute('aSize', spSizeAttr);
  sparkleGeo.setAttribute('aAlpha', spAlphaAttr);

  const sparkleTex = createSparkleStarTexture();
  const sparkleMat = new THREE.ShaderMaterial({
    name: 'sugarSparkleBurst',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMap: { value: sparkleTex }
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 color;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = color;
        vAlpha = aAlpha;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (280.0 / max(-mvPos.z, 0.5));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha <= 0.01) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        gl_FragColor = vec4(vColor * tex.rgb, tex.a * vAlpha);
      }
    `
  });

  const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
  sparklePoints.name = 'sparkleBursts';
  sparklePoints.frustumCulled = false;
  group.add(sparklePoints);

  let sparkleCursor = 0;

  const spawnSparkleBurst = (
    worldPoint: THREE.Vector3,
    colorHex = 0xffe08a,
    count = 26
  ): void => {
    const baseColor = new THREE.Color(colorHex);
    const warmWhite = new THREE.Color('#fff8e6');
    const safeCount = Math.min(Math.max(4, count), 60);

    for (let i = 0; i < safeCount; i++) {
      const sp = sparkles[sparkleCursor];
      sparkleCursor = (sparkleCursor + 1) % SPARKLE_POOL_SIZE;

      const angle = Math.random() * Math.PI * 2;
      const elev = 0.25 + Math.random() * 0.95;
      const speed = 1.2 + Math.random() * 2.4;

      sp.active = true;
      sp.age = 0;
      sp.maxAge = 0.55 + Math.random() * 0.45;
      sp.baseSize = 0.42 + Math.random() * 0.46;
      sp.pos.set(
        worldPoint.x + (Math.random() - 0.5) * 0.22,
        worldPoint.y + 0.18 + Math.random() * 0.2,
        worldPoint.z + (Math.random() - 0.5) * 0.22
      );
      sp.vel.set(
        Math.cos(angle) * speed * Math.cos(elev * 0.6),
        1.2 + Math.sin(elev) * speed,
        Math.sin(angle) * speed * Math.cos(elev * 0.6)
      );
      sp.color.copy(baseColor).lerp(warmWhite, Math.random() * 0.42);
    }
  };

  // --- Update Loop ---
  const setMood = (mood: VillageMood): void => {
    targetMood = mood;
  };

  const setSnowIntensity = (intensity: SnowIntensity): void => {
    snowIntensity = intensity;
  };

  const getLampFactor = (): number => currentLampFactor;

  const tempSunDir = new THREE.Vector3();

  const update = (dt: number, elapsed: number): void => {
    const safeDt = Math.min(dt, 0.05);
    const preset = MOOD_PRESETS[targetMood];
    const moodLerp = 1 - Math.exp(-3.0 * safeDt);

    // 1. Smoothly interpolate sky dome, lighting, fog, and window glow
    sky.uniforms.uZenith.value.lerp(preset.skyZenith, moodLerp);
    sky.uniforms.uMid.value.lerp(preset.skyMid, moodLerp);
    sky.uniforms.uHorizon.value.lerp(preset.skyHorizon, moodLerp);
    sky.uniforms.uNadir.value.lerp(preset.skyNadir, moodLerp);
    sky.uniforms.uRidgeFar.value.lerp(preset.ridgeFar, moodLerp);
    sky.uniforms.uRidgeNear.value.lerp(preset.ridgeNear, moodLerp);
    sky.uniforms.uMistColor.value.lerp(preset.mistColor, moodLerp);
    sky.uniforms.uMistStrength.value = THREE.MathUtils.lerp(
      sky.uniforms.uMistStrength.value,
      preset.mistStrength,
      moodLerp
    );
    sky.uniforms.uSunGlowColor.value.lerp(preset.sunGlowColor, moodLerp);
    sky.uniforms.uSunGlowStrength.value = THREE.MathUtils.lerp(
      sky.uniforms.uSunGlowStrength.value,
      preset.sunGlowStrength,
      moodLerp
    );

    keyLight.color.lerp(preset.keyColor, moodLerp);
    keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, preset.keyIntensity, moodLerp);
    keyLight.position.lerp(preset.keyPosition, moodLerp);
    tempSunDir.copy(keyLight.position).normalize();
    sky.uniforms.uSunDir.value.copy(tempSunDir);

    hemiLight.color.lerp(preset.hemiSky, moodLerp);
    hemiLight.groundColor.lerp(preset.hemiGround, moodLerp);
    hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, preset.hemiIntensity, moodLerp);

    rimLight.color.lerp(preset.rimColor, moodLerp);
    rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, preset.rimIntensity, moodLerp);
    rimLight.position.lerp(preset.rimPosition, moodLerp);

    fog.color.lerp(preset.fogColor, moodLerp);
    fog.density = THREE.MathUtils.lerp(fog.density, preset.fogDensity, moodLerp);
    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(preset.fogColor, moodLerp);
    }

    currentWindowGlow = THREE.MathUtils.lerp(currentWindowGlow, preset.windowGlow, moodLerp);
    mats.setWindowGlow(currentWindowGlow);

    currentLanternGlow = THREE.MathUtils.lerp(currentLanternGlow, preset.lanternGlow, moodLerp);
    mats.lanternGlow.emissiveIntensity = currentLanternGlow;

    currentLampFactor = THREE.MathUtils.lerp(currentLampFactor, preset.lampFactor, moodLerp);

    stars.uniforms.uTime.value = elapsed;
    stars.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      stars.uniforms.uOpacity.value,
      preset.starOpacity,
      moodLerp
    );
    stars.points.visible = stars.uniforms.uOpacity.value > 0.015;

    // 2. Smoothly update snowfall dynamics & active count
    const sCfg = SNOW_CONFIGS[snowIntensity];
    const snowLerp = 1 - Math.exp(-3.4 * safeDt);
    currentSnowCount = THREE.MathUtils.lerp(currentSnowCount, sCfg.activeCount, snowLerp);
    currentFallSpeed = THREE.MathUtils.lerp(currentFallSpeed, sCfg.fallSpeed, snowLerp);
    currentWindX = THREE.MathUtils.lerp(currentWindX, sCfg.windX, snowLerp);
    currentWindZ = THREE.MathUtils.lerp(currentWindZ, sCfg.windZ, snowLerp);
    currentSwayAmp = THREE.MathUtils.lerp(currentSwayAmp, sCfg.swayAmp, snowLerp);
    snowMat.opacity = THREE.MathUtils.lerp(snowMat.opacity, sCfg.opacity, snowLerp);
    snowMat.color.lerp(preset.snowTint, moodLerp);

    const activeSnow = Math.min(MAX_SNOW, Math.max(1, Math.round(currentSnowCount)));
    snowGeo.setDrawRange(0, activeSnow);

    for (let i = 0; i < activeSnow; i++) {
      const i3 = i * 3;
      const spd = snowSeeds[i3];
      const phase = snowSeeds[i3 + 1];
      const freq = snowSeeds[i3 + 2];

      let x = snowPositions[i3];
      let y = snowPositions[i3 + 1];
      let z = snowPositions[i3 + 2];

      y -= currentFallSpeed * spd * safeDt;
      x += (currentWindX + Math.sin(elapsed * freq + phase) * currentSwayAmp) * safeDt;
      z += (currentWindZ + Math.cos(elapsed * freq * 0.85 + phase) * currentSwayAmp * 0.8) * safeDt;

      if (y < SNOW_MIN_Y) {
        y = SNOW_MAX_Y;
        x = ((i * 0.6180339887) % 1) * (SNOW_BOUNDS * 2) - SNOW_BOUNDS;
        z = (((i * 0.3819660113 + elapsed * 0.07) % 1) * (SNOW_BOUNDS * 2)) - SNOW_BOUNDS;
      }
      if (x > SNOW_BOUNDS) x -= SNOW_BOUNDS * 2;
      else if (x < -SNOW_BOUNDS) x += SNOW_BOUNDS * 2;
      if (z > SNOW_BOUNDS) z -= SNOW_BOUNDS * 2;
      else if (z < -SNOW_BOUNDS) z += SNOW_BOUNDS * 2;

      snowPositions[i3] = x;
      snowPositions[i3 + 1] = y;
      snowPositions[i3 + 2] = z;
    }
    snowPosAttr.needsUpdate = true;

    // 3. Emit and animate curling chimney smoke puffs
    for (let c = 0; c < chimneys.length; c++) {
      const ch = chimneys[c];
      if (!ch.active) continue;
      chimneyEmitTimers[c] = (chimneyEmitTimers[c] ?? 0) + safeDt;
      if (chimneyEmitTimers[c] >= 0.42) {
        chimneyEmitTimers[c] = 0;
        const puff = smokePool[smokeCursor];
        smokeCursor = (smokeCursor + 1) % SMOKE_POOL_SIZE;

        puff.active = true;
        puff.age = 0;
        puff.maxAge = 2.4 + Math.random() * 0.85;
        puff.startScale = 0.2;
        puff.endScale = 0.92 + Math.random() * 0.32;
        puff.sprite.position.set(
          ch.position.x + (Math.random() - 0.5) * 0.08,
          ch.position.y + 0.05,
          ch.position.z + (Math.random() - 0.5) * 0.08
        );
        puff.velocity.set(
          currentWindX * 0.28 + (Math.random() - 0.5) * 0.14,
          0.62 + Math.random() * 0.18,
          currentWindZ * 0.28 + (Math.random() - 0.5) * 0.14
        );
        puff.sprite.scale.setScalar(puff.startScale);
        puff.sprite.visible = true;
      }
    }

    for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
      const p = smokePool[i];
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.maxAge;
      p.sprite.position.addScaledVector(p.velocity, safeDt);
      p.sprite.position.x += Math.sin(elapsed * 1.1 + i * 0.9) * 0.14 * safeDt;
      p.sprite.position.z += Math.cos(elapsed * 0.9 + i * 1.1) * 0.1 * safeDt;

      const scale = THREE.MathUtils.lerp(p.startScale, p.endScale, Math.pow(t, 0.78));
      p.sprite.scale.setScalar(scale);

      const mat = p.sprite.material as THREE.SpriteMaterial;
      const fadeIn = Math.min(1, t / 0.18);
      const fadeOut = Math.pow(1 - t, 1.35);
      mat.opacity = 0.4 * fadeIn * fadeOut;
    }

    // 4. Update active sugar-sparkle bursts
    let anySparkleActive = false;
    for (let i = 0; i < SPARKLE_POOL_SIZE; i++) {
      const sp = sparkles[i];
      if (!sp.active) continue;
      sp.age += safeDt;
      if (sp.age >= sp.maxAge) {
        sp.active = false;
        sparkleAlphas[i] = 0;
        sparkleSizes[i] = 0;
        anySparkleActive = true;
        continue;
      }
      anySparkleActive = true;
      const t = sp.age / sp.maxAge;
      sp.vel.y -= 3.8 * safeDt; // Gentle festive gravity arc
      sp.vel.multiplyScalar(Math.pow(0.28, safeDt)); // Air drag
      sp.pos.addScaledVector(sp.vel, safeDt);

      const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 22.0 + i * 3.1);
      const alpha = (1 - Math.pow(t, 1.4)) * twinkle;

      sparklePositions[i * 3] = sp.pos.x;
      sparklePositions[i * 3 + 1] = sp.pos.y;
      sparklePositions[i * 3 + 2] = sp.pos.z;

      sparkleColors[i * 3] = sp.color.r;
      sparkleColors[i * 3 + 1] = sp.color.g;
      sparkleColors[i * 3 + 2] = sp.color.b;

      sparkleSizes[i] = sp.baseSize * (1 - t * 0.45);
      sparkleAlphas[i] = alpha;
    }

    if (anySparkleActive) {
      spPosAttr.needsUpdate = true;
      spColAttr.needsUpdate = true;
      spSizeAttr.needsUpdate = true;
      spAlphaAttr.needsUpdate = true;
    }
  };

  return {
    group,
    setMood,
    setSnowIntensity,
    registerChimneys,
    spawnSparkleBurst,
    getLampFactor,
    update
  };
}
