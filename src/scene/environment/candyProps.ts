import * as THREE from 'three';
import type { ObstacleCircle } from '../../types/village';
import type { VillageMaterials } from '../materials';
import {
  createCandyCane,
  createContactShadowDecal,
  createFrostedPineTree,
  createGumdrop,
  createIcingBeadLine,
  createScallopedEaves
} from '../geometryHelpers';
import { getTerrainHeight } from './platterTerrain';

export interface CandyPropsResult {
  group: THREE.Group;
  obstacles: ObstacleCircle[];
  glowTexture: THREE.CanvasTexture;
  update: (elapsed: number, lampFactor: number) => void;
}

interface GlowHaloEntry {
  sprite: THREE.Sprite;
  baseScale: number;
  baseOpacity: number;
  phase: number;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates a silky warm golden-amber radial halo sprite texture for lanterns, fairy stars, and lamps.
 */
export function createWarmGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(255, 246, 206, 1.0)');
    grad.addColorStop(0.22, 'rgba(255, 208, 118, 0.72)');
    grad.addColorStop(0.52, 'rgba(255, 162, 68, 0.24)');
    grad.addColorStop(0.82, 'rgba(235, 116, 36, 0.05)');
    grad.addColorStop(1.0, 'rgba(220, 90, 20, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addGlowHalo(
  parent: THREE.Object3D,
  position: THREE.Vector3,
  scale: number,
  opacity: number,
  phase: number,
  glowTexture: THREE.CanvasTexture,
  registry: GlowHaloEntry[]
): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: new THREE.Color('#ffd991'),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sprite = new THREE.Sprite(mat);
  sprite.position.copy(position);
  sprite.scale.setScalar(scale);
  parent.add(sprite);
  registry.push({ sprite, baseScale: scale, baseOpacity: opacity, phase });
  return sprite;
}

/**
 * Helper to create a miniature candy-wrapped gift box with piped cross-ribbons & bow loops.
 */
function buildGiftBox(
  w: number,
  h: number,
  d: number,
  boxMat: THREE.Material,
  ribbonMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
  box.position.y = h * 0.5;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  // Lid slightly wider
  const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.035, h * 0.22, d + 0.035), boxMat);
  lid.position.y = h * 0.9;
  lid.castShadow = true;
  lid.receiveShadow = true;
  g.add(lid);

  // Piped royal-icing / caramel cross ribbons
  const ribW = Math.min(w, d) * 0.2;
  const ribA = new THREE.Mesh(new THREE.BoxGeometry(ribW, h + 0.04, d + 0.05), ribbonMat);
  ribA.position.y = h * 0.51;
  g.add(ribA);

  const ribB = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.04, ribW), ribbonMat);
  ribB.position.y = h * 0.51;
  g.add(ribB);

  // Twin ribbon bow loops + knot on top
  const loopGeo = new THREE.TorusGeometry(ribW * 0.85, ribW * 0.28, 7, 14);
  for (const dir of [-1, 1]) {
    const loop = new THREE.Mesh(loopGeo, ribbonMat);
    loop.position.set(dir * ribW * 0.72, h + 0.055, 0);
    loop.rotation.y = dir * 0.22;
    loop.rotation.z = dir * 0.35;
    loop.castShadow = true;
    g.add(loop);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(ribW * 0.45, 8, 6), ribbonMat);
  knot.position.y = h + 0.05;
  g.add(knot);

  return g;
}

/**
 * Computes the unit surface normal of the sculpted snow terrain at (x, z) via finite differences
 * so contact shadow decals on sloped outer snowbanks lie flush without edge clipping.
 */
function getTerrainNormal(x: number, z: number): THREE.Vector3 {
  const eps = 0.24;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
}

/**
 * Helper: builds an organically undulating continuous snowdrift pillow pad grounded smoothly at y = 0.
 */
function buildSculptedSnowDriftPad(
  rx: number,
  rz: number,
  peakHeight: number,
  seed: number,
  mats: VillageMaterials
): THREE.Mesh {
  const angSegs = 36;
  const radSegs = 6;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  vertices.push(0, peakHeight, 0);
  uvs.push(0.5, 0.5);

  const p1 = (Math.sin(seed * 12.7) + 1) * Math.PI;
  const p2 = (Math.cos(seed * 29.3) + 1) * Math.PI;

  for (let ri = 1; ri <= radSegs; ri++) {
    const t = ri / radSegs; // 0 = center, 1 = outer feathered edge
    // Smooth cosine-bell drift dome feathering into y = -0.015 at rim
    const dome = Math.cos(t * Math.PI * 0.5);
    const heightProfile = t === 1 ? -0.015 : peakHeight * Math.pow(dome, 1.35);

    for (let ai = 0; ai < angSegs; ai++) {
      const a = (ai / angSegs) * Math.PI * 2;
      const radMod =
        1.0 +
        0.1 * Math.sin(a * 3 + p1) +
        0.065 * Math.cos(a * 5 + p2) +
        0.04 * Math.sin(a * 2 - p1);
      const hMod =
        1.0 +
        0.16 * Math.sin(a * 3 + p2) * t +
        0.1 * Math.cos(a * 4 - p1) * t;

      const vx = Math.cos(a) * rx * t * radMod;
      const vz = Math.sin(a) * rz * t * radMod;
      const vy = heightProfile > 0 ? heightProfile * hMod : heightProfile;

      vertices.push(vx, vy, vz);
      uvs.push(vx * 0.25 + 0.5, vz * 0.25 + 0.5);
    }
  }

  for (let ai = 0; ai < angSegs; ai++) {
    const next = (ai + 1) % angSegs;
    indices.push(0, 1 + next, 1 + ai);
  }
  for (let ri = 1; ri < radSegs; ri++) {
    const innerStart = 1 + (ri - 1) * angSegs;
    const outerStart = 1 + ri * angSegs;
    for (let ai = 0; ai < angSegs; ai++) {
      const next = (ai + 1) % angSegs;
      const i0 = innerStart + ai;
      const i1 = innerStart + next;
      const o0 = outerStart + ai;
      const o1 = outerStart + next;
      indices.push(i0, i1, o1);
      indices.push(i0, o1, o0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mats.powderedSnow);
  mesh.name = 'sculptedSnowDriftPad';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

/**
 * Builds the Hero Centerpiece Alpine Spruce at (0, 0, 0) (~5.6 units tall),
 * nestled in a continuous organically sculpted snowdrift island with a baked contact shadow,
 * dual warm twinkling fairy-light garlands, brass-capped jewel ornaments,
 * glowing spun-caramel star topper, and 6 snow-dusted candy-wrapped gift parcels.
 */
function buildCenterpieceTree(
  mats: VillageMaterials,
  glowTexture: THREE.CanvasTexture,
  halos: GlowHaloEntry[]
): { group: THREE.Group; starMesh: THREE.Mesh; treeLight: THREE.PointLight } {
  const group = new THREE.Group();
  group.name = 'centerpieceTree';

  // Soft baked radial ambient-occlusion contact shadow decal grounding the entire tree island
  const baseShadow = createContactShadowDecal(2.38, 2.38, 0.38);
  baseShadow.position.y = 0.009;
  group.add(baseShadow);

  // Continuous organically sculpted snowdrift island cushioning the tree & gift parcels
  const driftIsland = buildSculptedSnowDriftPad(2.08, 1.98, 0.28, 77, mats);
  group.add(driftIsland);

  // Lush 5-tier hero snow-draped alpine spruce (~5.3m foliage height + star topper)
  const mainTree = createFrostedPineTree(5.3, 1.82, mats, false, 2026);
  mainTree.position.y = 0.06;
  group.add(mainTree);

  // Dual graceful fairy-light garlands wrapping smoothly from bottom boughs to crown
  const turns = 5.1;
  const garlandPts: THREE.Vector3[] = [];
  const bulbPositions: THREE.Vector3[] = [];
  const ornamentPositions: THREE.Vector3[] = [];
  const samples = 116;

  for (let i = 0; i <= samples; i++) {
    const t = i / samples; // 0 = bottom, 1 = top
    const angle = t * turns * Math.PI * 2;
    const swagDroop = Math.abs(Math.sin(t * 24.0)) * 0.065 * (1 - t * 0.5);
    const y = THREE.MathUtils.lerp(0.92, 4.92, t) - swagDroop;
    const radius =
      THREE.MathUtils.lerp(1.74, 0.21, Math.pow(t, 0.9)) + Math.sin(angle * 5) * 0.045;
    const p = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    garlandPts.push(p);

    if (i % 2 === 0 && i < samples) {
      bulbPositions.push(
        p.clone().add(new THREE.Vector3(Math.cos(angle) * 0.045, -0.025, Math.sin(angle) * 0.045))
      );
    }
    if (i % 4 === 1 && i < samples - 6) {
      ornamentPositions.push(
        p.clone().add(new THREE.Vector3(Math.cos(angle) * 0.075, -0.1, Math.sin(angle) * 0.075))
      );
    }
  }

  const garlandCurve = new THREE.CatmullRomCurve3(garlandPts);
  const wireGeo = new THREE.TubeGeometry(garlandCurve, 128, 0.017, 6, false);
  const wireMesh = new THREE.Mesh(wireGeo, mats.chocolateDark);
  group.add(wireMesh);

  // Glowing golden fairy bulbs along the garland (bloom-ready via mats.lanternGlow)
  const bulbGeo = new THREE.SphereGeometry(0.056, 8, 6);
  const bulbs = new THREE.InstancedMesh(bulbGeo, mats.lanternGlow, bulbPositions.length);
  bulbs.name = 'centerTreeFairyBulbs';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < bulbPositions.length; i++) {
    dummy.position.copy(bulbPositions[i]);
    dummy.scale.setScalar(0.88 + (i % 3) * 0.13);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  }
  bulbs.instanceMatrix.needsUpdate = true;
  group.add(bulbs);

  // Subtle warm twinkling golden micro-halos tucked on selected fairy bulbs for magical depth
  for (let i = 3; i < bulbPositions.length; i += 5) {
    addGlowHalo(group, bulbPositions[i], 0.42, 0.48, i * 0.87, glowTexture, halos);
  }

  // Jewel gumdrop ornaments topped with tiny brushed-brass crown caps (instanced by color for low draw calls)
  const ornMats = [
    mats.gumdropRuby,
    mats.gumdropAmber,
    mats.gumdropEmerald,
    mats.gumdropSky,
    mats.gumdropPlum
  ];
  const ornGeo = new THREE.SphereGeometry(0.088, 10, 8);
  const capGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.026, 6);
  const ornBuckets: THREE.Vector3[][] = ornMats.map(() => []);
  for (let i = 0; i < ornamentPositions.length; i++) {
    ornBuckets[i % ornMats.length].push(ornamentPositions[i]);
  }
  for (let b = 0; b < ornMats.length; b++) {
    if (ornBuckets[b].length === 0) continue;
    const inst = new THREE.InstancedMesh(ornGeo, ornMats[b], ornBuckets[b].length);
    for (let k = 0; k < ornBuckets[b].length; k++) {
      dummy.position.copy(ornBuckets[b][k]);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(k, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.castShadow = true;
    group.add(inst);
  }
  if (ornamentPositions.length > 0) {
    const caps = new THREE.InstancedMesh(capGeo, mats.brassPlaque, ornamentPositions.length);
    for (let i = 0; i < ornamentPositions.length; i++) {
      const pos = ornamentPositions[i];
      dummy.position.set(pos.x, pos.y + 0.088, pos.z);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);
    }
    caps.instanceMatrix.needsUpdate = true;
    caps.computeBoundingSphere();
    group.add(caps);
  }

  // Radiant spun-caramel & glowing golden 5-point star topper at y = 5.56
  const starSize = 0.36;
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? starSize : starSize * 0.43;
    const ang = (i / 10) * Math.PI * 2 + Math.PI * 0.5;
    const sx = Math.cos(ang) * rad;
    const sy = Math.sin(ang) * rad;
    if (i === 0) starShape.moveTo(sx, sy);
    else starShape.lineTo(sx, sy);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2
  });
  starGeo.center();

  const starMat = new THREE.MeshStandardMaterial({
    name: 'spunCaramelStar',
    color: new THREE.Color('#ffdf7e'),
    emissive: new THREE.Color('#ffbc38'),
    emissiveIntensity: 1.85,
    roughness: 0.22,
    metalness: 0.25
  });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  starMesh.position.set(0, 5.56, 0);
  starMesh.castShadow = true;
  group.add(starMesh);

  addGlowHalo(group, new THREE.Vector3(0, 5.56, 0), 1.9, 0.85, 0.0, glowTexture, halos);

  // Subtle warm accent point light illuminating the gifts and snow beneath the centerpiece tree
  const treeLight = new THREE.PointLight('#ffbe6b', 1.6, 11, 1.8);
  treeLight.position.set(0, 2.8, 0);
  group.add(treeLight);

  // 6 cozy snow-dusted candy-wrapped gift parcels nestled in the continuous snowdrift
  const giftSpecs = [
    { x: 0.94, z: 0.78, w: 0.52, h: 0.42, d: 0.48, rot: 0.35, box: mats.sleighRed, rib: mats.royalIcing },
    { x: -1.06, z: 0.62, w: 0.46, h: 0.54, d: 0.44, rot: -0.45, box: mats.gumdropEmerald, rib: mats.caramelGlaze },
    { x: 0.12, z: 1.18, w: 0.58, h: 0.36, d: 0.42, rot: 0.12, box: mats.gumdropSky, rib: mats.royalIcing },
    { x: -0.78, z: -0.96, w: 0.48, h: 0.44, d: 0.5, rot: 0.68, box: mats.gumdropPlum, rib: mats.caramelGlaze },
    { x: 1.02, z: -0.72, w: 0.44, h: 0.38, d: 0.44, rot: -0.28, box: mats.gumdropAmber, rib: mats.sleighRed },
    { x: -0.26, z: 0.86, w: 0.34, h: 0.28, d: 0.34, rot: 0.52, box: mats.caramelGlaze, rib: mats.royalIcing }
  ];

  for (const gs of giftSpecs) {
    const gift = buildGiftBox(gs.w, gs.h, gs.d, gs.box, gs.rib);
    // Soft dusting of powdered snow resting on one corner of the gift lid
    const snowDust = new THREE.Mesh(
      new THREE.SphereGeometry(Math.min(gs.w, gs.d) * 0.32, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
      mats.powderedSnow
    );
    snowDust.scale.set(1.2, 0.28, 0.95);
    snowDust.position.set(gs.w * 0.14, gs.h + 0.015, -gs.d * 0.12);
    gift.add(snowDust);

    gift.position.set(gs.x, 0.07, gs.z);
    gift.rotation.y = gs.rot;
    group.add(gift);
  }

  return { group, starMesh, treeLight };
}

/**
 * Builds 7 natural asymmetric alpine pine groves (clusters of 3-5 varied spires, fuller spruces,
 * and saplings) along the outer snowbanks (r = 15.2..17.4), leaving scenic snow-meadow clearings
 * between groves and keeping the south (+Z) viewing window wide open. Every tree is grounded
 * with a slope-aligned contact shadow decal.
 */
function buildOuterPineForest(mats: VillageMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'outerPineForest';

  const rng = seededRand(4109);
  const upAxis = new THREE.Vector3(0, 1, 0);
  const gumMats = [
    mats.gumdropRuby,
    mats.gumdropEmerald,
    mats.gumdropAmber,
    mats.gumdropPlum,
    mats.gumdropSky
  ];

  interface GroveMember {
    da: number;       // angular offset from grove center (rad)
    r: number;        // radial distance (15.25..17.35)
    height: number;
    ratio: number;    // radius / height (slender spire ~0.27 vs fuller spruce ~0.37)
    lights?: boolean;
  }

  interface AlpineGrove {
    centerAngle: number;
    members: GroveMember[];
  }

  // 7 asymmetric groves around the rim (angle = PI/2 is +Z south viewing window — kept wide open!)
  const groves: AlpineGrove[] = [
    // 1. SW Lookout Grove (just west of south viewing window)
    {
      centerAngle: 2.18,
      members: [
        { da: -0.04, r: 16.45, height: 3.95, ratio: 0.28, lights: true },
        { da: 0.07, r: 15.75, height: 2.85, ratio: 0.34 },
        { da: -0.14, r: 16.95, height: 2.25, ratio: 0.36 },
        { da: 0.14, r: 16.7, height: 1.68, ratio: 0.39 }
      ]
    },
    // 2. West Windmill Ridge Grove (dense 5-tree backdrop)
    {
      centerAngle: 2.94,
      members: [
        { da: 0.0, r: 16.7, height: 4.3, ratio: 0.27 },
        { da: -0.11, r: 15.85, height: 3.15, ratio: 0.34, lights: true },
        { da: 0.1, r: 16.1, height: 3.4, ratio: 0.31 },
        { da: 0.2, r: 16.9, height: 2.15, ratio: 0.36 },
        { da: -0.19, r: 16.65, height: 1.75, ratio: 0.39 }
      ]
    },
    // 3. NW Snowman Hollow Grove
    {
      centerAngle: -2.42,
      members: [
        { da: 0.02, r: 16.55, height: 3.85, ratio: 0.29 },
        { da: -0.1, r: 15.7, height: 2.6, ratio: 0.35 },
        { da: 0.13, r: 16.15, height: 2.95, ratio: 0.33, lights: true },
        { da: -0.03, r: 15.35, height: 1.62, ratio: 0.4 }
      ]
    },
    // 4. North Bakery Alpine Crown (tall framing spruces behind Zuckerhaus Clocktower)
    {
      centerAngle: -1.56,
      members: [
        { da: -0.14, r: 16.75, height: 4.45, ratio: 0.27, lights: true },
        { da: 0.12, r: 16.6, height: 4.15, ratio: 0.28 },
        { da: -0.02, r: 17.15, height: 3.45, ratio: 0.32 },
        { da: -0.25, r: 15.85, height: 2.45, ratio: 0.36 },
        { da: 0.24, r: 15.9, height: 2.3, ratio: 0.36, lights: true }
      ]
    },
    // 5. NE Market Ridge Grove
    {
      centerAngle: -0.78,
      members: [
        { da: 0.0, r: 16.5, height: 3.9, ratio: 0.29 },
        { da: -0.11, r: 15.7, height: 2.85, ratio: 0.34 },
        { da: 0.11, r: 16.85, height: 2.4, ratio: 0.35, lights: true },
        { da: 0.05, r: 15.4, height: 1.55, ratio: 0.4 }
      ]
    },
    // 6. East Chapel Spruce Stand
    {
      centerAngle: -0.08,
      members: [
        { da: 0.03, r: 16.75, height: 4.25, ratio: 0.27 },
        { da: -0.09, r: 15.9, height: 3.1, ratio: 0.34, lights: true },
        { da: 0.13, r: 16.15, height: 2.7, ratio: 0.35 },
        { da: -0.17, r: 16.85, height: 1.85, ratio: 0.38 }
      ]
    },
    // 7. SE Toyshop Grove (stopping cleanly east of the south viewing window)
    {
      centerAngle: 0.78,
      members: [
        { da: -0.05, r: 16.55, height: 3.85, ratio: 0.28, lights: true },
        { da: 0.07, r: 15.75, height: 2.9, ratio: 0.33 },
        { da: -0.15, r: 16.15, height: 2.25, ratio: 0.36 },
        { da: 0.16, r: 16.8, height: 1.65, ratio: 0.39 }
      ]
    }
  ];

  let treeIdx = 0;
  for (let g = 0; g < groves.length; g++) {
    const grove = groves[g];
    for (let m = 0; m < grove.members.length; m++) {
      treeIdx++;
      const spec = grove.members[m];
      const angle = grove.centerAngle + spec.da + (rng() - 0.5) * 0.025;
      const r = THREE.MathUtils.clamp(spec.r + (rng() - 0.5) * 0.24, 15.25, 17.38);
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const groundY = getTerrainHeight(x, z);

      const height = spec.height * (0.94 + rng() * 0.12);
      const radius = height * spec.ratio * (0.95 + rng() * 0.1);
      const pineSeed = g * 131 + m * 37 + 17;

      const pine = createFrostedPineTree(height, radius, mats, Boolean(spec.lights), pineSeed);
      pine.position.set(x, groundY - 0.09, z);
      pine.rotation.y = rng() * Math.PI * 2;
      group.add(pine);

      // Slope-aligned soft contact shadow decal grounding every pine onto the snowbank
      const normal = getTerrainNormal(x, z);
      const shadowDecal = createContactShadowDecal(radius * 1.15, radius * 1.15, 0.34);
      shadowDecal.position.set(
        x + normal.x * 0.025,
        groundY + normal.y * 0.025,
        z + normal.z * 0.025
      );
      shadowDecal.quaternion.setFromUnitVectors(upAxis, normal);
      group.add(shadowDecal);
    }

    // Cozy jewel gumdrops nestled at the sunny foreground foot of each grove
    const dropAngle = grove.centerAngle + (rng() - 0.5) * 0.08;
    for (let k = 0; k < 2; k++) {
      const ga = dropAngle + (k === 0 ? -0.045 : 0.05);
      const gr = 15.15 + k * 0.22;
      const gx = Math.cos(ga) * gr;
      const gz = Math.sin(ga) * gr;
      const gy = getTerrainHeight(gx, gz);
      const drop = createGumdrop(
        0.15 + rng() * 0.05,
        0.19 + rng() * 0.07,
        gumMats[(g + k + treeIdx) % gumMats.length]
      );
      drop.position.set(gx, gy - 0.01, gz);
      group.add(drop);
    }
  }

  return group;
}

/**
 * Builds a single curved candy-cane streetlamp with hanging caramel-and-glowing-glass lantern.
 * Hook extends along local +X so rotating the lamp aims the lantern cleanly over the plaza.
 */
function buildCandyCaneStreetlamp(
  mats: VillageMaterials,
  glowTexture: THREE.CanvasTexture,
  halos: GlowHaloEntry[],
  phase: number
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'candyCaneStreetlamp';

  // Soft contact shadow decal + organic snow base pillow + dark chocolate collar
  const lampShadow = createContactShadowDecal(0.4, 0.4, 0.26);
  lampShadow.position.y = 0.008;
  group.add(lampShadow);

  const snowBase = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.powderedSnow
  );
  snowBase.scale.set(1, 0.5, 1);
  snowBase.receiveShadow = true;
  group.add(snowBase);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.16, 12), mats.chocolateDark);
  collar.position.y = 0.08;
  collar.castShadow = true;
  group.add(collar);

  // Curved candy-cane post (height = 2.3, hook arcs toward +X)
  const caneH = 2.32;
  const caneR = 0.056;
  const cane = createCandyCane(caneH, caneR, mats.peppermintStripe);
  group.add(cane);

  // Calculate hook tip location (hookRadius = max(r*2.1, h*0.18) = 0.4176)
  const hookRadius = Math.max(caneR * 2.1, caneH * 0.18);
  const straightTop = caneH - hookRadius - caneR;
  const tipAngle = Math.PI - 1.12 * Math.PI;
  const tipX = hookRadius + Math.cos(tipAngle) * hookRadius;
  const tipY = straightTop + Math.sin(tipAngle) * hookRadius;

  // Hanging lantern suspended below the candy-cane hook tip
  const lantern = new THREE.Group();
  lantern.position.set(tipX, tipY - 0.24, 0);

  // Tiny brass hanging link
  const link = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 10), mats.brassPlaque);
  link.position.y = 0.21;
  lantern.add(link);

  // Caramel pagoda lantern roof cap
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.13, 6), mats.caramelGlaze);
  cap.position.y = 0.13;
  cap.castShadow = true;
  lantern.add(cap);

  // Glowing warm sugar-glass core
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.22, 6), mats.lanternGlow);
  glass.position.y = -0.02;
  lantern.add(glass);

  // 4 dark-chocolate corner cage ribs
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.23, 0.018), mats.chocolateDark);
    rib.position.set(Math.cos(a) * 0.1, -0.02, Math.sin(a) * 0.1);
    lantern.add(rib);
  }

  // Caramel lower saucer & finial drop
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.075, 0.05, 6), mats.caramelGlaze);
  basePlate.position.y = -0.15;
  lantern.add(basePlate);

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 6), mats.brassPlaque);
  finial.rotation.x = Math.PI;
  finial.position.y = -0.205;
  lantern.add(finial);

  group.add(lantern);

  // Soft warm additive glow halo around the lantern glass
  addGlowHalo(group, new THREE.Vector3(tipX, tipY - 0.26, 0), 1.15, 0.72, phase, glowTexture, halos);

  return group;
}

/**
 * Places 8 Candy-Cane Streetlamps symmetrically around the village plaza (r = 5.9)
 * at carefully verified angles clear of every delivery porch & spoke.
 */
function buildPlazaStreetlamps(
  mats: VillageMaterials,
  glowTexture: THREE.CanvasTexture,
  halos: GlowHaloEntry[]
): { group: THREE.Group; accentLights: THREE.PointLight[] } {
  const group = new THREE.Group();
  group.name = 'plazaStreetlamps';

  // Verified angles (x = r*cos(a), z = r*sin(a)) with >= 2.2 units clearance from all 6 porches
  const lampAngles = [0.095, 1.05, 2.09, 3.046, -0.78, -1.2, -1.94, -2.36];
  const radius = 5.9;

  for (let i = 0; i < lampAngles.length; i++) {
    const a = lampAngles[i];
    const lamp = buildCandyCaneStreetlamp(mats, glowTexture, halos, i * 1.17);
    lamp.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    // Aim local +X hook inward toward the center plaza (0, 0)
    // Local +X rotated by rotY points to (cos(rotY), 0, -sin(rotY)); inward is (-cos(a), 0, -sin(a))
    lamp.rotation.y = Math.PI - a;
    group.add(lamp);
  }

  // Only 2 lightweight plaza warm accent lights (plus center tree light = 3 total for crisp 60fps!)
  const accentLights: THREE.PointLight[] = [];
  const lightPositions = [
    new THREE.Vector3(-4.2, 2.5, -3.4),
    new THREE.Vector3(4.2, 2.5, 3.4)
  ];
  for (const pos of lightPositions) {
    const pt = new THREE.PointLight('#ffbf70', 1.15, 12, 1.8);
    pt.position.copy(pos);
    group.add(pt);
    accentLights.push(pt);
  }

  return { group, accentLights };
}

/**
 * Builds the cozy Candy Market Stall at (5.0, 0, -8.2) facing SW toward the plaza.
 */
function buildCandyMarketStall(
  mats: VillageMaterials,
  glowTexture: THREE.CanvasTexture,
  halos: GlowHaloEntry[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'candyMarketStall';
  group.position.set(5.0, 0, -8.2);
  group.rotation.y = -0.56; // Faces SW toward village plaza

  // Soft baked radial contact shadow decal + organically sculpted snow drift pad
  const stallShadow = createContactShadowDecal(1.68, 1.28, 0.34);
  stallShadow.position.y = 0.008;
  group.add(stallShadow);

  const pad = buildSculptedSnowDriftPad(1.42, 1.08, 0.14, 141, mats);
  group.add(pad);

  // Gingerbread market counter body
  const counterW = 1.72;
  const counterH = 0.86;
  const counterD = 0.92;
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(counterW, counterH, counterD),
    mats.gingerbreadWall
  );
  counter.position.set(0, counterH * 0.5 + 0.04, 0);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(counter);

  // Toasted gingerbread counter overhang slab
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(counterW + 0.18, 0.1, counterD + 0.18),
    mats.gingerbreadDark
  );
  slab.position.set(0, counterH + 0.09, 0.04);
  slab.castShadow = true;
  slab.receiveShadow = true;
  group.add(slab);

  // Piped royal-icing vertical corner trim & front counter panel outline
  const hw = counterW * 0.5 + 0.02;
  const hd = counterD * 0.5 + 0.02;
  const frontIcing = createIcingBeadLine(
    [
      new THREE.Vector3(-hw + 0.1, 0.16, hd),
      new THREE.Vector3(-hw + 0.1, counterH, hd),
      new THREE.Vector3(hw - 0.1, counterH, hd),
      new THREE.Vector3(hw - 0.1, 0.16, hd),
      new THREE.Vector3(-hw + 0.1, 0.16, hd)
    ],
    0.036,
    0.068,
    mats.royalIcing
  );
  group.add(frontIcing);

  // 4 striped peppermint support posts
  const postGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.48, 12);
  const postCoords: Array<[number, number]> = [
    [-counterW * 0.45, -counterD * 0.42],
    [counterW * 0.45, -counterD * 0.42],
    [-counterW * 0.45, counterD * 0.42],
    [counterW * 0.45, counterD * 0.42]
  ];
  for (const [px, pz] of postCoords) {
    const post = new THREE.Mesh(postGeo, mats.peppermintStripe);
    post.position.set(px, counterH + 0.78, pz);
    post.castShadow = true;
    group.add(post);
  }

  // Pitched red-and-cream striped peppermint canopy awning
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, counterH + 1.48, 0.05);
  canopyGroup.rotation.x = 0.24;

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(counterW + 0.44, 0.12, counterD + 0.62),
    mats.peppermintStripe
  );
  awning.castShadow = true;
  awning.receiveShadow = true;
  canopyGroup.add(awning);

  // Fluffy snow frosting pillow resting on top of the canopy
  const snowRoof = new THREE.Mesh(
    new THREE.BoxGeometry(counterW + 0.36, 0.08, counterD + 0.48),
    mats.powderedSnow
  );
  snowRoof.position.y = 0.08;
  snowRoof.receiveShadow = true;
  canopyGroup.add(snowRoof);

  // Scalloped royal-icing eave valance hanging down the front edge
  const valance = createScallopedEaves(counterW + 0.44, 0.075, mats.royalIcing);
  valance.position.set(0, -0.04, (counterD + 0.62) * 0.5);
  canopyGroup.add(valance);

  group.add(canopyGroup);

  // Translucent glass candy jars filled with jewel gumdrops on the counter!
  const jarGlassMat = new THREE.MeshPhysicalMaterial({
    name: 'candyJarGlass',
    color: new THREE.Color('#eef7ff'),
    roughness: 0.08,
    metalness: 0.0,
    transmission: 0.65,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1.0
  });

  const jarFillMats = [mats.gumdropRuby, mats.gumdropEmerald, mats.gumdropAmber, mats.gumdropPlum];
  for (let i = 0; i < 4; i++) {
    const jx = -0.58 + i * 0.38;
    const jz = i % 2 === 0 ? 0.14 : -0.06;
    const jarGroup = new THREE.Group();
    jarGroup.position.set(jx, counterH + 0.14, jz);

    // Mini gumdrops packed inside the jar
    const fillMat = jarFillMats[i];
    for (let k = 0; k < 5; k++) {
      const drop = createGumdrop(0.055, 0.07, fillMat);
      const a = (k / 5) * Math.PI * 2;
      drop.position.set(
        k === 4 ? 0 : Math.cos(a) * 0.042,
        k === 4 ? 0.095 : 0.02 + (k % 2) * 0.04,
        k === 4 ? 0 : Math.sin(a) * 0.042
      );
      jarGroup.add(drop);
    }

    // Glass jar cylinder + caramel lid
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.11, 0.24, 14), jarGlassMat);
    jar.position.y = 0.12;
    jarGroup.add(jar);

    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.05, 14), mats.caramelGlaze);
    lid.position.y = 0.255;
    jarGroup.add(lid);

    group.add(jarGroup);
  }

  // Hanging warm stall lantern under the front canopy center
  const stallLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.18, 6), mats.lanternGlow);
  stallLantern.position.set(0, counterH + 1.18, 0.42);
  group.add(stallLantern);

  const stallCap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.09, 6), mats.caramelGlaze);
  stallCap.position.set(0, counterH + 1.3, 0.42);
  group.add(stallCap);

  addGlowHalo(group, new THREE.Vector3(0, counterH + 1.18, 0.42), 1.05, 0.75, 2.3, glowTexture, halos);

  return group;
}

/**
 * Helper to build a single charming marshmallow snowman (reused for the duo and decorator).
 */
export function buildMarshmallowSnowman(
  mats: VillageMaterials,
  scale = 1.0,
  wearTopHat = true
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'marshmallowSnowman';

  // Plump stacked marshmallow spheres
  const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), mats.royalIcing);
  bottom.scale.set(1.06, 0.88, 1.06);
  bottom.position.y = 0.34;
  bottom.castShadow = true;
  bottom.receiveShadow = true;
  group.add(bottom);

  const middle = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 14), mats.royalIcing);
  middle.scale.set(1.04, 0.9, 1.04);
  middle.position.y = 0.84;
  middle.castShadow = true;
  middle.receiveShadow = true;
  group.add(middle);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.225, 16, 12), mats.royalIcing);
  head.scale.set(1.02, 0.96, 1.02);
  head.position.y = 1.24;
  head.castShadow = true;
  head.receiveShadow = true;
  group.add(head);

  // Cranberry berry scarf + trailing end
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 8, 20), mats.sleighRed);
  scarf.rotation.x = Math.PI * 0.5;
  scarf.position.y = 1.06;
  scarf.castShadow = true;
  group.add(scarf);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.045), mats.sleighRed);
  scarfTail.position.set(0.14, 0.93, 0.19);
  scarfTail.rotation.z = -0.22;
  scarfTail.rotation.x = -0.18;
  scarfTail.castShadow = true;
  group.add(scarfTail);

  // Salted pretzel-stick arms with cute little twig forks
  for (const dir of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.54, 8), mats.pretzelWood);
    arm.position.set(dir * 0.44, 0.92, 0.04);
    arm.rotation.z = dir * -1.05;
    arm.rotation.y = dir * 0.25;
    arm.castShadow = true;
    group.add(arm);

    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.16, 6), mats.pretzelWood);
    twig.position.set(dir * 0.62, 1.05, 0.08);
    twig.rotation.z = dir * -0.45;
    group.add(twig);
  }

  // Dark chocolate chip eyes & cheerful smile dots
  const eyeGeo = new THREE.SphereGeometry(0.028, 8, 6);
  for (const ex of [-0.075, 0.075]) {
    const eye = new THREE.Mesh(eyeGeo, mats.chocolateDark);
    eye.position.set(ex, 1.29, 0.2);
    group.add(eye);
  }

  const smileGeo = new THREE.SphereGeometry(0.017, 6, 5);
  for (let i = -2; i <= 2; i++) {
    const dot = new THREE.Mesh(smileGeo, mats.chocolateDark);
    const sx = i * 0.036;
    const sy = 1.18 + Math.abs(i) * 0.012;
    dot.position.set(sx, sy, 0.215 - Math.abs(i) * 0.008);
    group.add(dot);
  }

  // Tapered caramel-carrot nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.18, 10), mats.caramelGlaze);
  nose.rotation.x = Math.PI * 0.5;
  nose.position.set(0, 1.24, 0.28);
  nose.castShadow = true;
  group.add(nose);

  // Jewel gumdrop belly buttons
  const buttonMats = [mats.gumdropEmerald, mats.gumdropRuby, mats.gumdropAmber];
  for (let i = 0; i < 3; i++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), buttonMats[i]);
    btn.position.set(0, 0.92 - i * 0.16, 0.31 + (i === 2 ? 0.04 : 0));
    group.add(btn);
  }

  if (wearTopHat) {
    // Dark chocolate top-hat with cranberry satin ribbon
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 1.43, 0);
    hatGroup.rotation.z = -0.09;

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 18), mats.chocolateDark);
    brim.castShadow = true;
    hatGroup.add(brim);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.3, 18), mats.chocolateDark);
    crown.position.y = 0.16;
    crown.castShadow = true;
    hatGroup.add(crown);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.184, 0.06, 18), mats.sleighRed);
    band.position.y = 0.055;
    hatGroup.add(band);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.025), mats.brassPlaque);
    buckle.position.set(0, 0.055, 0.182);
    hatGroup.add(buckle);

    group.add(hatGroup);
  } else {
    // Cozy cranberry knitted-candy beanie + royal-icing pom-pom
    const beanieGroup = new THREE.Group();
    beanieGroup.position.set(0, 1.4, 0);
    beanieGroup.rotation.z = 0.14;

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      mats.sleighRed
    );
    cap.castShadow = true;
    beanieGroup.add(cap);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 18), mats.royalIcing);
    cuff.rotation.x = Math.PI * 0.5;
    cuff.position.y = 0.02;
    beanieGroup.add(cuff);

    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), mats.royalIcing);
    pom.position.y = 0.24;
    pom.castShadow = true;
    beanieGroup.add(pom);

    group.add(beanieGroup);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Places the Marshmallow Snowman Duo at (-5.2, 0, -8.0) facing SE toward the plaza.
 */
function buildSnowmanDuo(mats: VillageMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'marshmallowSnowmanDuo';
  group.position.set(-5.2, 0, -8.0);
  group.rotation.y = 0.55;

  // Soft baked radial contact shadow decal + sculpted shared snowdrift pillow
  const duoShadow = createContactShadowDecal(1.42, 1.15, 0.32);
  duoShadow.position.y = 0.008;
  group.add(duoShadow);

  const drift = buildSculptedSnowDriftPad(1.22, 0.96, 0.17, 219, mats);
  group.add(drift);

  const papa = buildMarshmallowSnowman(mats, 1.05, true);
  papa.position.set(-0.34, 0.04, 0);
  papa.rotation.y = 0.18;
  group.add(papa);

  const buddy = buildMarshmallowSnowman(mats, 0.72, false);
  buddy.position.set(0.45, 0.04, 0.16);
  buddy.rotation.y = -0.25;
  group.add(buddy);

  // Cute mini candy cane planted beside the duo
  const cane = createCandyCane(0.75, 0.036, mats.peppermintStripe);
  cane.position.set(0.86, 0.02, -0.18);
  cane.rotation.y = -0.5;
  cane.rotation.z = -0.1;
  group.add(cane);

  return group;
}

/**
 * Builds decorative curved pretzel-picket fence arcs & gumdrop clusters along open meadow edges
 * (r = 12.7..13.0) strictly between buildings so no walkway or porch is ever obstructed.
 */
function buildPretzelFencesAndClusters(mats: VillageMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'pretzelFences';

  const fenceArcs: Array<{ startA: number; endA: number; radius: number; pickets: number }> = [
    { startA: -0.07, endA: 0.21, radius: 12.8, pickets: 6 }, // East meadow (Chapel-Toyshop)
    { startA: 2.93, endA: 3.21, radius: 12.8, pickets: 6 }, // West meadow (Apothecary-Windmill)
    { startA: 0.86, endA: 1.12, radius: 12.75, pickets: 5 }, // SE meadow (Toyshop-Pond)
    { startA: 2.02, endA: 2.28, radius: 12.75, pickets: 5 }, // SW meadow (Pond-Apothecary)
    { startA: -0.92, endA: -0.68, radius: 12.9, pickets: 5 }, // NE meadow (Market-Chapel)
    { startA: -2.46, endA: -2.22, radius: 12.9, pickets: 5 } // NW meadow (Windmill-Snowman)
  ];

  const gumMats = [
    mats.gumdropRuby,
    mats.gumdropEmerald,
    mats.gumdropAmber,
    mats.gumdropPlum,
    mats.gumdropSky
  ];

  const picketGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.72, 8);
  const tipGeo = new THREE.ConeGeometry(0.06, 0.14, 8);
  const snowCapGeo = new THREE.SphereGeometry(0.068, 8, 6);

  for (let f = 0; f < fenceArcs.length; f++) {
    const arc = fenceArcs[f];
    const fenceGroup = new THREE.Group();
    const postPoints: THREE.Vector3[] = [];

    for (let i = 0; i < arc.pickets; i++) {
      const t = i / (arc.pickets - 1);
      const a = THREE.MathUtils.lerp(arc.startA, arc.endA, t);
      const px = Math.cos(a) * arc.radius;
      const pz = Math.sin(a) * arc.radius;
      postPoints.push(new THREE.Vector3(px, 0, pz));

      const isEnd = i === 0 || i === arc.pickets - 1;
      const hScale = isEnd ? 1.15 : 0.96 + (i % 2) * 0.06;

      const picket = new THREE.Mesh(picketGeo, mats.pretzelWood);
      picket.scale.set(isEnd ? 1.15 : 1, hScale, isEnd ? 1.15 : 1);
      picket.position.set(px, 0.36 * hScale, pz);
      picket.castShadow = true;
      picket.receiveShadow = true;
      fenceGroup.add(picket);

      if (isEnd) {
        const finial = createGumdrop(0.088, 0.12, gumMats[(f + i) % gumMats.length]);
        finial.position.set(px, 0.72 * hScale, pz);
        fenceGroup.add(finial);
      } else {
        const tip = new THREE.Mesh(tipGeo, mats.pretzelWood);
        tip.position.set(px, 0.72 * hScale + 0.07, pz);
        fenceGroup.add(tip);

        const cap = new THREE.Mesh(snowCapGeo, mats.royalIcing);
        cap.scale.set(1.05, 0.65, 1.05);
        cap.position.set(px, 0.72 * hScale + 0.12, pz);
        fenceGroup.add(cap);
      }
    }

    // Twin horizontal curved pretzel rails
    for (const railY of [0.24, 0.52]) {
      const pts = postPoints.map((p) => new THREE.Vector3(p.x, railY, p.z));
      const curve = new THREE.CatmullRomCurve3(pts);
      const railGeo = new THREE.TubeGeometry(curve, 20, 0.036, 7, false);
      const rail = new THREE.Mesh(railGeo, mats.pretzelWood);
      rail.castShadow = true;
      rail.receiveShadow = true;
      fenceGroup.add(rail);
    }

    // Tucked gumdrop trio & mini candy cane near the fence corner
    const endP = postPoints[0];
    const radialOut = new THREE.Vector2(endP.x, endP.z).normalize();
    for (let g = 0; g < 3; g++) {
      const drop = createGumdrop(
        0.13 + (g === 0 ? 0.04 : 0),
        0.16 + (g === 0 ? 0.05 : 0),
        gumMats[(f * 2 + g) % gumMats.length]
      );
      const offA = (g - 1) * 0.25;
      drop.position.set(
        endP.x + radialOut.x * 0.24 + Math.cos(offA) * 0.16 * g,
        0,
        endP.z + radialOut.y * 0.24 + Math.sin(offA) * 0.16 * g
      );
      fenceGroup.add(drop);
    }

    if (f % 2 === 0) {
      const miniCane = createCandyCane(0.66, 0.032, mats.peppermintStripe);
      const lastP = postPoints[postPoints.length - 1];
      miniCane.position.set(lastP.x * 1.015, 0, lastP.z * 1.015);
      miniCane.rotation.y = f * 1.1;
      miniCane.rotation.z = 0.08;
      fenceGroup.add(miniCane);
    }

    group.add(fenceGroup);
  }

  return group;
}

/**
 * Builds a charming hand-carved pretzel-wood village bench with wrought-chocolate legs,
 * scrolled armrests, a plush frosted powdered-snow cushion, and a baked contact shadow decal.
 */
function buildPretzelWoodBench(mats: VillageMaterials, seed: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'pretzelWoodBench';

  // Soft radial contact shadow grounding the bench on the snow/cobble edge
  const shadow = createContactShadowDecal(0.84, 0.52, 0.3);
  shadow.position.y = 0.008;
  group.add(shadow);

  const benchW = 1.24;
  const seatY = 0.36;

  // Wrought dark-chocolate side frames (4 legs + arched side braces + armrest scrolls)
  const legGeo = new THREE.CylinderGeometry(0.032, 0.038, seatY + 0.04, 8);
  const footGeo = new THREE.SphereGeometry(0.045, 7, 5);
  const armGeo = new THREE.TorusGeometry(0.085, 0.024, 6, 12, Math.PI * 1.15);

  for (const sx of [-benchW * 0.44, benchW * 0.44]) {
    for (const sz of [-0.18, 0.18]) {
      const leg = new THREE.Mesh(legGeo, mats.chocolateDark);
      leg.position.set(sx, seatY * 0.5, sz);
      leg.rotation.x = sz > 0 ? 0.08 : -0.08;
      leg.castShadow = true;
      leg.receiveShadow = true;
      group.add(leg);

      const foot = new THREE.Mesh(footGeo, mats.chocolateDark);
      foot.scale.set(1, 0.55, 1);
      foot.position.set(sx, 0.018, sz * 1.08);
      group.add(foot);
    }

    // Side stretcher bar
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.4), mats.chocolateDark);
    brace.position.set(sx, seatY - 0.02, 0);
    brace.castShadow = true;
    group.add(brace);

    // Gently reclined backrest stanchion
    const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.46, 8), mats.chocolateDark);
    stanchion.position.set(sx, seatY + 0.21, -0.2);
    stanchion.rotation.x = -0.2;
    stanchion.castShadow = true;
    group.add(stanchion);

    // Carved scrolled armrest
    const arm = new THREE.Mesh(armGeo, mats.chocolateDark);
    arm.position.set(sx, seatY + 0.14, 0.08);
    arm.rotation.y = Math.PI * 0.5;
    arm.castShadow = true;
    group.add(arm);

    const armTop = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.036, 0.32), mats.pretzelWood);
    armTop.position.set(sx, seatY + 0.2, -0.01);
    armTop.castShadow = true;
    group.add(armTop);
  }

  // 3 hand-carved pretzel-wood seat slats
  const slatGeo = new THREE.BoxGeometry(benchW, 0.044, 0.115);
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(slatGeo, mats.pretzelWood);
    slat.position.set(0, seatY + 0.02, -0.13 + i * 0.135);
    slat.castShadow = true;
    slat.receiveShadow = true;
    group.add(slat);
  }

  // 2 gently tilted pretzel-wood backrest slats with brass carriage rivets
  const backSlatGeo = new THREE.BoxGeometry(benchW + 0.04, 0.11, 0.04);
  const rivetGeo = new THREE.SphereGeometry(0.018, 6, 5);
  for (let i = 0; i < 2; i++) {
    const by = seatY + 0.22 + i * 0.16;
    const bz = -0.21 - i * 0.034;
    const backSlat = new THREE.Mesh(backSlatGeo, mats.pretzelWood);
    backSlat.position.set(0, by, bz);
    backSlat.rotation.x = -0.2;
    backSlat.castShadow = true;
    backSlat.receiveShadow = true;
    group.add(backSlat);

    for (const rx of [-benchW * 0.44, benchW * 0.44]) {
      const rivet = new THREE.Mesh(rivetGeo, mats.brassPlaque);
      rivet.position.set(rx, by, bz + 0.024);
      group.add(rivet);
    }
  }

  // Cozy sculpted frosted snow cushion resting naturally across the seat slats
  const snowSeat = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.11, benchW * 0.72, 6, 12),
    mats.powderedSnow
  );
  snowSeat.rotation.z = Math.PI * 0.5;
  snowSeat.scale.set(0.45, 1.0, 1.35);
  snowSeat.position.set((Math.sin(seed * 7.1) * 0.04), seatY + 0.055, 0.01);
  snowSeat.castShadow = true;
  snowSeat.receiveShadow = true;
  group.add(snowSeat);

  // Soft snow ribbon draped along the top backrest rail
  const backFrost = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.038, benchW * 0.84, 5, 10),
    mats.royalIcing
  );
  backFrost.rotation.z = Math.PI * 0.5;
  backFrost.scale.set(0.78, 1.0, 0.9);
  backFrost.position.set(0, seatY + 0.445, -0.25);
  backFrost.castShadow = true;
  group.add(backFrost);

  return group;
}

/**
 * Places 3 cozy hand-carved pretzel-wood village benches tucked beside the Sugar-Glass Pond
 * and village square, staying well clear of all delivery paths, porches, and streetlamps.
 */
function buildVillageBenches(mats: VillageMaterials): {
  group: THREE.Group;
  obstacles: ObstacleCircle[];
} {
  const group = new THREE.Group();
  group.name = 'villageBenches';

  const specs = [
    { id: 'bench-pond-east', x: 3.75, z: 6.25, rotY: -2.42, seed: 11 },
    { id: 'bench-pond-west', x: -3.85, z: 6.18, rotY: 2.38, seed: 23 },
    { id: 'bench-plaza-nw', x: -3.35, z: -5.35, rotY: 0.52, seed: 37 }
  ];

  const obstacles: ObstacleCircle[] = [];
  for (const s of specs) {
    const bench = buildPretzelWoodBench(mats, s.seed);
    const gy = getTerrainHeight(s.x, s.z);
    bench.position.set(s.x, gy, s.z);
    bench.rotation.y = s.rotY;
    group.add(bench);
    obstacles.push({ id: s.id, x: s.x, z: s.z, radius: 0.72 });
  }

  return { group, obstacles };
}

/**
 * Builds all handcrafted festive village candy props and returns their static obstacle circles.
 */
export function buildCandyProps(mats: VillageMaterials): CandyPropsResult {
  const group = new THREE.Group();
  group.name = 'candyProps';

  const glowTexture = createWarmGlowTexture();
  const halos: GlowHaloEntry[] = [];

  const { group: treeGroup, starMesh, treeLight } = buildCenterpieceTree(mats, glowTexture, halos);
  group.add(treeGroup);

  const forest = buildOuterPineForest(mats);
  group.add(forest);

  const { group: lampsGroup, accentLights } = buildPlazaStreetlamps(mats, glowTexture, halos);
  group.add(lampsGroup);

  const marketStall = buildCandyMarketStall(mats, glowTexture, halos);
  group.add(marketStall);

  const snowmanDuo = buildSnowmanDuo(mats);
  group.add(snowmanDuo);

  const fences = buildPretzelFencesAndClusters(mats);
  group.add(fences);

  const benches = buildVillageBenches(mats);
  group.add(benches.group);

  const obstacles: ObstacleCircle[] = [
    { id: 'center-tree', x: 0, z: 0, radius: 1.75 },
    { id: 'market-stall', x: 5.0, z: -8.2, radius: 1.35 },
    { id: 'snowman-duo', x: -5.2, z: -8.0, radius: 1.15 },
    ...benches.obstacles
  ];

  const starMat = starMesh.material as THREE.MeshStandardMaterial;

  const update = (elapsed: number, lampFactor: number): void => {
    // Gentle slow star shimmer & rotation
    starMesh.rotation.y = Math.sin(elapsed * 0.55) * 0.28;
    starMat.emissiveIntensity = 0.55 + lampFactor * 1.85 + Math.sin(elapsed * 2.6) * 0.16;

    // Modulate the 3 warm plaza accent point lights cleanly by mood
    treeLight.intensity = 0.18 + lampFactor * 1.95;
    for (let i = 0; i < accentLights.length; i++) {
      const flicker = 1 + Math.sin(elapsed * 3.1 + i * 2.2) * 0.04;
      accentLights[i].intensity = (0.12 + lampFactor * 1.35) * flicker;
    }

    // Update streetlamp & market halo sprites with cozy candlelight shimmer
    for (let i = 0; i < halos.length; i++) {
      const h = halos[i];
      const shimmer = 0.94 + Math.sin(elapsed * 2.9 + h.phase) * 0.06;
      const mat = h.sprite.material as THREE.SpriteMaterial;
      mat.opacity = h.baseOpacity * lampFactor * shimmer;
      h.sprite.scale.setScalar(h.baseScale * (0.85 + lampFactor * 0.25) * shimmer);
      h.sprite.visible = mat.opacity > 0.02;
    }
  };

  return {
    group,
    obstacles,
    glowTexture,
    update
  };
}
