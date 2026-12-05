import * as THREE from 'three';
import type {
  ChimneyAnchor,
  DeliveryTarget,
  LandmarkId,
  LandmarkInfo,
  ObstacleCircle,
  VillageMood
} from '../../types/village';
import type { VillageMaterials } from '../materials';
import {
  createContactShadowDecal,
  createGumdrop,
  createIcingBeadLine,
  createScallopedEaves
} from '../geometryHelpers';

export interface BuiltLandmark {
  info: LandmarkInfo;
  obstacles: ObstacleCircle[];
  deliveryTarget: DeliveryTarget;
  chimney?: ChimneyAnchor;
  update: (dt: number, elapsed: number, mood: VillageMood) => void;
  triggerReaction: () => void;
  setMoodGlow: (intensity: number) => void;
}

/**
 * Marks root and all descendant meshes with landmarkId for raycasting,
 * enables crisp shadow casting/receiving on structural meshes, and collects interactive meshes.
 */
export function finalizeLandmarkMeshes(
  root: THREE.Object3D,
  landmarkId: LandmarkId
): THREE.Object3D[] {
  const interactiveMeshes: THREE.Object3D[] = [];
  root.userData.landmarkId = landmarkId;

  root.traverse((obj) => {
    obj.userData.landmarkId = landmarkId;
    if (obj instanceof THREE.Mesh) {
      interactiveMeshes.push(obj);
      if (obj.userData.noShadow !== true) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    }
  });

  return interactiveMeshes;
}

/**
 * Deterministic lightweight hash for organic hand-piped placement jitter.
 */
export function hashUnit(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Builds a continuous, organically sculpted snowbank collar grounded flush at y = 0
 * around an elliptical or rectangular building footprint, paired with a baked radial
 * ambient-occlusion contact shadow decal underneath so every building sits weightily in the snow.
 */
export function createSnowFoundationSkirt(
  rx: number,
  rz: number,
  mats: VillageMaterials,
  seed: number,
  lobeCount = 20
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'snowFoundationSkirt';

  // 1. Baked soft radial dark-indigo-espresso contact shadow decal underneath the footprint
  const shadowDecal = createContactShadowDecal(rx * 1.3, rz * 1.3, 0.34);
  shadowDecal.position.y = 0.008;
  group.add(shadowDecal);

  // 2. Continuous organically sculpted snowbank collar (smooth S-curve drift cross-section)
  const radialSegs = Math.max(40, Math.min(64, lobeCount * 2 + 8));
  // Cross-section profile [radialFracFromInnerWall (0..1), heightFrac (0..1)]
  const profile: Array<[number, number]> = [
    [-0.22, 0.14], // Tucked cleanly inside gingerbread wall base
    [-0.04, 0.72], // Rising snowbank pressed against wall
    [0.14, 1.0],   // Plump pillowy snowdrift shoulder crest
    [0.34, 0.88],  // Soft rounded crown roll
    [0.56, 0.56],  // Graceful S-curve drift mid-slope
    [0.78, 0.24],  // Lower sweeping snow apron
    [0.94, 0.05],  // Soft toe transition
    [1.06, -0.02]  // Feathered seamlessly into the ground snow plane
  ];

  const profCount = profile.length;
  const cols = radialSegs + 1;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const phase1 = hashUnit(seed + 1.3) * Math.PI * 2;
  const phase2 = hashUnit(seed + 7.9) * Math.PI * 2;
  const phase3 = hashUnit(seed + 19.7) * Math.PI * 2;
  const windAng = hashUnit(seed + 31.1) * Math.PI * 2;
  const windCos = Math.cos(windAng);
  const windSin = Math.sin(windAng);

  // Subtle squircle softening so rectangular & octagonal buildings both get a snug snowbank hug
  const baseScale = Math.min(rx, rz);
  const baseDriftWidth = Math.max(0.42, Math.min(0.76, baseScale * 0.32));

  for (let pi = 0; pi < profCount; pi++) {
    const [rFrac, hFrac] = profile[pi];

    for (let ai = 0; ai < cols; ai++) {
      const u = ai / radialSegs;
      const angle = u * Math.PI * 2;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);

      // Gentle doorway clearance dip near local +Z (angle = PI/2) so front steps stay welcoming & crisp
      let doorDelta = angle - Math.PI * 0.5;
      while (doorDelta > Math.PI) doorDelta -= Math.PI * 2;
      while (doorDelta < -Math.PI) doorDelta += Math.PI * 2;
      const doorDip = Math.exp(-(doorDelta * doorDelta) / 0.16);

      // Multi-harmonic organic drift height (0.16..0.38) & width undulation
      const hWave =
        0.5 +
        0.24 * Math.sin(angle * 3 + phase1) +
        0.16 * Math.cos(angle * 5 + phase2) +
        0.1 * Math.sin(angle * 7 + phase3);
      const windDrift = 0.5 + 0.5 * (ca * windCos + sa * windSin);

      const rawHeight = 0.16 + hWave * 0.16 + windDrift * 0.06; // ~0.16 .. 0.38
      const driftHeight = THREE.MathUtils.lerp(rawHeight, 0.095, doorDip * 0.78);

      const wWave =
        0.84 +
        0.22 * Math.cos(angle * 3 + phase2) +
        0.14 * Math.sin(angle * 4 + phase1) +
        0.12 * windDrift;
      const driftWidth = baseDriftWidth * wWave * (1 - doorDip * 0.35);

      // Slightly squircle-blended base contour hugs rectangular & octagonal foundations tightly
      const superEllip = Math.pow(Math.pow(Math.abs(ca), 2.5) + Math.pow(Math.abs(sa), 2.5), -0.4);
      const contourBlend = THREE.MathUtils.lerp(1.0, superEllip, 0.42);

      const xBase = ca * rx * contourBlend;
      const zBase = sa * rz * contourBlend;
      const outX = ca * driftWidth * rFrac;
      const outZ = sa * driftWidth * rFrac;

      const vx = xBase + outX;
      const vz = zBase + outZ;
      const vy = hFrac >= 0 ? hFrac * driftHeight : hFrac;

      vertices.push(vx, vy, vz);
      uvs.push(vx * 0.24 + 0.5, vz * 0.24 + 0.5);
    }
  }

  for (let pi = 0; pi < profCount - 1; pi++) {
    for (let ai = 0; ai < radialSegs; ai++) {
      const a = pi * cols + ai;
      const b = a + 1;
      const c = (pi + 1) * cols + ai;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const driftGeo = new THREE.BufferGeometry();
  driftGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  driftGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  driftGeo.setIndex(indices);
  driftGeo.computeVertexNormals();

  const driftMesh = new THREE.Mesh(driftGeo, mats.powderedSnow);
  driftMesh.name = 'sculptedSnowbankCollar';
  driftMesh.castShadow = true;
  driftMesh.receiveShadow = true;
  group.add(driftMesh);

  return group;
}

export const createFoundationSnowSkirt = createSnowFoundationSkirt;

/**
 * Builds a recessed arched gingerbread door with piped royal-icing arch trim,
 * dark chocolate planks, brass/caramel knobs, and an optional festive wreath.
 * Faces +Z with bottom at y = 0 and back at z = 0.
 */
export function createArchedDoor(
  width: number,
  height: number,
  mats: VillageMaterials,
  options: {
    doubleDoor?: boolean;
    withWreath?: boolean;
    withStep?: boolean;
  } = {}
): THREE.Group {
  const { doubleDoor = false, withWreath = false, withStep = true } = options;
  const group = new THREE.Group();
  group.name = 'archedDoor';

  const w = Math.max(0.55, width);
  const h = Math.max(0.95, height);
  const archR = w * 0.5;
  const rectH = Math.max(0.2, h - archR);
  const frameThick = 0.085;
  const frameDepth = 0.12;

  // Inner door leaf shape
  const leafShape = new THREE.Shape();
  leafShape.moveTo(-archR, 0);
  leafShape.lineTo(archR, 0);
  leafShape.lineTo(archR, rectH);
  leafShape.absarc(0, rectH, archR, 0, Math.PI, false);
  leafShape.closePath();

  const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 18
  });
  const leafMesh = new THREE.Mesh(leafGeo, mats.chocolateDark);
  leafMesh.position.z = 0.01;
  group.add(leafMesh);

  // Outer toasted gingerbread arch casing
  const outerR = archR + frameThick;
  const frameShape = new THREE.Shape();
  frameShape.moveTo(-outerR, 0);
  frameShape.lineTo(outerR, 0);
  frameShape.lineTo(outerR, rectH);
  frameShape.absarc(0, rectH, outerR, 0, Math.PI, false);
  frameShape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-archR, 0);
  hole.lineTo(archR, 0);
  hole.lineTo(archR, rectH);
  hole.absarc(0, rectH, archR, 0, Math.PI, false);
  hole.closePath();
  frameShape.holes.push(hole);

  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth: frameDepth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 18
  });
  const frameMesh = new THREE.Mesh(frameGeo, mats.gingerbreadDark);
  group.add(frameMesh);

  // Piped royal-icing bead arch outline
  const beadR = 0.036;
  const bz = frameDepth + beadR * 0.65;
  const br = archR + frameThick * 0.56;
  const pts: THREE.Vector3[] = [
    new THREE.Vector3(-br, 0.04, bz),
    new THREE.Vector3(-br, rectH, bz)
  ];
  const archSegs = 12;
  for (let i = 1; i <= archSegs; i++) {
    const a = Math.PI - (i / archSegs) * Math.PI;
    pts.push(new THREE.Vector3(Math.cos(a) * br, rectH + Math.sin(a) * br, bz));
  }
  pts.push(new THREE.Vector3(br, 0.04, bz));
  group.add(createIcingBeadLine(pts, beadR, beadR * 1.65, mats.royalIcing));

  // Door leaf details: center seam or decorative piping + brass knobs
  if (doubleDoor) {
    const seam = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, h * 0.9, 0.03),
      mats.gingerbreadDark
    );
    seam.position.set(0, h * 0.45, 0.075);
    group.add(seam);

    const knobGeo = new THREE.SphereGeometry(0.036, 10, 8);
    const leftKnob = new THREE.Mesh(knobGeo, mats.brassPlaque);
    leftKnob.position.set(-0.085, h * 0.42, 0.095);
    group.add(leftKnob);

    const rightKnob = new THREE.Mesh(knobGeo, mats.brassPlaque);
    rightKnob.position.set(0.085, h * 0.42, 0.095);
    group.add(rightKnob);

    // Pair of tiny glowing arched fanlights on double doors
    const paneGeo = new THREE.CircleGeometry(w * 0.13, 14);
    const leftPane = new THREE.Mesh(paneGeo, mats.sugarGlassWindow);
    leftPane.position.set(-w * 0.21, rectH * 0.78, 0.078);
    leftPane.userData.noShadow = true;
    group.add(leftPane);

    const rightPane = new THREE.Mesh(paneGeo, mats.sugarGlassWindow);
    rightPane.position.set(w * 0.21, rectH * 0.78, 0.078);
    rightPane.userData.noShadow = true;
    group.add(rightPane);
  } else {
    // Horizontal pretzel strap hinges & single brass handle
    const strapGeo = new THREE.BoxGeometry(w * 0.56, 0.038, 0.022);
    const topStrap = new THREE.Mesh(strapGeo, mats.brassPlaque);
    topStrap.position.set(-w * 0.14, h * 0.58, 0.078);
    group.add(topStrap);

    const botStrap = new THREE.Mesh(strapGeo, mats.brassPlaque);
    botStrap.position.set(-w * 0.14, h * 0.24, 0.078);
    group.add(botStrap);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), mats.brassPlaque);
    knob.position.set(w * 0.28, h * 0.42, 0.095);
    group.add(knob);
  }

  if (withWreath) {
    const wreath = createFestiveWreath(Math.min(0.24, w * 0.26), mats);
    wreath.position.set(0, rectH * 0.74, 0.095);
    group.add(wreath);
  }

  if (withStep) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.36, 0.12, 0.38),
      mats.waferCobble
    );
    step.position.set(0, 0.06, 0.22);
    group.add(step);

    const stepFrost = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.4, 0.035, 0.4),
      mats.royalIcing
    );
    stepFrost.position.set(0, 0.125, 0.22);
    group.add(stepFrost);
  }

  return group;
}

/**
 * Builds a frosted evergreen wreath accented with ruby gumdrops and a caramel bow.
 */
export function createFestiveWreath(radius: number, mats: VillageMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'festiveWreath';

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius, radius * 0.28, 10, 22),
    mats.frostedPine
  );
  group.add(ring);

  // Frosting dots & jewel berries around wreath
  const berryCount = 7;
  for (let i = 0; i < berryCount; i++) {
    const a = (i / berryCount) * Math.PI * 2;
    const mat = i % 2 === 0 ? mats.gumdropRuby : mats.royalIcing;
    const berry = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.16, 8, 6), mat);
    berry.position.set(Math.cos(a) * radius, Math.sin(a) * radius, radius * 0.22);
    group.add(berry);
  }

  // Piped crimson bow at bottom
  const bowLeft = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.24, 8, 6),
    mats.sleighRed
  );
  bowLeft.scale.set(1.2, 0.72, 0.6);
  bowLeft.position.set(-radius * 0.24, -radius * 0.95, radius * 0.22);
  bowLeft.rotation.z = 0.28;
  group.add(bowLeft);

  const bowRight = bowLeft.clone();
  bowRight.position.x = radius * 0.24;
  bowRight.rotation.z = -0.28;
  group.add(bowRight);

  return group;
}

/**
 * Builds a warm hanging or post-mounted alpine confectioner's lantern.
 */
export function createVillageLantern(
  mats: VillageMaterials,
  scale = 1,
  glowMatOverride?: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'villageLantern';

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085 * scale, 0.068 * scale, 0.2 * scale, 6),
    glowMatOverride ?? mats.lanternGlow
  );
  core.userData.noShadow = true;
  group.add(core);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.13 * scale, 0.12 * scale, 6),
    mats.chocolateDark
  );
  cap.position.y = 0.145 * scale;
  group.add(cap);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08 * scale, 0.055 * scale, 0.05 * scale, 6),
    mats.chocolateDark
  );
  base.position.y = -0.115 * scale;
  group.add(base);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.032 * scale, 0.009 * scale, 6, 12),
    mats.brassPlaque
  );
  ring.position.y = 0.22 * scale;
  group.add(ring);

  return group;
}

/**
 * Builds a striped confectioner's shop awning with scalloped icing valance.
 * Top back edge sits at y = 0, z = 0; slopes forward (+Z) and downward (-Y).
 */
export function createShopAwning(
  width: number,
  depth: number,
  drop: number,
  mats: VillageMaterials
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'shopAwning';

  const slopeLen = Math.hypot(depth, drop);
  const tilt = Math.atan2(drop, depth);

  const canopyGeo = new THREE.BoxGeometry(width, 0.055, slopeLen);
  const canopy = new THREE.Mesh(canopyGeo, mats.peppermintStripe);
  canopy.position.set(0, -drop * 0.5, depth * 0.5);
  canopy.rotation.x = tilt;
  group.add(canopy);

  // Side triangular cheek flaps
  const flapShape = new THREE.Shape();
  flapShape.moveTo(0, 0);
  flapShape.lineTo(depth, -drop);
  flapShape.lineTo(0, -drop);
  flapShape.closePath();
  const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
    depth: 0.024,
    bevelEnabled: false
  });
  flapGeo.rotateY(-Math.PI * 0.5);

  const leftFlap = new THREE.Mesh(flapGeo, mats.sleighRed);
  leftFlap.position.set(-width * 0.5 + 0.025, 0, 0);
  group.add(leftFlap);

  const rightFlap = new THREE.Mesh(flapGeo, mats.sleighRed);
  rightFlap.position.set(width * 0.5, 0, 0);
  group.add(rightFlap);

  // Scalloped royal-icing snow lip along front edge
  const valance = createScallopedEaves(width + 0.04, 0.058, mats.royalIcing);
  valance.position.set(0, -drop - 0.015, depth);
  group.add(valance);

  // Subtle snow dusting along top hinge
  const hingeFrost = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.036, Math.max(0.05, width - 0.06), 4, 8),
    mats.royalIcing
  );
  hingeFrost.rotation.z = Math.PI * 0.5;
  hingeFrost.position.set(0, 0.025, 0.03);
  group.add(hingeFrost);

  return group;
}

/**
 * Builds a stone-wafer chimney grounded at local y = 0 up to y = height,
 * crowned with a flared toasted rim, melted royal-icing snow collar, and recessed flue.
 */
export function createWaferChimney(
  width: number,
  depth: number,
  height: number,
  mats: VillageMaterials,
  options: { crooked?: boolean } = {}
): { group: THREE.Group; flueAnchor: THREE.Object3D } {
  const { crooked = false } = options;
  const group = new THREE.Group();
  group.name = 'waferChimney';

  const lowerH = height * 0.58;
  const upperH = height * 0.42;

  const lowerShaft = new THREE.Mesh(
    new THREE.BoxGeometry(width, lowerH, depth),
    mats.waferCobble
  );
  lowerShaft.position.y = lowerH * 0.5;
  group.add(lowerShaft);

  const upperPivot = new THREE.Group();
  upperPivot.position.y = lowerH;
  if (crooked) {
    upperPivot.rotation.z = 0.095;
    upperPivot.rotation.x = -0.05;
  }
  group.add(upperPivot);

  const upperShaft = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.94, upperH, depth * 0.94),
    mats.waferCobble
  );
  upperShaft.position.y = upperH * 0.5;
  upperPivot.add(upperShaft);

  // Corner piped mortar beads along chimney edges
  const hx = width * 0.49;
  const hz = depth * 0.49;
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.18, 0.14, depth * 1.18),
    mats.gingerbreadDark
  );
  crown.position.y = upperH + 0.05;
  upperPivot.add(crown);

  // Fluffy royal-icing snow collar rim
  const snowPts = [
    new THREE.Vector3(-hx * 1.18, upperH + 0.13, -hz * 1.18),
    new THREE.Vector3(hx * 1.18, upperH + 0.13, -hz * 1.18),
    new THREE.Vector3(hx * 1.18, upperH + 0.13, hz * 1.18),
    new THREE.Vector3(-hx * 1.18, upperH + 0.13, hz * 1.18),
    new THREE.Vector3(-hx * 1.18, upperH + 0.13, -hz * 1.18)
  ];
  upperPivot.add(createIcingBeadLine(snowPts, 0.06, 0.095, mats.royalIcing));

  // Dark recessed chimney flue opening
  const flueVoid = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.64, 0.04, depth * 0.64),
    mats.chocolateDark
  );
  flueVoid.position.y = upperH + 0.125;
  upperPivot.add(flueVoid);

  const flueAnchor = new THREE.Object3D();
  flueAnchor.name = 'chimneyFlueAnchor';
  flueAnchor.position.set(0, upperH + 0.18, 0);
  upperPivot.add(flueAnchor);

  return { group, flueAnchor };
}

/**
 * Builds a complete pitched overhanging gabled roof with ridge along either the X or Z axis,
 * thick gingerbread biscuit roof panels, triangular gable infill walls, snow blanket,
 * scalloped royal-icing eaves, piped gable rake beads, and optional jewel gumdrops along the ridge.
 */
export function createGableRoofAssembly(options: {
  spanWidth: number;
  ridgeLength: number;
  ridgeHeight: number;
  eaveOverhang?: number;
  ridgeOverhang?: number;
  ridgeAlongX?: boolean;
  withRidgeGumdrops?: boolean;
  mats: VillageMaterials;
}): THREE.Group {
  const {
    spanWidth,
    ridgeLength,
    ridgeHeight,
    eaveOverhang = 0.28,
    ridgeOverhang = 0.24,
    ridgeAlongX = false,
    withRidgeGumdrops = true,
    mats
  } = options;

  const group = new THREE.Group();
  group.name = 'gableRoofAssembly';

  // Build in canonical orientation where ridge runs along Z and gable triangles face ±Z;
  // rotate 90deg around Y if ridgeAlongX is requested.
  const inner = new THREE.Group();
  if (ridgeAlongX) {
    inner.rotation.y = Math.PI * 0.5;
  }
  group.add(inner);

  const halfSpan = spanWidth * 0.5;
  const fullHalfSpan = halfSpan + eaveOverhang;
  const totalLen = ridgeLength + ridgeOverhang * 2;
  const roofAngle = Math.atan2(ridgeHeight, halfSpan);
  const slopeLen = fullHalfSpan / Math.cos(roofAngle) + 0.08;
  const dropAtEave = Math.tan(roofAngle) * eaveOverhang;
  const roofThick = 0.11;

  // Triangular gingerbread gable wall infills (front + back)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-halfSpan, 0);
  gableShape.lineTo(halfSpan, 0);
  gableShape.lineTo(0, ridgeHeight);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: ridgeLength,
    bevelEnabled: false
  });
  gableGeo.translate(0, 0, -ridgeLength * 0.5);
  const gableWalls = new THREE.Mesh(gableGeo, mats.gingerbreadWall);
  inner.add(gableWalls);

  // Left & Right roof biscuit slopes
  const panelGeo = new THREE.BoxGeometry(slopeLen, roofThick, totalLen);
  const midX = (fullHalfSpan * 0.5);
  const midY = (ridgeHeight - dropAtEave) * 0.5 + 0.04;

  const leftSlope = new THREE.Mesh(panelGeo, mats.gingerbreadRoof);
  leftSlope.position.set(-midX, midY, 0);
  leftSlope.rotation.z = roofAngle;
  inner.add(leftSlope);

  const rightSlope = new THREE.Mesh(panelGeo, mats.gingerbreadRoof);
  rightSlope.position.set(midX, midY, 0);
  rightSlope.rotation.z = -roofAngle;
  inner.add(rightSlope);

  // Soft snow frosting blanket draped cleanly along roof normal over upper 86% of each slope
  const snowLen = slopeLen * 0.86;
  const snowGeo = new THREE.BoxGeometry(snowLen, 0.075, totalLen * 0.96);
  const snowOffsetAlong = (slopeLen - snowLen) * 0.38;
  const normalOffset = roofThick * 0.5 + 0.028;
  const sx = midX - Math.cos(roofAngle) * snowOffsetAlong + Math.sin(roofAngle) * normalOffset;
  const sy = midY + Math.sin(roofAngle) * snowOffsetAlong + Math.cos(roofAngle) * normalOffset;

  const leftSnow = new THREE.Mesh(snowGeo, mats.powderedSnow);
  leftSnow.position.set(-sx, sy, 0);
  leftSnow.rotation.z = roofAngle;
  inner.add(leftSnow);

  const rightSnow = new THREE.Mesh(snowGeo, mats.powderedSnow);
  rightSnow.position.set(sx, sy, 0);
  rightSnow.rotation.z = -roofAngle;
  inner.add(rightSnow);

  // Royal-icing ridge roll sealing the roof peak
  const ridgeCap = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.085, Math.max(0.1, totalLen - 0.08), 6, 12),
    mats.royalIcing
  );
  ridgeCap.rotation.x = Math.PI * 0.5;
  ridgeCap.position.set(0, ridgeHeight + 0.11, 0);
  inner.add(ridgeCap);

  // Scalloped royal-icing eaves along both lower roof edges
  const leftEaves = createScallopedEaves(totalLen, 0.078, mats.royalIcing);
  leftEaves.rotation.y = Math.PI * 0.5;
  leftEaves.position.set(-fullHalfSpan - 0.02, -dropAtEave + 0.02, 0);
  inner.add(leftEaves);

  const rightEaves = createScallopedEaves(totalLen, 0.078, mats.royalIcing);
  rightEaves.rotation.y = Math.PI * 0.5;
  rightEaves.position.set(fullHalfSpan + 0.02, -dropAtEave + 0.02, 0);
  inner.add(rightEaves);

  // Hand-piped royal-icing bead trim along front & back gable rakes
  const rakeZ = totalLen * 0.5 + 0.02;
  const frontRakePts = [
    new THREE.Vector3(-fullHalfSpan, -dropAtEave + 0.04, rakeZ),
    new THREE.Vector3(0, ridgeHeight + 0.1, rakeZ),
    new THREE.Vector3(fullHalfSpan, -dropAtEave + 0.04, rakeZ)
  ];
  inner.add(createIcingBeadLine(frontRakePts, 0.046, 0.08, mats.royalIcing));

  const backRakePts = [
    new THREE.Vector3(-fullHalfSpan, -dropAtEave + 0.04, -rakeZ),
    new THREE.Vector3(0, ridgeHeight + 0.1, -rakeZ),
    new THREE.Vector3(fullHalfSpan, -dropAtEave + 0.04, -rakeZ)
  ];
  inner.add(createIcingBeadLine(backRakePts, 0.046, 0.08, mats.royalIcing));

  // Optional alternating jewel gumdrops perched along the frosted ridge
  if (withRidgeGumdrops) {
    const gumMats = [
      mats.gumdropRuby,
      mats.gumdropEmerald,
      mats.gumdropAmber,
      mats.gumdropPlum,
      mats.gumdropSky
    ];
    const count = Math.max(3, Math.floor(totalLen / 0.58));
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const gz = -totalLen * 0.42 + t * totalLen * 0.84;
      const drop = createGumdrop(0.088, 0.115, gumMats[i % gumMats.length]);
      drop.position.set(0, ridgeHeight + 0.16, gz);
      inner.add(drop);
    }
  }

  return group;
}

/**
 * Helper: builds a small glowing spun-caramel 5-pointed star finial.
 */
export function createCaramelStar(
  radius: number,
  material: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  const spikes = 5;
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? radius : radius * 0.44;
    const ang = (i / (spikes * 2)) * Math.PI * 2 - Math.PI * 0.5;
    const x = Math.cos(ang) * rad;
    const y = Math.sin(ang) * rad;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: radius * 0.34,
    bevelEnabled: true,
    bevelThickness: radius * 0.09,
    bevelSize: radius * 0.07,
    bevelSegments: 2
  });
  geo.center();
  return new THREE.Mesh(geo, material);
}
