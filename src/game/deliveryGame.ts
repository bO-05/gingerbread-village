import * as THREE from 'three';
import type { VillageMaterials } from '../scene/materials';
import type {
  DeliveryGameConfig,
  DeliveryGameController,
  DeliveryTarget,
  GameSnapshot,
  GameStatus,
  LandmarkId,
  ObstacleCircle
} from '../types/village';
import { createSleighModel } from './sleighModel';
import { createDeliveryParticles } from './particles';

const HIGH_SCORE_STORAGE_KEY = 'alpenglow_cocoa_highscore';
const MAX_TIME = 60;
const SLEIGH_RADIUS = 0.65;
const DELIVERY_RADIUS = 2.15;
const COMBO_WINDOW_SEC = 10.5;
const MAX_COMBO = 5;
const DELIVERY_TIME_BONUS = 3.0;
const BASE_DELIVERY_POINTS = 100;
const BOOST_DURATION = 2.6;
const BOOST_SPEED_MULTIPLIER = 1.5;
const BOOST_PICKUP_RADIUS = 1.25;
const BOOST_RESPAWN_SEC = 9.0;
const BOOST_POINTS = 50;
const BUMP_COOLDOWN_SEC = 0.45;
const BASE_MAX_SPEED = 7.8;
const STATE_EMIT_INTERVAL = 1 / 18;

const START_POSITION = new THREE.Vector3(0, 0, 3.8);
const START_HEADING = Math.PI * 0.5; // Facing east (+X)

function loadHighScore(): number {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(score: number): void {
  try {
    window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(Math.max(0, Math.floor(score))));
  } catch {
    // Ignore storage failures in private/restricted browsers
  }
}

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function createRadialGlowTexture(innerHex: string, midHex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.04,
      size * 0.5,
      size * 0.5,
      size * 0.5
    );
    grad.addColorStop(0.0, innerHex);
    grad.addColorStop(0.45, midHex);
    grad.addColorStop(1.0, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRibbonGradientTexture(): THREE.CanvasTexture {
  const width = 128;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Soft vertical fade + delicate diagonal golden-sugar shimmer stripes
    const vGrad = ctx.createLinearGradient(0, height, 0, 0);
    vGrad.addColorStop(0.0, 'rgba(255, 212, 118, 0.0)');
    vGrad.addColorStop(0.12, 'rgba(255, 216, 128, 0.72)');
    vGrad.addColorStop(0.55, 'rgba(255, 206, 112, 0.36)');
    vGrad.addColorStop(0.85, 'rgba(255, 224, 156, 0.12)');
    vGrad.addColorStop(1.0, 'rgba(255, 236, 190, 0.0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.globalCompositeOperation = 'source-atop';
    ctx.strokeStyle = 'rgba(255, 248, 222, 0.52)';
    ctx.lineWidth = 8;
    for (let i = -2; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 32, height);
      ctx.lineTo(i * 32 + 96, 0);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface PorchBeacon {
  root: THREE.Group;
  light: THREE.PointLight;
  update: (elapsed: number) => void;
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

/**
 * Unmistakable animated porch delivery beacon: dual counter-rotating golden sugar-rings,
 * warm snow halo, rising translucent golden light ribbon, and bobbing oversized steaming cocoa mug.
 */
function createPorchBeacon(mats: VillageMaterials): PorchBeacon {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const root = new THREE.Group();
  root.name = 'deliveryPorchBeacon';

  // Warm snow ground glow disc
  const groundTex = createRadialGlowTexture(
    'rgba(255, 210, 110, 0.56)',
    'rgba(255, 174, 62, 0.18)'
  );
  textures.push(groundTex);
  const groundMat = new THREE.MeshBasicMaterial({
    map: groundTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  materials.push(groundMat);
  const groundGeo = new THREE.CircleGeometry(2.15, 32);
  groundGeo.rotateX(-Math.PI * 0.5);
  geometries.push(groundGeo);
  const groundGlow = new THREE.Mesh(groundGeo, groundMat);
  groundGlow.position.y = 0.04;
  root.add(groundGlow);

  // Shared radiant golden sugar-ring material
  const goldRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffd470'),
    emissive: new THREE.Color('#ffaa38'),
    emissiveIntensity: 1.45,
    roughness: 0.22,
    metalness: 0.35
  });
  materials.push(goldRingMat);

  // Outer rotating sugar-ring with orbiting golden pearls
  const outerRingGroup = new THREE.Group();
  outerRingGroup.position.y = 0.07;
  root.add(outerRingGroup);

  const outerTorusGeo = new THREE.TorusGeometry(1.58, 0.055, 10, 48);
  outerTorusGeo.rotateX(Math.PI * 0.5);
  geometries.push(outerTorusGeo);
  outerRingGroup.add(new THREE.Mesh(outerTorusGeo, goldRingMat));

  const pearlGeo = new THREE.OctahedronGeometry(0.09, 0);
  geometries.push(pearlGeo);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pearl = new THREE.Mesh(pearlGeo, mats.lanternGlow);
    pearl.position.set(Math.cos(a) * 1.58, 0.05, Math.sin(a) * 1.58);
    outerRingGroup.add(pearl);
  }

  // Inner counter-rotating sugar-ring
  const innerRingGroup = new THREE.Group();
  innerRingGroup.position.y = 0.11;
  root.add(innerRingGroup);

  const innerTorusGeo = new THREE.TorusGeometry(1.06, 0.048, 10, 36);
  innerTorusGeo.rotateX(Math.PI * 0.5);
  geometries.push(innerTorusGeo);
  innerRingGroup.add(new THREE.Mesh(innerTorusGeo, mats.lanternGlow));

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pearl = new THREE.Mesh(pearlGeo, goldRingMat);
    pearl.scale.setScalar(0.75);
    pearl.position.set(Math.cos(a) * 1.06, 0.04, Math.sin(a) * 1.06);
    innerRingGroup.add(pearl);
  }

  // Rising vertical golden light ribbon
  const ribbonTex = createRibbonGradientTexture();
  textures.push(ribbonTex);
  const ribbonMat = new THREE.MeshBasicMaterial({
    map: ribbonTex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  materials.push(ribbonMat);

  const ribbonGeo = new THREE.CylinderGeometry(0.68, 1.05, 5.2, 28, 1, true);
  geometries.push(ribbonGeo);
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.position.y = 2.62;
  root.add(ribbonMesh);

  // Slender inner spiraling golden sugar-ribbon filament
  const helixPts: THREE.Vector3[] = [];
  const helixSteps = 44;
  for (let i = 0; i <= helixSteps; i++) {
    const t = i / helixSteps;
    const ang = t * Math.PI * 4.5;
    const rad = 0.92 * (1 - t * 0.48);
    helixPts.push(new THREE.Vector3(Math.cos(ang) * rad, 0.18 + t * 3.8, Math.sin(ang) * rad));
  }
  const helixCurve = new THREE.CatmullRomCurve3(helixPts);
  const helixGeo = new THREE.TubeGeometry(helixCurve, 56, 0.032, 8, false);
  geometries.push(helixGeo);
  const helixMat = new THREE.MeshBasicMaterial({
    color: 0xffe296,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  materials.push(helixMat);
  const helixMesh = new THREE.Mesh(helixGeo, helixMat);
  root.add(helixMesh);

  // Bobbing oversized steaming hot-cocoa mug icon above the porch
  const mugGroup = new THREE.Group();
  mugGroup.position.y = 1.65;
  root.add(mugGroup);

  const mugBodyGeo = new THREE.CylinderGeometry(0.32, 0.27, 0.52, 22);
  geometries.push(mugBodyGeo);
  const mugBody = new THREE.Mesh(mugBodyGeo, mats.sleighRed);
  mugBody.castShadow = true;
  mugGroup.add(mugBody);

  const mugRimGeo = new THREE.TorusGeometry(0.315, 0.045, 10, 24);
  mugRimGeo.rotateX(Math.PI * 0.5);
  geometries.push(mugRimGeo);
  const mugRim = new THREE.Mesh(mugRimGeo, mats.royalIcing);
  mugRim.position.y = 0.255;
  mugGroup.add(mugRim);

  // Piped waist ribbon on oversized beacon mug
  const mugBandGeo = new THREE.TorusGeometry(0.3, 0.028, 8, 24);
  mugBandGeo.rotateX(Math.PI * 0.5);
  geometries.push(mugBandGeo);
  const mugBand = new THREE.Mesh(mugBandGeo, mats.lanternGlow);
  mugBand.position.y = -0.02;
  mugGroup.add(mugBand);

  const mugHandleGeo = new THREE.TorusGeometry(0.16, 0.044, 10, 18, Math.PI * 1.15);
  geometries.push(mugHandleGeo);
  const mugHandle = new THREE.Mesh(mugHandleGeo, mats.royalIcing);
  mugHandle.rotation.z = -Math.PI * 0.56;
  mugHandle.position.set(0.31, 0.0, 0);
  mugGroup.add(mugHandle);

  const cocoaGeo = new THREE.CircleGeometry(0.285, 20);
  cocoaGeo.rotateX(-Math.PI * 0.5);
  geometries.push(cocoaGeo);
  const cocoaTop = new THREE.Mesh(cocoaGeo, mats.chocolateDark);
  cocoaTop.position.y = 0.245;
  mugGroup.add(cocoaTop);

  // Plump marshmallows floating in the beacon cocoa mug
  const marshGeo = new THREE.CylinderGeometry(0.072, 0.075, 0.08, 12);
  geometries.push(marshGeo);
  const marshOffsets: Array<[number, number, number]> = [
    [-0.09, 0.275, 0.06],
    [0.095, 0.28, 0.04],
    [0.01, 0.275, -0.095],
    [-0.02, 0.295, 0.01]
  ];
  for (let i = 0; i < marshOffsets.length; i++) {
    const [mx, my, mz] = marshOffsets[i];
    const m = new THREE.Mesh(marshGeo, mats.royalIcing);
    m.position.set(mx, my, mz);
    m.rotation.set(0.12 * (i - 1.5), i * 0.9, 0.1 * (1 - i));
    mugGroup.add(m);
  }

  // Rising steam wisps from oversized beacon mug
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e8,
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  });
  materials.push(steamMat);
  const steamGeo = new THREE.SphereGeometry(0.09, 10, 8);
  geometries.push(steamGeo);
  const steamMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const sm = new THREE.Mesh(steamGeo, steamMat);
    mugGroup.add(sm);
    steamMeshes.push(sm);
  }

  const light = new THREE.PointLight(0xffcb6e, 1.9, 7.5, 2);
  light.position.set(0, 1.4, 0);
  root.add(light);

  let isVisible = false;
  root.visible = false;
  light.intensity = 0;

  const update = (elapsed: number): void => {
    if (!isVisible) return;

    outerRingGroup.rotation.y = elapsed * 0.95;
    innerRingGroup.rotation.y = -elapsed * 1.45;

    const pulse = 1 + Math.sin(elapsed * 3.4) * 0.07;
    outerRingGroup.scale.setScalar(pulse);
    groundGlow.scale.setScalar(0.95 + Math.sin(elapsed * 3.4) * 0.1);

    ribbonMesh.rotation.y = elapsed * 0.65;
    ribbonTex.offset.x = (elapsed * 0.18) % 1;
    ribbonMat.opacity = 0.38 + Math.sin(elapsed * 2.8) * 0.08;

    helixMesh.rotation.y = -elapsed * 1.1;

    mugGroup.position.y = 1.62 + Math.sin(elapsed * 2.8) * 0.19;
    mugGroup.rotation.y = elapsed * 1.15;
    mugGroup.rotation.z = Math.sin(elapsed * 2.1) * 0.08;

    for (let i = 0; i < steamMeshes.length; i++) {
      const t = (elapsed * 0.65 + i / steamMeshes.length) % 1;
      const sm = steamMeshes[i];
      sm.position.set(
        Math.sin(elapsed * 2.6 + i * 2.1) * 0.11 * t,
        0.38 + t * 0.85,
        Math.cos(elapsed * 2.1 + i * 1.7) * 0.09 * t
      );
      sm.scale.setScalar(Math.max(0.001, Math.sin(t * Math.PI) * (0.7 + t * 0.85)));
    }

    light.intensity = 1.25 + Math.sin(elapsed * 4.2) * 0.22;
  };

  const setVisible = (visible: boolean): void => {
    isVisible = visible;
    root.visible = visible;
    if (!visible) {
      light.intensity = 0;
    }
  };

  const dispose = (): void => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  };

  return { root, light, update, setVisible, dispose };
}

interface PeppermintPickup {
  root: THREE.Group;
  discGroup: THREE.Group;
  position: THREE.Vector3;
  active: boolean;
  respawnTimer: number;
  popScale: number;
  phase: number;
}

/**
 * Resolves a candidate (x, z) point so it stays safely clear of all obstacles and inside playable radius.
 */
function findClearCorridorPoint(
  candidateX: number,
  candidateZ: number,
  obstacles: ObstacleCircle[],
  maxRadius: number
): THREE.Vector3 {
  let x = candidateX;
  let z = candidateZ;
  const clearance = 1.25;

  for (let pass = 0; pass < 8; pass++) {
    let pushed = false;
    for (const obs of obstacles) {
      const dx = x - obs.x;
      const dz = z - obs.z;
      const dist = Math.hypot(dx, dz);
      const minDist = obs.radius + clearance;
      if (dist < minDist) {
        const nx = dist > 1e-4 ? dx / dist : 0;
        const nz = dist > 1e-4 ? dz / dist : 1;
        x = obs.x + nx * (minDist + 0.12);
        z = obs.z + nz * (minDist + 0.12);
        pushed = true;
      }
    }
    const r = Math.hypot(x, z);
    if (r > maxRadius) {
      const s = maxRadius / r;
      x *= s;
      z *= s;
      pushed = true;
    }
    if (!pushed) break;
  }

  return new THREE.Vector3(x, 0, z);
}

/**
 * Creates the playable 60-second Cocoa Delivery mini-game controller.
 */
export function createDeliveryGame(
  scene: THREE.Scene,
  mats: VillageMaterials,
  config: DeliveryGameConfig
): DeliveryGameController {
  const gameGroup = new THREE.Group();
  gameGroup.name = 'cocoaDeliveryGameRoot';
  gameGroup.visible = false;
  scene.add(gameGroup);

  const sleigh = createSleighModel(mats);
  sleigh.lanternLight.intensity = 0;
  gameGroup.add(sleigh.root);

  const beacon = createPorchBeacon(mats);
  gameGroup.add(beacon.root);

  const particles = createDeliveryParticles(scene);

  // --- Collectible Peppermint Swirl Speed Boosts (4 open corridors) ---
  const boostGeometries: THREE.BufferGeometry[] = [];
  const boostMaterials: THREE.Material[] = [];
  const boostTextures: THREE.Texture[] = [];

  const discGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.14, 28);
  discGeo.rotateX(Math.PI * 0.5);
  boostGeometries.push(discGeo);

  const rimGeo = new THREE.TorusGeometry(0.47, 0.045, 10, 28);
  boostGeometries.push(rimGeo);

  const boostGlowTex = createRadialGlowTexture(
    'rgba(255, 110, 110, 0.72)',
    'rgba(255, 226, 200, 0.25)'
  );
  boostTextures.push(boostGlowTex);
  const boostGlowMat = new THREE.MeshBasicMaterial({
    map: boostGlowTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  boostMaterials.push(boostGlowMat);

  const boostHaloGeo = new THREE.CircleGeometry(0.88, 24);
  boostHaloGeo.rotateX(-Math.PI * 0.5);
  boostGeometries.push(boostHaloGeo);

  const safeBoostMaxR = Math.max(4.5, config.platterPlayRadius - 1.35);
  const boostCandidates: Array<[number, number]> = [
    [4.6, 1.8],
    [-4.6, 1.8],
    [-3.9, -4.6],
    [3.9, -4.6]
  ];

  const pickups: PeppermintPickup[] = boostCandidates.map(([cx, cz], idx) => {
    const pos = findClearCorridorPoint(cx, cz, config.obstacles, safeBoostMaxR);
    const pickupRoot = new THREE.Group();
    pickupRoot.position.copy(pos);

    const discGroup = new THREE.Group();
    discGroup.position.y = 0.68;
    pickupRoot.add(discGroup);

    // Cylinder material groups: [0] side rim, [1] top cap (+Y->+Z), [2] bottom cap (-Y->-Z)
    const candyDisc = new THREE.Mesh(discGeo, [
      mats.sleighRed,
      mats.peppermintSwirl,
      mats.peppermintSwirl
    ]);
    candyDisc.castShadow = true;
    discGroup.add(candyDisc);

    const bezel = new THREE.Mesh(rimGeo, mats.royalIcing);
    discGroup.add(bezel);

    const groundHalo = new THREE.Mesh(boostHaloGeo, boostGlowMat);
    groundHalo.position.y = 0.04;
    pickupRoot.add(groundHalo);

    gameGroup.add(pickupRoot);
    return {
      root: pickupRoot,
      discGroup,
      position: pos,
      active: true,
      respawnTimer: 0,
      popScale: 1,
      phase: idx * 1.55
    };
  });

  // --- Gameplay State ---
  let status: GameStatus = 'idle';
  let score = 0;
  let highScore = loadHighScore();
  let timeLeft = MAX_TIME;
  let deliveries = 0;
  let combo = 0;
  let maxCombo = 0;
  let activeTarget: DeliveryTarget | null = null;
  let boostRemaining = 0;
  let isNewHighScore = false;
  let targetScreenPos: GameSnapshot['targetScreenPos'] = null;

  let playElapsed = 0;
  let lastDeliveryElapsed = -999;
  let bumpCooldown = 0;
  let bumpBounce = 0;
  let sleighPopProgress = 1;
  let trailAccumulator = 0;
  let emitAccumulator = 0;

  // Physics state
  const sleighPos = START_POSITION.clone();
  const sleighVel = new THREE.Vector3();
  let heading = START_HEADING;
  let speed = 0;
  let turnRate = 0;
  let pointerTarget: THREE.Vector3 | null = null;

  // Input state
  const keys = {
    up: false,
    down: false,
    left: false,
    right: false
  };

  const isTypingElement = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (isTypingElement(e.target)) return;
    let handled = true;
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        keys.up = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        keys.down = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        keys.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        keys.right = true;
        break;
      default:
        handled = false;
    }
    if (handled && status === 'playing' && e.code.startsWith('Arrow')) {
      e.preventDefault();
    }
  };

  const onKeyUp = (e: KeyboardEvent): void => {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        keys.up = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        keys.down = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        keys.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        keys.right = false;
        break;
    }
  };

  const onWindowBlur = (): void => {
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);

  // Scratch vectors (zero per-frame allocations)
  const camForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const desiredDir = new THREE.Vector3();
  const leftRunnerPos = new THREE.Vector3();
  const rightRunnerPos = new THREE.Vector3();
  const bumpPoint = new THREE.Vector3();
  const projTargetWorld = new THREE.Vector3();
  const projCamSpace = new THREE.Vector3();
  const projNdc = new THREE.Vector3();

  const buildSnapshot = (): GameSnapshot => ({
    status,
    score,
    highScore,
    timeLeft,
    maxTime: MAX_TIME,
    deliveries,
    combo,
    maxCombo,
    activeTargetName: activeTarget ? activeTarget.name : '',
    activeTargetId: activeTarget ? activeTarget.landmarkId : null,
    boostRemaining,
    isNewHighScore,
    targetScreenPos: targetScreenPos ? { ...targetScreenPos } : null
  });

  const emitState = (): void => {
    emitAccumulator = 0;
    config.onStateChange(buildSnapshot());
  };

  const pickNextTarget = (
    excludeId: LandmarkId | null,
    fromPos: THREE.Vector3
  ): DeliveryTarget | null => {
    if (config.targets.length === 0) return null;
    if (config.targets.length === 1) return config.targets[0];

    const candidates = config.targets.filter((t) => t.landmarkId !== excludeId);
    const pool = candidates.length > 0 ? candidates : config.targets;
    const farTargets = pool.filter((t) => {
      const dx = t.position.x - fromPos.x;
      const dz = t.position.z - fromPos.z;
      return Math.hypot(dx, dz) >= 6.0;
    });

    const selection = farTargets.length > 0 ? farTargets : pool;
    const idx = Math.floor(Math.random() * selection.length);
    return selection[idx];
  };

  const placeBeaconOnTarget = (target: DeliveryTarget | null): void => {
    if (!target) {
      beacon.setVisible(false);
      return;
    }
    beacon.root.position.set(target.position.x, target.position.y, target.position.z);
    beacon.setVisible(true);
  };

  const updateHighScoreIfNeeded = (): void => {
    if (score > highScore) {
      highScore = score;
      isNewHighScore = true;
      saveHighScore(highScore);
    }
  };

  const projectTargetToScreen = (camera: THREE.PerspectiveCamera): void => {
    if (status !== 'playing' || !activeTarget) {
      targetScreenPos = null;
      return;
    }

    projTargetWorld.set(
      activeTarget.position.x,
      activeTarget.position.y + 1.45,
      activeTarget.position.z
    );

    projCamSpace.copy(projTargetWorld).applyMatrix4(camera.matrixWorldInverse);
    const inFront = projCamSpace.z < -0.01;

    projNdc.copy(projTargetWorld).project(camera);
    let sx = (projNdc.x + 1) * 0.5;
    let sy = (1 - projNdc.y) * 0.5;

    if (!inFront) {
      // Flip through viewport center so off-screen pointers point accurately toward behind-camera targets
      sx = 1 - sx;
      sy = 1 - sy;
    }

    const onScreen = inFront && sx >= 0.04 && sx <= 0.96 && sy >= 0.06 && sy <= 0.94;

    // Clamp normalized coordinates to [0, 1] along the ray from screen center so direction stays exact
    if (!onScreen) {
      const dx = sx - 0.5;
      const dy = sy - 0.5;
      const maxAxis = Math.max(Math.abs(dx), Math.abs(dy));
      if (maxAxis > 1e-4) {
        const scale = Math.min(1, 0.5 / maxAxis);
        sx = 0.5 + dx * scale;
        sy = 0.5 + dy * scale;
      } else {
        sx = 0.5;
        sy = 1.0;
      }
    }

    targetScreenPos = {
      x: THREE.MathUtils.clamp(sx, 0, 1),
      y: THREE.MathUtils.clamp(sy, 0, 1),
      inFront,
      onScreen
    };
  };

  const start = (): void => {
    highScore = Math.max(highScore, loadHighScore());
    status = 'playing';
    score = 0;
    timeLeft = MAX_TIME;
    deliveries = 0;
    combo = 0;
    maxCombo = 0;
    boostRemaining = 0;
    isNewHighScore = false;
    targetScreenPos = null;

    playElapsed = 0;
    lastDeliveryElapsed = -999;
    bumpCooldown = 0;
    bumpBounce = 0;
    sleighPopProgress = 0;
    trailAccumulator = 0;
    pointerTarget = null;

    sleighPos.copy(START_POSITION);
    sleighVel.set(0, 0, 0);
    heading = START_HEADING;
    speed = 0;
    turnRate = 0;

    sleigh.root.position.copy(sleighPos);
    sleigh.root.rotation.y = heading;
    sleigh.setPopScale(0.01);

    // Reset all peppermint boosts
    for (const p of pickups) {
      p.active = true;
      p.respawnTimer = 0;
      p.popScale = 1;
      p.root.visible = true;
      p.discGroup.scale.setScalar(1);
    }

    particles.clear();
    activeTarget = pickNextTarget(null, sleighPos);
    placeBeaconOnTarget(activeTarget);
    gameGroup.visible = true;

    emitState();
  };

  const stop = (): void => {
    status = 'idle';
    activeTarget = null;
    targetScreenPos = null;
    pointerTarget = null;
    boostRemaining = 0;
    sleighVel.set(0, 0, 0);
    speed = 0;
    turnRate = 0;

    beacon.setVisible(false);
    sleigh.lanternLight.intensity = 0;
    gameGroup.visible = false;
    particles.clear();

    emitState();
  };

  const resolveCollisions = (): void => {
    let firmImpact = false;
    const playLimit = Math.max(2.5, config.platterPlayRadius - 0.15);

    for (let pass = 0; pass < 3; pass++) {
      // Test against every obstacle circle
      for (let i = 0; i < config.obstacles.length; i++) {
        const obs = config.obstacles[i];
        const dx = sleighPos.x - obs.x;
        const dz = sleighPos.z - obs.z;
        const minDist = SLEIGH_RADIUS + obs.radius;
        const distSq = dx * dx + dz * dz;

        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const nx = dist > 1e-5 ? dx / dist : 0;
          const nz = dist > 1e-5 ? dz / dist : 1;

          sleighPos.x = obs.x + nx * (minDist + 0.002);
          sleighPos.z = obs.z + nz * (minDist + 0.002);

          const vn = sleighVel.x * nx + sleighVel.z * nz;
          if (vn < 0) {
            const impactSpeed = -vn;
            const bounce = impactSpeed > 2.5 ? 0.28 : 0.0;
            // Remove inward velocity component and preserve smooth tangential glide
            sleighVel.x -= (1 + bounce) * vn * nx;
            sleighVel.z -= (1 + bounce) * vn * nz;
            sleighVel.x *= 0.94;
            sleighVel.z *= 0.94;

            if (impactSpeed > 2.5 && bumpCooldown <= 0 && !firmImpact) {
              firmImpact = true;
              bumpPoint.set(obs.x + nx * obs.radius, 0.25, obs.z + nz * obs.radius);
            }
          }
        }
      }

      // Clamp smoothly inside platter playable radius
      const radialDist = Math.hypot(sleighPos.x, sleighPos.z);
      if (radialDist > playLimit) {
        const nx = -sleighPos.x / radialDist;
        const nz = -sleighPos.z / radialDist;
        sleighPos.x = -nx * playLimit;
        sleighPos.z = -nz * playLimit;

        const vn = sleighVel.x * nx + sleighVel.z * nz;
        if (vn < 0) {
          const impactSpeed = -vn;
          const bounce = impactSpeed > 3.2 ? 0.22 : 0.0;
          sleighVel.x -= (1 + bounce) * vn * nx;
          sleighVel.z -= (1 + bounce) * vn * nz;
          sleighVel.x *= 0.95;
          sleighVel.z *= 0.95;

          if (impactSpeed > 3.2 && bumpCooldown <= 0 && !firmImpact) {
            firmImpact = true;
            bumpPoint.set(sleighPos.x, 0.25, sleighPos.z);
          }
        }
      }
    }

    if (firmImpact) {
      bumpCooldown = BUMP_COOLDOWN_SEC;
      bumpBounce = 1.0;
      particles.emitBumpPuff(bumpPoint);
      config.onBump();
    }
  };

  const update = (dt: number, elapsed: number, camera: THREE.PerspectiveCamera): void => {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    particles.update(safeDt);

    if (status === 'idle') return;

    // Springy pop-in entrance animation on start()
    if (sleighPopProgress < 1) {
      sleighPopProgress = Math.min(1, sleighPopProgress + safeDt * 3.4);
      const t = sleighPopProgress;
      const overshoot = 1 + Math.sin(t * Math.PI) * 0.14 * (1 - t * 0.5);
      const easeOut = 1 - Math.pow(1 - t, 3);
      sleigh.setPopScale(easeOut * overshoot);
    } else {
      sleigh.setPopScale(1);
    }

    bumpCooldown = Math.max(0, bumpCooldown - safeDt);
    bumpBounce = Math.max(0, bumpBounce - safeDt * 3.8);

    if (status === 'finished') {
      // Smoothly coast to a peaceful halt while Baker's Receipt is displayed
      const coastDamp = Math.exp(-5.0 * safeDt);
      sleighVel.multiplyScalar(coastDamp);
      sleighPos.addScaledVector(sleighVel, safeDt);
      resolveCollisions();
      speed = Math.hypot(sleighVel.x, sleighVel.z);
      turnRate *= coastDamp;

      sleigh.root.position.copy(sleighPos);
      sleigh.root.rotation.y = heading;
      sleigh.updateAnimation(safeDt, elapsed, {
        speed,
        maxSpeed: BASE_MAX_SPEED,
        turnRate,
        isBoosted: false,
        bumpBounce
      });
      return;
    }

    // --- Active Playing Step ---
    playElapsed += safeDt;
    timeLeft = Math.max(0, timeLeft - safeDt);
    if (boostRemaining > 0) {
      boostRemaining = Math.max(0, boostRemaining - safeDt);
    }

    let stateDirty = false;

    // Expire visible combo streak cleanly when 10.5s window passes
    if (combo > 0 && playElapsed - lastDeliveryElapsed > COMBO_WINDOW_SEC) {
      combo = 0;
      stateDirty = true;
    }

    // Check timer finish
    if (timeLeft <= 0) {
      status = 'finished';
      beacon.setVisible(false);
      targetScreenPos = null;
      boostRemaining = 0;
      updateHighScoreIfNeeded();
      emitState();
      return;
    }

    // --- Gather Camera-Aligned / World XZ Directional Input ---
    const keyRight = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const keyForward = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    const hasKeyboardInput = keyRight !== 0 || keyForward !== 0;

    desiredDir.set(0, 0, 0);
    let throttle = 0;

    if (hasKeyboardInput) {
      // Camera-aligned XZ steering (with world north/east fallback for overhead views)
      camera.getWorldDirection(camForward);
      camForward.y = 0;
      if (camForward.lengthSq() > 1e-4) {
        camForward.normalize();
      } else {
        camForward.set(0, 0, -1);
      }
      // Right-handed: forward x up(+Y) = (-fz, 0, fx)
      camRight.set(-camForward.z, 0, camForward.x);

      desiredDir
        .addScaledVector(camForward, keyForward)
        .addScaledVector(camRight, keyRight);

      if (desiredDir.lengthSq() > 1e-4) {
        desiredDir.normalize();
        throttle = 1.0;
      }
    } else if (pointerTarget) {
      const dx = pointerTarget.x - sleighPos.x;
      const dz = pointerTarget.z - sleighPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.32) {
        desiredDir.set(dx / dist, 0, dz / dist);
        throttle = THREE.MathUtils.clamp((dist - 0.25) / 1.25, 0.25, 1.0);
      }
    }

    // --- Arcade Snow-Carve Physics ---
    const isBoosted = boostRemaining > 0;
    const maxSpeed = isBoosted ? BASE_MAX_SPEED * BOOST_SPEED_MULTIPLIER : BASE_MAX_SPEED;
    const accel = isBoosted ? 30.0 : 22.0;
    const decel = 11.5;

    if (throttle > 0) {
      const targetVx = desiredDir.x * maxSpeed * throttle;
      const targetVz = desiredDir.z * maxSpeed * throttle;
      const blend = 1 - Math.exp(-(accel / maxSpeed) * 2.1 * safeDt);
      sleighVel.x += (targetVx - sleighVel.x) * blend;
      sleighVel.z += (targetVz - sleighVel.z) * blend;
    } else {
      const currentSpeed = Math.hypot(sleighVel.x, sleighVel.z);
      if (currentSpeed > 0.01) {
        const nextSpeed = Math.max(0, currentSpeed - decel * safeDt);
        const ratio = nextSpeed / currentSpeed;
        sleighVel.x *= ratio;
        sleighVel.z *= ratio;
      } else {
        sleighVel.set(0, 0, 0);
      }
    }

    // Clamp max velocity
    const velMag = Math.hypot(sleighVel.x, sleighVel.z);
    if (velMag > maxSpeed) {
      const clampRatio = maxSpeed / velMag;
      sleighVel.x *= clampRatio;
      sleighVel.z *= clampRatio;
    }

    sleighPos.x += sleighVel.x * safeDt;
    sleighPos.z += sleighVel.z * safeDt;
    sleighPos.y = 0;

    resolveCollisions();

    speed = Math.hypot(sleighVel.x, sleighVel.z);

    // Smoothly align sleigh heading toward travel direction (and calculate turnRate for banking)
    const prevHeading = heading;
    if (speed > 0.25) {
      const targetHeading = Math.atan2(sleighVel.x, sleighVel.z);
      const diff = normalizeAngle(targetHeading - heading);
      const turnLerp = 1 - Math.exp(-10.5 * safeDt);
      heading = normalizeAngle(heading + diff * turnLerp);
    } else if (throttle > 0.1) {
      const targetHeading = Math.atan2(desiredDir.x, desiredDir.z);
      const diff = normalizeAngle(targetHeading - heading);
      heading = normalizeAngle(heading + diff * (1 - Math.exp(-9.0 * safeDt)));
    }
    const rawTurnRate = safeDt > 1e-4 ? normalizeAngle(heading - prevHeading) / safeDt : 0;
    turnRate += (rawTurnRate - turnRate) * (1 - Math.exp(-12 * safeDt));

    sleigh.root.position.copy(sleighPos);
    sleigh.root.rotation.y = heading;
    sleigh.updateAnimation(safeDt, elapsed, {
      speed,
      maxSpeed: BASE_MAX_SPEED,
      turnRate,
      isBoosted,
      bumpBounce
    });

    // Ensure world matrices are fresh before reading runner tip world positions
    sleigh.root.updateMatrixWorld(true);

    // Emit snow-runner spray & boosted Candy-Rush golden-red trail
    if (speed > 0.9) {
      const emitRate = isBoosted ? 36 : 22;
      trailAccumulator += safeDt * emitRate * Math.min(1.3, speed / BASE_MAX_SPEED);
      if (trailAccumulator >= 1) {
        trailAccumulator -= Math.floor(trailAccumulator);
        sleigh.getRunnerWorldPositions(leftRunnerPos, rightRunnerPos);
        const intensity = speed / BASE_MAX_SPEED;
        particles.emitSnowSpray(leftRunnerPos, sleighVel, intensity, isBoosted);
        particles.emitSnowSpray(rightRunnerPos, sleighVel, intensity, isBoosted);
      }
    }

    // --- Update Collectible Peppermint Swirl Boosts ---
    for (let i = 0; i < pickups.length; i++) {
      const p = pickups[i];
      if (!p.active) {
        p.respawnTimer -= safeDt;
        if (p.respawnTimer <= 0) {
          p.active = true;
          p.popScale = 0.01;
          p.root.visible = true;
        }
        continue;
      }

      if (p.popScale < 1) {
        p.popScale = Math.min(1, p.popScale + safeDt * 4.2);
      }
      const easeScale =
        p.popScale < 1
          ? (1 - Math.pow(1 - p.popScale, 3)) * (1 + Math.sin(p.popScale * Math.PI) * 0.16)
          : 1;
      p.discGroup.scale.setScalar(easeScale);
      p.discGroup.position.y = 0.68 + Math.sin(elapsed * 3.1 + p.phase) * 0.12;
      p.discGroup.rotation.y = elapsed * 2.1 + p.phase;

      const dx = sleighPos.x - p.position.x;
      const dz = sleighPos.z - p.position.z;
      if (dx * dx + dz * dz < BOOST_PICKUP_RADIUS * BOOST_PICKUP_RADIUS) {
        p.active = false;
        p.respawnTimer = BOOST_RESPAWN_SEC;
        p.root.visible = false;

        boostRemaining = Math.max(boostRemaining, BOOST_DURATION);
        score += BOOST_POINTS;
        updateHighScoreIfNeeded();
        particles.emitBoostBurst(p.position);
        config.onBoostPickup();
        stateDirty = true;
      }
    }

    // --- Update Active Porch Beacon & Delivery Completion ---
    beacon.update(elapsed);

    if (activeTarget) {
      const dx = sleighPos.x - activeTarget.position.x;
      const dz = sleighPos.z - activeTarget.position.z;
      if (dx * dx + dz * dz <= DELIVERY_RADIUS * DELIVERY_RADIUS) {
        const completedTarget = activeTarget;
        const withinComboWindow =
          lastDeliveryElapsed >= 0 && playElapsed - lastDeliveryElapsed <= COMBO_WINDOW_SEC;
        combo = withinComboWindow ? Math.min(MAX_COMBO, Math.max(1, combo) + 1) : 1;
        lastDeliveryElapsed = playElapsed;
        maxCombo = Math.max(maxCombo, combo);
        deliveries += 1;

        const points = BASE_DELIVERY_POINTS * combo;
        score += points;
        timeLeft = Math.min(MAX_TIME, timeLeft + DELIVERY_TIME_BONUS);
        updateHighScoreIfNeeded();

        particles.emitDeliveryBurst(completedTarget.position, combo);
        config.onDelivery(completedTarget, combo, points);

        activeTarget = pickNextTarget(completedTarget.landmarkId, completedTarget.position);
        placeBeaconOnTarget(activeTarget);
        stateDirty = true;
      }
    }

    // Project active delivery target into normalized screen space
    projectTargetToScreen(camera);

    emitAccumulator += safeDt;
    if (stateDirty || emitAccumulator >= STATE_EMIT_INTERVAL) {
      emitState();
    }
  };

  const getSleighTransform = (): {
    position: THREE.Vector3;
    heading: number;
    speed: number;
  } => ({
    position: sleighPos.clone(),
    heading,
    speed
  });

  const getSnapshot = (): GameSnapshot => buildSnapshot();

  const setPointerTarget = (worldPoint: THREE.Vector3 | null): void => {
    if (!worldPoint) {
      pointerTarget = null;
      return;
    }
    if (!pointerTarget) {
      pointerTarget = new THREE.Vector3(worldPoint.x, 0, worldPoint.z);
    } else {
      pointerTarget.set(worldPoint.x, 0, worldPoint.z);
    }
  };

  const dispose = (): void => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onWindowBlur);

    scene.remove(gameGroup);
    sleigh.dispose();
    beacon.dispose();
    particles.dispose();

    for (const g of boostGeometries) g.dispose();
    for (const m of boostMaterials) m.dispose();
    for (const t of boostTextures) t.dispose();
  };

  return {
    start,
    stop,
    update,
    getSleighTransform,
    getSnapshot,
    setPointerTarget,
    dispose
  };
}
