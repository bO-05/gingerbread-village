import * as THREE from 'three';
import type { VillageMaterials } from '../materials';

export interface PlatterTerrainResult {
  group: THREE.Group;
  snowSurface: THREE.Mesh;
  getTerrainHeight: (x: number, z: number) => number;
  setPlaqueText: (text: string) => void;
}

const DEFAULT_PLAQUE_TEXT = 'ALPENGLOW VILLAGE · 2026';

const POND_CENTER_Z = 8.6;
const POND_RX = 3.95;
const POND_RZ = 2.45;
const SNOW_RADIUS = 18.12;
const INNER_MEADOW_END = 13.45;
const TRACK_OUTER_FLAT = 14.88;

// Flat clearance zones inside the village core so buildings, porches, lanes, benches & props sit cleanly at y = 0
const FLAT_ZONES: Array<{ x: number; z: number; rInner: number; rOuter: number }> = [
  { x: 0, z: 0, rInner: 6.1, rOuter: 7.4 },          // Organic village square & porches
  { x: 0, z: -8.8, rInner: 3.6, rOuter: 4.8 },       // Zuckerhaus Bakery
  { x: -9.2, z: -3.8, rInner: 3.0, rOuter: 4.2 },    // Pfefferminz Windmill
  { x: 9.2, z: -3.8, rInner: 3.1, rOuter: 4.3 },     // St. Cinnamon Chapel
  { x: -8.8, z: 5.2, rInner: 2.9, rOuter: 4.1 },     // Peppermint Apothecary
  { x: 8.8, z: 5.2, rInner: 2.9, rOuter: 4.1 },      // Nutcracker Toyshop
  { x: -6.0, z: -2.2, rInner: 1.5, rOuter: 2.5 },    // Windmill cobblestone lane
  { x: 6.0, z: -2.2, rInner: 1.5, rOuter: 2.5 },     // Chapel cobblestone lane
  { x: -6.0, z: 3.5, rInner: 1.5, rOuter: 2.5 },     // Apothecary cobblestone lane
  { x: 6.0, z: 3.5, rInner: 1.5, rOuter: 2.5 },      // Toyshop cobblestone lane
  { x: 5.0, z: -8.2, rInner: 1.9, rOuter: 3.0 },     // Candy Market Stall
  { x: -5.2, z: -8.0, rInner: 1.7, rOuter: 2.8 },    // Snowman Duo
  { x: 3.75, z: 6.25, rInner: 1.2, rOuter: 2.1 },    // East Pond Bench
  { x: -3.85, z: 6.18, rInner: 1.2, rOuter: 2.1 },   // West Pond Bench
  { x: -3.35, z: -5.35, rInner: 1.2, rOuter: 2.1 }   // NW Plaza Bench
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function seededUnit(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Organic asymmetric inner boundary of the alpine village cobblestone square (r ≈ 2.68..3.32).
 */
function getSquareInnerRadius(angle: number): number {
  return (
    2.96 +
    0.22 * Math.sin(angle * 2.0 + 0.55) +
    0.13 * Math.cos(angle * 3.0 - 0.8) +
    0.07 * Math.sin(angle * 5.0 + 1.4)
  );
}

/**
 * Organic asymmetric outer boundary of the alpine village cobblestone square (r ≈ 4.92..5.82).
 * Gently swells toward the Bakery (north) and Sugar-Glass Pond (south), softly pinched on flanks.
 */
function getSquareOuterRadius(angle: number): number {
  return (
    5.36 +
    0.28 * Math.sin(angle * 2.0 - 1.35) +
    0.17 * Math.cos(angle * 3.0 + 0.45) +
    0.1 * Math.sin(angle * 4.0 + 2.1) -
    0.06 * Math.cos(angle * 5.0 - 0.7)
  );
}

/**
 * Computes the subtle organic snow micro-drift swelling (0.06..0.18) in quiet open snow corners
 * between buildings while keeping roads, porches, buildings, pond, and train bed level at y = 0.
 */
function getInnerMicroDriftHeight(x: number, z: number, r: number): number {
  if (r <= 6.15 || r >= INNER_MEADOW_END) {
    return 0.0;
  }

  // Smooth fade-out approaching the train corridor (r = 12.2..13.45)
  const outerFade = 1.0 - smoothstep(11.9, INNER_MEADOW_END, r);
  if (outerFade <= 0.001) return 0.0;

  // Mask out all flat clearance zones (square, buildings, stalls, benches)
  let mask = outerFade;
  for (let i = 0; i < FLAT_ZONES.length; i++) {
    const fz = FLAT_ZONES[i];
    const d = Math.hypot(x - fz.x, z - fz.z);
    if (d <= fz.rInner) return 0.0;
    if (d < fz.rOuter) {
      mask *= smoothstep(fz.rInner, fz.rOuter, d);
    }
  }

  // Mask out pond shoreline halo
  const pEx = x / (POND_RX + 1.35);
  const pEz = (z - POND_CENTER_Z) / (POND_RZ + 1.35);
  const pDist = Math.hypot(pEx, pEz);
  if (pDist < 1.18) {
    mask *= smoothstep(0.95, 1.18, pDist);
  }

  if (mask <= 0.001) return 0.0;

  // Gentle wind-sculpted snow meadow swells (0.06..0.18)
  const n1 = 0.5 + 0.5 * Math.sin(x * 0.42 + z * 0.27 + 0.6);
  const n2 = 0.5 + 0.5 * Math.cos(x * 0.26 - z * 0.46 + 1.7);
  const n3 = 0.5 + 0.5 * Math.sin((x - z) * 0.58 - 0.9);
  const hill = n1 * 0.48 + n2 * 0.34 + n3 * 0.18;

  return mask * (0.055 + hill * 0.125);
}

/**
 * Evaluates the exact sculpted powdered-sugar terrain elevation at world (x, z).
 * - Smooth recessed basin (-0.34) under the Sugar-Glass Pond
 * - Level walkable lanes, organic square, building footprints & porches at Y = 0.0
 * - Subtle organic snow micro-drifts (0.06..0.18) in quiet snow meadows between houses
 * - Crisp level corridor around r = 14.3 for the Gingerbread Express track
 * - Lush undulating outer alpine snowdrifts rising 0.7..1.25 along the forest edge (r = 15.0..17.5),
 *   rolling smoothly down into the turned walnut rim at r = 18.12
 */
export function getTerrainHeight(x: number, z: number): number {
  const ex = x / POND_RX;
  const ez = (z - POND_CENTER_Z) / POND_RZ;
  const pondEllipSq = ex * ex + ez * ez;

  if (pondEllipSq < 1.0) {
    const basinT = smoothstep(1.0, 0.62, pondEllipSq);
    return -0.34 * basinT;
  }

  const r = Math.hypot(x, z);
  if (r <= INNER_MEADOW_END) {
    return getInnerMicroDriftHeight(x, z, r);
  }

  // Keep the perimeter train corridor (r ~ 14.3) crisp and level so rails & sleepers never sink
  if (r <= TRACK_OUTER_FLAT) {
    return 0.0;
  }

  const angle = Math.atan2(z, x);
  // Multi-harmonic wind-sculpted alpine perimeter snowdrifts (0.72 .. 1.24)
  const driftWave =
    0.5 +
    0.24 * Math.sin(angle * 3.0 + 0.72) +
    0.16 * Math.cos(angle * 5.0 - 1.15) +
    0.12 * Math.sin(angle * 7.0 + 2.15) +
    0.07 * Math.cos(angle * 11.0 + 0.4);

  // Subtle lower snowbank dip right behind the south (+Z, angle = PI/2) viewing window
  let southDelta = angle - Math.PI * 0.5;
  while (southDelta > Math.PI) southDelta -= Math.PI * 2;
  while (southDelta < -Math.PI) southDelta += Math.PI * 2;
  const southWindowDip = 1.0 - 0.34 * Math.exp(-(southDelta * southDelta) / 0.14);

  const bankPeak = (0.72 + driftWave * 0.54) * southWindowDip;

  // Rise smoothly from outer edge of track bed (14.88) to lush drift crest (~17.0)
  const rise = smoothstep(TRACK_OUTER_FLAT, 16.95, r);
  // Secondary gentle cross-ridge ripple across the snowbank shoulder
  const ridgeRipple = Math.sin((r - 15.0) * 2.1 + angle * 4.0) * 0.055 * rise;
  // Pillow rollover tucking cleanly behind the walnut platter rim lip (y ~ 0.21 at r = 18.12)
  const rimTuck = smoothstep(17.28, SNOW_RADIUS, r);

  const moundHeight = rise * bankPeak + ridgeRipple;
  return THREE.MathUtils.lerp(moundHeight, 0.21, rimTuck);
}

/**
 * Checks whether (x, z) lies inside the Sugar-Glass Pond exclusion ellipse.
 */
export function isInsidePondEllipse(x: number, z: number, pad = 0): boolean {
  const ex = x / (POND_RX + pad);
  const ez = (z - POND_CENTER_Z) / (POND_RZ + pad);
  return ex * ex + ez * ez <= 1.0;
}

/**
 * Evaluates whether (x, z) rests on the raised organic cobblestone square so decorations ground cleanly.
 */
export function isOnPlazaCobble(x: number, z: number): boolean {
  const r = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  return r >= getSquareInnerRadius(ang) - 0.05 && r <= getSquareOuterRadius(ang) + 0.05;
}

/**
 * Builds the turned dark-walnut diorama pastry platter via high-segment LatheGeometry,
 * including a recessed foot, ogee cove molding, rounded beveled rim, solid dish floor,
 * inlaid brushed-brass rim accent rings, and live-editable engraved brass nameplate.
 */
function buildWalnutPlatter(mats: VillageMaterials): {
  group: THREE.Group;
  setPlaqueText: (text: string) => void;
} {
  const group = new THREE.Group();
  group.name = 'walnutPlatter';

  const profile: Array<[number, number]> = [
    [0.0, -1.8],
    [15.6, -1.8],
    [16.25, -1.78],
    [16.8, -1.66],
    [17.35, -1.48],
    [18.15, -1.28],
    [18.88, -1.02],
    [19.42, -0.68],
    [19.62, -0.34],
    [19.64, -0.02],
    [19.58, 0.22],
    [19.42, 0.36],
    [19.16, 0.43],
    [18.82, 0.41],
    [18.52, 0.34],
    [18.24, 0.26],
    [18.02, 0.12],
    [17.85, -0.15],
    [17.2, -0.36],
    [0.0, -0.45]
  ];

  const lathePts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(lathePts, 108);
  geo.computeVertexNormals();

  const platterMesh = new THREE.Mesh(geo, mats.walnutPlatter);
  platterMesh.receiveShadow = true;
  platterMesh.castShadow = true;
  group.add(platterMesh);

  // Subtle inlaid brushed-brass trim ring nestled along the upper walnut rim crown
  const brassRingGeo = new THREE.TorusGeometry(19.26, 0.036, 10, 128);
  brassRingGeo.rotateX(Math.PI * 0.5);
  const brassRing = new THREE.Mesh(brassRingGeo, mats.brassPlaque);
  brassRing.position.y = 0.405;
  brassRing.receiveShadow = true;
  group.add(brassRing);

  // Lower brass plinth accent ring above the turned foot
  const lowerTrimGeo = new THREE.TorusGeometry(17.15, 0.028, 8, 108);
  lowerTrimGeo.rotateX(Math.PI * 0.5);
  const lowerTrim = new THREE.Mesh(lowerTrimGeo, mats.brassPlaque);
  lowerTrim.position.y = -1.56;
  group.add(lowerTrim);

  // Live-editable engraved brushed-brass nameplate mounted on the front south (+Z) bevel
  const plaque = buildBrassNameplate(mats);
  group.add(plaque.group);

  return { group, setPlaqueText: plaque.setPlaqueText };
}

/**
 * Generates a curved brushed-brass nameplate on the +Z south walnut rim with a live `setPlaqueText`
 * redraw API (clamped to 32 chars, uppercase engraved serif lettering, default "ALPENGLOW VILLAGE · 2026").
 */
function buildBrassNameplate(mats: VillageMaterials): {
  group: THREE.Group;
  setPlaqueText: (text: string) => void;
} {
  const group = new THREE.Group();
  group.name = 'brassNameplate';

  const width = 1024;
  const height = 192;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const ctx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d');

  const plaqueTex = new THREE.CanvasTexture(albedoCanvas);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  plaqueTex.anisotropy = 8;

  const plaqueBump = new THREE.CanvasTexture(bumpCanvas);
  plaqueBump.anisotropy = 4;

  const renderPlaque = (rawText: string): void => {
    if (!ctx || !bCtx) return;

    const cleaned = rawText.replace(/\s+/g, ' ').trim().slice(0, 32).toUpperCase();
    const label = cleaned.length > 0 ? cleaned : DEFAULT_PLAQUE_TEXT;

    // Rich brushed brass metallic base gradient
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#c89c45');
    grad.addColorStop(0.28, '#e3be68');
    grad.addColorStop(0.55, '#c99c43');
    grad.addColorStop(0.82, '#e8c775');
    grad.addColorStop(1, '#b68934');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    bCtx.fillStyle = '#d8d8d8';
    bCtx.fillRect(0, 0, width, height);

    // Fine horizontal brushed-metal hairline sheen
    for (let y = 0; y < height; y += 2) {
      const alpha = 0.03 + ((Math.sin(y * 1.7) + 1) * 0.5) * 0.04;
      ctx.fillStyle =
        y % 4 === 0
          ? `rgba(255,244,205,${alpha.toFixed(3)})`
          : `rgba(82,52,14,${alpha.toFixed(3)})`;
      ctx.fillRect(0, y, width, 1);
    }

    // Outer double engraved Victorian border
    const drawFrame = (c: CanvasRenderingContext2D, stroke: string, lw: number, inset: number) => {
      c.strokeStyle = stroke;
      c.lineWidth = lw;
      c.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
    };
    drawFrame(ctx, '#4f330d', 5, 14);
    drawFrame(ctx, 'rgba(255, 240, 185, 0.5)', 2, 19);
    drawFrame(ctx, '#5c3c11', 2.5, 28);

    drawFrame(bCtx, '#303030', 6, 14);
    drawFrame(bCtx, '#484848', 3, 28);

    // Corner filigree diamonds
    const corners: Array<[number, number]> = [
      [52, 52],
      [width - 52, 52],
      [52, height - 52],
      [width - 52, height - 52]
    ];
    for (const [cx, cy] of corners) {
      for (const target of [ctx, bCtx]) {
        target.save();
        target.translate(cx, cy);
        target.rotate(Math.PI * 0.25);
        target.fillStyle = target === ctx ? '#52340d' : '#2a2a2a';
        target.fillRect(-7, -7, 14, 14);
        target.restore();
      }
    }

    // Auto-fit serif font size cleanly inside the filigree frame
    let fontSize = label.length > 24 ? 42 : 50;
    const maxTextWidth = width - 168;
    const makeFont = (px: number) => `600 ${px}px "Fraunces", "Georgia", "Times New Roman", serif`;
    ctx.font = makeFont(fontSize);
    while (fontSize > 28 && ctx.measureText(label).width > maxTextWidth) {
      fontSize -= 2;
      ctx.font = makeFont(fontSize);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Subtle lower highlight edge for chiselled bevel depth
    ctx.fillStyle = 'rgba(255, 244, 198, 0.55)';
    ctx.fillText(label, width * 0.5, height * 0.52 + 2.5);

    // Deep dark-bronze etched ink
    ctx.fillStyle = '#331d07';
    ctx.fillText(label, width * 0.5, height * 0.52);

    bCtx.font = makeFont(fontSize);
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    bCtx.fillStyle = '#181818';
    bCtx.fillText(label, width * 0.5, height * 0.52);

    plaqueTex.needsUpdate = true;
    plaqueBump.needsUpdate = true;
  };

  renderPlaque(DEFAULT_PLAQUE_TEXT);

  const faceMat = new THREE.MeshStandardMaterial({
    name: 'brassNameplateFace',
    map: plaqueTex,
    bumpMap: plaqueBump,
    bumpScale: 0.02,
    roughness: 0.34,
    metalness: 0.56,
    emissive: new THREE.Color('#6b4b1a'),
    emissiveIntensity: 0.26
  });

  // Curved museum-beveled brass plaque angled upward (~30deg) along the south (+Z) walnut rim
  const arcSpan = 0.33;
  const plaqueH = 0.94;
  const centerY = -0.08;
  const rTop = 19.56;
  const rBottom = 20.08;
  const rBackTop = 19.5;
  const rBackBottom = 20.02;

  const faceGeo = new THREE.CylinderGeometry(
    rTop,
    rBottom,
    plaqueH,
    36,
    1,
    true,
    -arcSpan * 0.5,
    arcSpan
  );
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.y = centerY;
  group.add(faceMesh);

  const bezelGeo = new THREE.CylinderGeometry(
    rBackTop,
    rBackBottom,
    plaqueH + 0.1,
    36,
    1,
    true,
    -(arcSpan * 0.5 + 0.008),
    arcSpan + 0.016
  );
  const bezelMesh = new THREE.Mesh(bezelGeo, mats.brassPlaque);
  bezelMesh.position.y = centerY;
  group.add(bezelMesh);

  for (const dy of [plaqueH * 0.5 + 0.02, -(plaqueH * 0.5 + 0.02)]) {
    const segCount = 24;
    const pts: THREE.Vector3[] = [];
    const rEdge = dy > 0 ? rTop - 0.01 : rBottom + 0.01;
    for (let i = 0; i <= segCount; i++) {
      const a = -arcSpan * 0.5 - 0.006 + (i / segCount) * (arcSpan + 0.012);
      pts.push(new THREE.Vector3(Math.sin(a) * rEdge, centerY + dy, Math.cos(a) * rEdge));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const barGeo = new THREE.TubeGeometry(curve, 24, 0.036, 8, false);
    const barMesh = new THREE.Mesh(barGeo, mats.brassPlaque);
    group.add(barMesh);
  }

  const rivetGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const rivetAngles = [-arcSpan * 0.44, arcSpan * 0.44];
  const rivetFracs = [0.16, 0.84]; // 0 = top, 1 = bottom
  for (const a of rivetAngles) {
    for (const frac of rivetFracs) {
      const rivet = new THREE.Mesh(rivetGeo, mats.brassPlaque);
      const ry = centerY + plaqueH * (0.5 - frac);
      const rRivet = THREE.MathUtils.lerp(rTop, rBottom, frac) + 0.014;
      rivet.position.set(Math.sin(a) * rRivet, ry, Math.cos(a) * rRivet);
      group.add(rivet);
    }
  }

  return { group, setPlaqueText: renderPlaque };
}

/**
 * Builds the continuous sculpted powdered-sugar snow terrain surface with world-space planar UVs,
 * subtle micro-drifted meadows, stronger outer alpine snowdrifts, and painterly warm-cool
 * vertex color shading (cool alpine blue-violet in hollows, creamy powdered-sugar white on crests).
 */
function buildSnowTerrain(mats: VillageMaterials): THREE.Mesh {
  const angularSegs = 148;
  const radii: number[] = [];

  const addRings = (from: number, to: number, steps: number) => {
    for (let i = 1; i <= steps; i++) {
      radii.push(THREE.MathUtils.lerp(from, to, i / steps));
    }
  };
  radii.push(0);
  addRings(0, 5.8, 12);
  addRings(5.8, 13.4, 28); // Dense across pond zone & micro-drifted snow meadows
  addRings(13.4, 14.9, 6); // Level Gingerbread Express bed
  addRings(14.9, 17.45, 16); // Lush undulating outer alpine snowdrifts
  addRings(17.45, SNOW_RADIUS, 6); // Pillow rollover tuck into walnut rim

  const ringCount = radii.length;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  vertices.push(0, getTerrainHeight(0, 0), 0);
  uvs.push(0.5, 0.5);

  for (let ri = 1; ri < ringCount; ri++) {
    const rad = radii[ri];
    for (let ai = 0; ai < angularSegs; ai++) {
      const ang = (ai / angularSegs) * Math.PI * 2;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      const y = getTerrainHeight(x, z);
      vertices.push(x, y, z);
      uvs.push(x / 18.0 + 0.5, z / 18.0 + 0.5);
    }
  }

  for (let ai = 0; ai < angularSegs; ai++) {
    const next = (ai + 1) % angularSegs;
    indices.push(0, 1 + next, 1 + ai);
  }

  for (let ri = 1; ri < ringCount - 1; ri++) {
    const innerStart = 1 + (ri - 1) * angularSegs;
    const outerStart = 1 + ri * angularSegs;
    for (let ai = 0; ai < angularSegs; ai++) {
      const next = (ai + 1) % angularSegs;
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

  // Compute painterly warm-cool vertex color shading (cool alpine blue-violet hollows, warm creamy crests)
  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
  const colors = new Float32Array(posAttr.count * 3);

  const coolHollow = new THREE.Color('#cfdcf4'); // Cool alpine twilight blue-violet hollow
  const neutralSnow = new THREE.Color('#f7f9fc'); // Fresh powdered-sugar snow
  const warmCrest = new THREE.Color('#fffaf0');   // Creamy warm sunlit drift crest
  const rimShadow = new THREE.Color('#cad4e8');   // Soft ambient shadow tucking against walnut rim
  const workColor = new THREE.Color();
  const sunDir = new THREE.Vector3(0.68, 0.55, 0.48).normalize();
  const vNorm = new THREE.Vector3();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const r = Math.hypot(x, z);

    vNorm.set(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
    const sunFacing = THREE.MathUtils.clamp((vNorm.dot(sunDir) - 0.35) / 0.65, 0, 1);

    // Subtle spatial snow variation so even open flat meadows have gentle alpine warmth/coolness
    const meadowWave =
      0.5 + 0.3 * Math.sin(x * 0.28 + z * 0.19) + 0.2 * Math.cos(x * 0.17 - z * 0.33);

    workColor.copy(neutralSnow);

    if (y < -0.01) {
      // Pond basin hollow -> cool alpine ice-blue tint
      const basinMix = THREE.MathUtils.clamp(-y / 0.32, 0, 1);
      workColor.lerp(coolHollow, basinMix * 0.78);
    } else if (y > 0.02) {
      // Drift crests & slopes: warm cream on sunlit crests, cool alpine lavender-blue on shaded lee slopes
      const crestWeight = THREE.MathUtils.clamp(y / 0.95, 0, 1);
      const microCrest = THREE.MathUtils.clamp(y / 0.18, 0, 1);
      const warmMix = Math.max(crestWeight, microCrest * 0.55) * (0.45 + 0.55 * sunFacing);
      const coolSlopeMix = (1 - sunFacing) * (0.28 + 0.42 * crestWeight);
      workColor.lerp(coolHollow, coolSlopeMix);
      workColor.lerp(warmCrest, warmMix * 0.65);
    } else {
      // Gentle cool-warm modulation across flat village snow
      workColor.lerp(coolHollow, (1 - meadowWave) * 0.16);
      workColor.lerp(warmCrest, meadowWave * 0.12);
    }

    // Soft ambient-occlusion shadow where snowbank tucks beneath the turned walnut lip
    if (r > 17.45) {
      const tuckT = smoothstep(17.45, SNOW_RADIUS, r);
      workColor.lerp(rimShadow, tuckT * 0.52);
    }

    colors[i * 3] = workColor.r;
    colors[i * 3 + 1] = workColor.g;
    colors[i * 3 + 2] = workColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  // Clone powderedSnow with vertexColors enabled so shared material on roofs/trees stays unaffected
  const terrainSnowMat = mats.powderedSnow.clone();
  terrainSnowMat.name = 'powderedSnowTerrain';
  terrainSnowMat.vertexColors = true;

  const snowMesh = new THREE.Mesh(geo, terrainSnowMat);
  snowMesh.name = 'snowSurface';
  snowMesh.receiveShadow = true;
  snowMesh.castShadow = false;
  return snowMesh;
}

/**
 * Helper to assign clean world-space planar UVs to a horizontal geometry lying in XZ.
 */
function applyPlanarXZUVs(geo: THREE.BufferGeometry, uvScale: number): void {
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = pos.getX(i) * uvScale;
    uvs[i * 2 + 1] = pos.getZ(i) * uvScale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Builds an organically winding cobblestone-wafer lane ribbon following a curved spline in XZ,
 * collecting irregular edge coordinates for clustered stepping pavers & low snow-drift edges.
 */
function buildOrganicCobbleLane(
  curvePoints: THREE.Vector2[],
  baseWidth: number,
  topY: number,
  thickness: number,
  material: THREE.Material,
  seed: number,
  paverOut: Array<{ x: number; z: number; rot: number; scaleX: number; scaleZ: number }>,
  snowEdgeOut: Array<{ x: number; z: number; rot: number; len: number; wid: number }>
): THREE.Mesh {
  const curve = new THREE.SplineCurve(curvePoints);
  const segs = 20;
  const halfW = baseWidth * 0.5;
  const leftPts: THREE.Vector2[] = [];
  const rightPts: THREE.Vector2[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPoint(t);
    const tang = curve.getTangent(t).normalize();
    const perpX = -tang.y;
    const perpZ = tang.x;

    // Subtle natural width undulation + welcoming flare near square & porch threshold
    const endFlare = 1.0 + 0.16 * smoothstep(0.68, 1.0, t) + 0.1 * (1.0 - smoothstep(0.0, 0.28, t));
    const handLaidWobble = 1.0 + 0.065 * Math.sin(t * Math.PI * 3.0 + seed);
    const hwL = halfW * endFlare * handLaidWobble;
    const hwR = halfW * endFlare * (1.0 - 0.055 * Math.cos(t * Math.PI * 2.5 + seed * 1.4));

    leftPts.push(new THREE.Vector2(p.x + perpX * hwL, p.y + perpZ * hwL));
    rightPts.push(new THREE.Vector2(p.x - perpX * hwR, p.y - perpZ * hwR));

    // Clustered irregular rounded stepping pavers where lane meets snow
    if (i >= 2 && i <= segs - 1 && i % 2 === 0) {
      const laneAngle = Math.atan2(tang.y, tang.x);
      for (const side of [-1, 1]) {
        const u1 = seededUnit(seed * 31 + i * 13 + side * 7);
        const u2 = seededUnit(seed * 53 + i * 19 + side * 11);
        if (u1 > 0.36) {
          const hw = side > 0 ? hwL : hwR;
          const off = hw + 0.06 + u2 * 0.18;
          paverOut.push({
            x: p.x + perpX * side * off,
            z: p.y + perpZ * side * off,
            rot: laneAngle + (u1 - 0.5) * 0.9,
            scaleX: 0.16 + u2 * 0.12,
            scaleZ: 0.13 + u1 * 0.1
          });
        }
      }
    }

    // Sparse, low snow-drifted pillow accents hugging lane shoulders (never uniform pearls!)
    if (i >= 4 && i <= segs - 3 && i % 5 === 0) {
      const side = (i + Math.round(seed)) % 2 === 0 ? 1 : -1;
      const u1 = seededUnit(seed * 71 + i * 23);
      const hw = side > 0 ? hwL : hwR;
      const off = hw + 0.16 + u1 * 0.12;
      snowEdgeOut.push({
        x: p.x + perpX * side * off,
        z: p.y + perpZ * side * off,
        rot: Math.atan2(-tang.y, tang.x) + (u1 - 0.5) * 0.35,
        len: 0.42 + u1 * 0.32,
        wid: 0.22 + u1 * 0.14
      });
    }
  }

  // Construct shape in (x, -z) so after rotateX(-PI/2) it lands cleanly at (x, y, z)
  const shape = new THREE.Shape();
  shape.moveTo(leftPts[0].x, -leftPts[0].y);
  for (let i = 1; i <= segs; i++) {
    shape.lineTo(leftPts[i].x, -leftPts[i].y);
  }
  for (let i = segs; i >= 0; i--) {
    shape.lineTo(rightPts[i].x, -rightPts[i].y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.022,
    bevelSegments: 2
  });
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, topY - thickness, 0);
  applyPlanarXZUVs(geo, 0.24);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

/**
 * Helper: builds a beveled rounded-cobble/biscuit stepping paver geometry grounded at y = 0.
 */
function createSteppingPaverGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const pts = 10;
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const wobble = 0.88 + 0.16 * Math.sin(a * 3 + 0.7) + 0.08 * Math.cos(a * 2 - 0.4);
    const px = Math.cos(a) * wobble;
    const py = Math.sin(a) * wobble;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 6
  });
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, 0.002, 0);
  applyPlanarXZUVs(geo, 0.65);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the charming organic European alpine village cobblestone square & gently curved lanes:
 * - Asymmetric hand-laid cobblestone square (breaking pie-chart circular symmetry)
 * - 6 gently curved cobblestone-wafer lanes reaching every delivery porch
 * - Clustered irregular rounded biscuit/stone stepping pavers where cobbles meet snow
 * - Cozy stepping-stone garden trails leading to the Candy Market Stall and Snowman Duo
 * - Natural low snow-drifted edge pillows & frost tufts (no rigid pearl-bead curbstones!)
 */
function buildWaferPlazaAndWalkways(mats: VillageMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'waferPlaza';

  const ringTopY = 0.018;
  const thickness = 0.032;

  // 1. Asymmetric organic cobblestone village square (no sterile circle!)
  const ringSegs = 88;
  const outerPts: THREE.Vector2[] = [];
  const innerPts: THREE.Vector2[] = [];

  for (let i = 0; i < ringSegs; i++) {
    const ang = (i / ringSegs) * Math.PI * 2;
    const rOut = getSquareOuterRadius(ang);
    const rIn = getSquareInnerRadius(ang);
    // Shape in (x, -z) so rotateX(-PI/2) places vertices cleanly at (x, y, z)
    outerPts.push(new THREE.Vector2(Math.cos(ang) * rOut, -Math.sin(ang) * rOut));
    innerPts.push(new THREE.Vector2(Math.cos(ang) * rIn, -Math.sin(ang) * rIn));
  }

  const squareShape = new THREE.Shape(outerPts);
  squareShape.closePath();
  // Winding reversed for interior hole
  const innerHole = new THREE.Path([...innerPts].reverse());
  innerHole.closePath();
  squareShape.holes.push(innerHole);

  const squareGeo = new THREE.ExtrudeGeometry(squareShape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.025,
    bevelSegments: 2
  });
  squareGeo.rotateX(-Math.PI * 0.5);
  squareGeo.translate(0, ringTopY - thickness, 0);
  applyPlanarXZUVs(squareGeo, 0.24);
  squareGeo.computeVertexNormals();

  const squareMesh = new THREE.Mesh(squareGeo, mats.waferCobble);
  squareMesh.name = 'organicCobbleSquare';
  squareMesh.receiveShadow = true;
  group.add(squareMesh);

  // Collect irregular stepping pavers & soft snow-drifted edge tufts
  const pavers: Array<{ x: number; z: number; rot: number; scaleX: number; scaleZ: number }> = [];
  const snowEdges: Array<{ x: number; z: number; rot: number; len: number; wid: number }> = [];

  // 2. Six gently curved cobblestone-wafer lanes reaching every delivery porch & doorway
  interface LaneDef {
    points: THREE.Vector2[];
    width: number;
    gapAngle: number;
    gapHalfArc: number;
    seed: number;
  }

  const lanes: LaneDef[] = [
    // Bakery lane: gentle organic S-curve through porch (0, -5.0) to threshold (0, -6.28)
    {
      points: [
        new THREE.Vector2(0.18, -4.95),
        new THREE.Vector2(0.12, -5.32),
        new THREE.Vector2(-0.08, -5.78),
        new THREE.Vector2(0.0, -6.28)
      ],
      width: 1.56,
      gapAngle: -Math.PI * 0.5,
      gapHalfArc: 0.22,
      seed: 1.7
    },
    // Windmill lane: gentle graceful curve through porch (-6.1, -2.2) to steps (-7.08, -2.66)
    {
      points: [
        new THREE.Vector2(-4.72, -1.62),
        new THREE.Vector2(-5.48, -2.08),
        new THREE.Vector2(-6.14, -2.22),
        new THREE.Vector2(-7.08, -2.66)
      ],
      width: 1.32,
      gapAngle: Math.atan2(-2.2, -6.1),
      gapHalfArc: 0.2,
      seed: 2.9
    },
    // Chapel lane: subtle opposite bend through porch (6.1, -2.2) to steps (7.08, -2.66)
    {
      points: [
        new THREE.Vector2(4.76, -1.78),
        new THREE.Vector2(5.46, -1.94),
        new THREE.Vector2(6.12, -2.22),
        new THREE.Vector2(7.08, -2.66)
      ],
      width: 1.32,
      gapAngle: Math.atan2(-2.2, 6.1),
      gapHalfArc: 0.2,
      seed: 4.1
    },
    // Apothecary lane: charming bend through porch (-5.9, 3.5) to doorstep (-6.82, 4.06)
    {
      points: [
        new THREE.Vector2(-4.52, 2.68),
        new THREE.Vector2(-5.32, 3.04),
        new THREE.Vector2(-5.92, 3.52),
        new THREE.Vector2(-6.82, 4.06)
      ],
      width: 1.3,
      gapAngle: Math.atan2(3.5, -5.9),
      gapHalfArc: 0.2,
      seed: 5.3
    },
    // Toyshop lane: organic curve through porch (5.9, 3.5) to doorstep (6.82, 4.06)
    {
      points: [
        new THREE.Vector2(4.58, 2.52),
        new THREE.Vector2(5.26, 3.16),
        new THREE.Vector2(5.92, 3.5),
        new THREE.Vector2(6.82, 4.06)
      ],
      width: 1.3,
      gapAngle: Math.atan2(3.5, 5.9),
      gapHalfArc: 0.2,
      seed: 6.7
    },
    // Pond promenade: soft organic bend through porch (0, 5.1) to pond north approach (0, 6.14)
    {
      points: [
        new THREE.Vector2(-0.14, 4.92),
        new THREE.Vector2(-0.08, 5.3),
        new THREE.Vector2(0.08, 5.74),
        new THREE.Vector2(0.0, 6.14)
      ],
      width: 1.58,
      gapAngle: Math.PI * 0.5,
      gapHalfArc: 0.22,
      seed: 8.2
    }
  ];

  for (const lane of lanes) {
    const laneMesh = buildOrganicCobbleLane(
      lane.points,
      lane.width,
      ringTopY - 0.002,
      thickness - 0.002,
      mats.waferCobble,
      lane.seed,
      pavers,
      snowEdges
    );
    group.add(laneMesh);
  }

  // 3. Clustered stepping-stone trails branching toward Market Stall (5.0, -8.2) & Snowman Duo (-5.2, -8.0)
  const marketTrail = new THREE.SplineCurve([
    new THREE.Vector2(3.45, -4.35),
    new THREE.Vector2(3.92, -5.42),
    new THREE.Vector2(4.25, -6.58),
    new THREE.Vector2(4.58, -7.25)
  ]);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const pt = marketTrail.getPoint(t);
    const tang = marketTrail.getTangent(t);
    const u1 = seededUnit(901 + i * 17);
    const u2 = seededUnit(955 + i * 29);
    const sideShift = (i % 2 === 0 ? 1 : -1) * (0.08 + u1 * 0.12);
    pavers.push({
      x: pt.x - tang.y * sideShift,
      z: pt.y + tang.x * sideShift,
      rot: Math.atan2(tang.y, tang.x) + (u2 - 0.5) * 0.6,
      scaleX: 0.28 + u1 * 0.12,
      scaleZ: 0.22 + u2 * 0.1
    });
  }

  const snowmanTrail = new THREE.SplineCurve([
    new THREE.Vector2(-3.55, -4.32),
    new THREE.Vector2(-4.12, -5.52),
    new THREE.Vector2(-4.52, -6.78)
  ]);
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const pt = snowmanTrail.getPoint(t);
    const tang = snowmanTrail.getTangent(t);
    const u1 = seededUnit(1201 + i * 19);
    const u2 = seededUnit(1277 + i * 31);
    const sideShift = (i % 2 === 0 ? -1 : 1) * (0.07 + u1 * 0.1);
    pavers.push({
      x: pt.x - tang.y * sideShift,
      z: pt.y + tang.x * sideShift,
      rot: Math.atan2(tang.y, tang.x) + (u2 - 0.5) * 0.6,
      scaleX: 0.25 + u1 * 0.1,
      scaleZ: 0.2 + u2 * 0.09
    });
  }

  // 4. Organic feathered stepping pavers & low snow-drifted edge cushions along the square perimeter
  const wrapAngleDiff = (a: number, b: number) => {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  };

  // Outer square border: clustered hand-laid cobble stones & low drifted snow pillows
  const outerSamples = 46;
  for (let i = 0; i < outerSamples; i++) {
    const a = (i / outerSamples) * Math.PI * 2 - Math.PI;
    if (lanes.some((l) => wrapAngleDiff(a, l.gapAngle) < l.gapHalfArc)) continue;

    const u1 = seededUnit(301 + i * 11);
    const u2 = seededUnit(409 + i * 23);
    const rOut = getSquareOuterRadius(a);

    if (u1 > 0.28) {
      const pr = rOut + 0.08 + u2 * 0.24;
      pavers.push({
        x: Math.cos(a) * pr,
        z: Math.sin(a) * pr,
        rot: -a + (u1 - 0.5) * 0.85,
        scaleX: 0.18 + u2 * 0.14,
        scaleZ: 0.14 + u1 * 0.11
      });
    }

    if (i % 3 === 0 && u2 > 0.25) {
      const sr = rOut + 0.14 + u1 * 0.16;
      snowEdges.push({
        x: Math.cos(a) * sr,
        z: Math.sin(a) * sr,
        rot: -a + Math.PI * 0.5 + (u2 - 0.5) * 0.25,
        len: 0.54 + u1 * 0.45,
        wid: 0.24 + u2 * 0.15
      });
    }
  }

  // Inner square edge (where cobblestone meets the centerpiece tree's snowdrift island)
  const innerSamples = 26;
  for (let i = 0; i < innerSamples; i++) {
    const a = (i / innerSamples) * Math.PI * 2;
    const u1 = seededUnit(701 + i * 13);
    const u2 = seededUnit(757 + i * 29);
    const rIn = getSquareInnerRadius(a);

    if (u1 > 0.4) {
      const pr = rIn - 0.06 - u2 * 0.16;
      pavers.push({
        x: Math.cos(a) * pr,
        z: Math.sin(a) * pr,
        rot: -a + (u1 - 0.5) * 0.9,
        scaleX: 0.16 + u2 * 0.11,
        scaleZ: 0.13 + u1 * 0.09
      });
    }
    if (i % 2 === 0) {
      const sr = rIn - 0.14;
      snowEdges.push({
        x: Math.cos(a) * sr,
        z: Math.sin(a) * sr,
        rot: -a + Math.PI * 0.5,
        len: 0.48 + u1 * 0.36,
        wid: 0.24 + u2 * 0.14
      });
    }
  }

  // 5. Render all clustered rounded cobblestone-wafer stepping pavers as a single InstancedMesh
  if (pavers.length > 0) {
    const paverGeo = createSteppingPaverGeometry();
    const paverMesh = new THREE.InstancedMesh(paverGeo, mats.waferCobble, pavers.length);
    paverMesh.name = 'cobbleSteppingPavers';
    paverMesh.receiveShadow = true;
    paverMesh.castShadow = false;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < pavers.length; i++) {
      const pv = pavers[i];
      const gy = getTerrainHeight(pv.x, pv.z);
      dummy.position.set(pv.x, gy + 0.003 + (i % 3) * 0.002, pv.z);
      dummy.rotation.set(0, pv.rot, 0);
      dummy.scale.set(pv.scaleX, 0.85 + (i % 4) * 0.1, pv.scaleZ);
      dummy.updateMatrix();
      paverMesh.setMatrixAt(i, dummy.matrix);
    }
    paverMesh.instanceMatrix.needsUpdate = true;
    paverMesh.computeBoundingSphere();
    group.add(paverMesh);
  }

  // 6. Render natural low snow-drifted edge pillows & frost tufts hugging cobblestone transitions
  if (snowEdges.length > 0) {
    const driftGeo = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const driftMesh = new THREE.InstancedMesh(driftGeo, mats.powderedSnow, snowEdges.length);
    driftMesh.name = 'cobbleSnowEdgeDrifts';
    driftMesh.receiveShadow = true;
    driftMesh.castShadow = false;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < snowEdges.length; i++) {
      const se = snowEdges[i];
      const gy = getTerrainHeight(se.x, se.z);
      const h = 0.045 + seededUnit(1601 + i * 17) * 0.055;
      dummy.position.set(se.x, gy - 0.008, se.z);
      dummy.rotation.set(0, se.rot, 0);
      dummy.scale.set(se.len, h, se.wid);
      dummy.updateMatrix();
      driftMesh.setMatrixAt(i, dummy.matrix);
    }
    driftMesh.instanceMatrix.needsUpdate = true;
    driftMesh.computeBoundingSphere();
    group.add(driftMesh);
  }

  return group;
}

/**
 * Builds the complete walnut pastry platter, live-editable engraved brass nameplate,
 * sculpted micro-drifted powdered-sugar terrain with warm-cool vertex color shading,
 * and organic European alpine cobblestone square & curved lanes.
 */
export function buildPlatterTerrain(mats: VillageMaterials): PlatterTerrainResult {
  const group = new THREE.Group();
  group.name = 'platterTerrain';

  const walnutPlatter = buildWalnutPlatter(mats);
  group.add(walnutPlatter.group);

  const snowSurface = buildSnowTerrain(mats);
  group.add(snowSurface);

  const plaza = buildWaferPlazaAndWalkways(mats);
  group.add(plaza);

  return {
    group,
    snowSurface,
    getTerrainHeight,
    setPlaqueText: walnutPlatter.setPlaqueText
  };
}
