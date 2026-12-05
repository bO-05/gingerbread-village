import * as THREE from 'three';
import type { VillageMaterials } from '../materials';

export interface PlatterTerrainResult {
  group: THREE.Group;
  snowSurface: THREE.Mesh;
  getTerrainHeight: (x: number, z: number) => number;
}

const POND_CENTER_Z = 8.6;
const POND_RX = 3.95;
const POND_RZ = 2.45;
const SNOW_RADIUS = 18.12;
const FLAT_RADIUS = 13.5;
const TRACK_OUTER_FLAT = 14.85;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates the exact sculpted powdered-sugar terrain elevation at world (x, z).
 * - Completely flat Y = 0.0 for r <= 13.5 (except smooth recessed basin under the Sugar-Glass Pond)
 * - Clean level corridor around r = 14.3 for the Gingerbread Express track
 * - Undulating outer powdered-sugar snowbanks rising up to ~0.7..1.08 around r = 15.2..17.5,
 *   rolling smoothly down into the turned walnut rim at r = 18.12
 */
export function getTerrainHeight(x: number, z: number): number {
  const ex = x / POND_RX;
  const ez = (z - POND_CENTER_Z) / POND_RZ;
  const pondEllipSq = ex * ex + ez * ez;

  if (pondEllipSq < 1.0) {
    // Depress smoothly to -0.34 inside the pond basin so snow never Z-fights with sugar-glass ice
    const basinT = smoothstep(1.0, 0.62, pondEllipSq);
    return -0.34 * basinT;
  }

  const r = Math.hypot(x, z);
  if (r <= FLAT_RADIUS) {
    return 0.0;
  }

  // Keep the perimeter train corridor (r ~ 14.3) crisp and level so rails & sleepers never sink
  if (r <= TRACK_OUTER_FLAT) {
    return 0.0;
  }

  const angle = Math.atan2(z, x);
  // Multi-harmonic alpine snowbank drifts
  const driftWave =
    0.52 +
    0.22 * Math.sin(angle * 3.0 + 0.65) +
    0.15 * Math.cos(angle * 5.0 - 1.1) +
    0.11 * Math.sin(angle * 7.0 + 2.2) +
    0.07 * Math.cos(angle * 11.0 + 0.35);

  const bankPeak = 0.68 + driftWave * 0.44; // ~0.68 to 1.12

  // Rise smoothly from outer edge of track bed (14.85) to snowbank crest (~17.15)
  const rise = smoothstep(TRACK_OUTER_FLAT, 17.05, r);
  // Pillow rollover tucking cleanly behind the walnut platter rim lip (y ~ 0.22 at r = 18.12)
  const rimTuck = smoothstep(17.28, SNOW_RADIUS, r);

  const moundHeight = rise * bankPeak;
  const tuckedHeight = THREE.MathUtils.lerp(moundHeight, 0.2, rimTuck);
  return tuckedHeight;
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
 * Builds the turned dark-walnut diorama pastry platter via high-segment LatheGeometry,
 * including a recessed foot, ogee cove molding, rounded beveled rim, solid dish floor,
 * and an inlaid brushed-brass rim accent ring.
 */
function buildWalnutPlatter(mats: VillageMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'walnutPlatter';

  // Cross-section profile from center bottom around the beveled rim to center top dish floor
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

  // Engraved brushed brass bakery nameplate mounted on the front south (+Z) bevel
  const plaqueGroup = buildBrassNameplate(mats);
  group.add(plaqueGroup);

  return group;
}

/**
 * Generates an engraved brushed-brass nameplate curved seamlessly onto the +Z south walnut rim.
 */
function buildBrassNameplate(mats: VillageMaterials): THREE.Group {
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

  if (ctx && bCtx) {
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
      ctx.fillStyle = y % 4 === 0 ? `rgba(255,244,205,${alpha.toFixed(3)})` : `rgba(82,52,14,${alpha.toFixed(3)})`;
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

    // Engraved serif plaque title
    const label = 'ALPENGLOW VILLAGE · EST. 2026';
    ctx.font = '600 48px "Fraunces", "Georgia", "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Subtle lower highlight edge for chiselled bevel depth
    ctx.fillStyle = 'rgba(255, 244, 198, 0.55)';
    ctx.fillText(label, width * 0.5, height * 0.52 + 2.5);

    // Deep dark-bronze etched ink
    ctx.fillStyle = '#331d07';
    ctx.fillText(label, width * 0.5, height * 0.52);

    bCtx.font = '600 48px "Fraunces", "Georgia", "Times New Roman", serif';
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    bCtx.fillStyle = '#181818';
    bCtx.fillText(label, width * 0.5, height * 0.52);
  }

  const plaqueTex = new THREE.CanvasTexture(albedoCanvas);
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  plaqueTex.anisotropy = 8;

  const plaqueBump = new THREE.CanvasTexture(bumpCanvas);
  plaqueBump.anisotropy = 4;

  const faceMat = new THREE.MeshStandardMaterial({
    name: 'brassNameplateFace',
    map: plaqueTex,
    bumpMap: plaqueBump,
    bumpScale: 0.018,
    roughness: 0.3,
    metalness: 0.8
  });

  // Curved cylindrical segment hugging the south (+Z) walnut rim at r = 19.68
  const arcSpan = 0.275; // ~5.4 units wide
  const plaqueH = 0.82;
  const rOuter = 19.69;
  const rBack = 19.63;

  // CylinderGeometry with openEnded=true spans thetaStart..thetaStart+thetaLength;
  // in Three.js CylinderGeometry, angle 0 is +Z (x = r*sin(t), z = r*cos(t)).
  const faceGeo = new THREE.CylinderGeometry(
    rOuter,
    rOuter - 0.04,
    plaqueH,
    36,
    1,
    true,
    -arcSpan * 0.5,
    arcSpan
  );
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.y = -0.34;
  group.add(faceMesh);

  // Solid brass backing bezel slightly taller & wider behind the face
  const bezelGeo = new THREE.CylinderGeometry(
    rBack,
    rBack - 0.04,
    plaqueH + 0.1,
    36,
    1,
    true,
    -(arcSpan * 0.5 + 0.008),
    arcSpan + 0.016
  );
  const bezelMesh = new THREE.Mesh(bezelGeo, mats.brassPlaque);
  bezelMesh.position.y = -0.34;
  group.add(bezelMesh);

  // Top and bottom brass lip moldings capping the curved plaque
  for (const dy of [plaqueH * 0.5 + 0.02, -(plaqueH * 0.5 + 0.02)]) {
    const segCount = 24;
    const pts: THREE.Vector3[] = [];
    const rEdge = dy > 0 ? rOuter - 0.01 : rOuter - 0.05;
    for (let i = 0; i <= segCount; i++) {
      const a = -arcSpan * 0.5 - 0.006 + (i / segCount) * (arcSpan + 0.012);
      pts.push(new THREE.Vector3(Math.sin(a) * rEdge, -0.34 + dy, Math.cos(a) * rEdge));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const barGeo = new THREE.TubeGeometry(curve, 24, 0.032, 8, false);
    const barMesh = new THREE.Mesh(barGeo, mats.brassPlaque);
    group.add(barMesh);
  }

  // 4 domed brass rivets securing the plaque corners to the walnut rim
  const rivetGeo = new THREE.SphereGeometry(0.052, 10, 8);
  const rivetAngles = [-arcSpan * 0.44, arcSpan * 0.44];
  const rivetYs = [-0.34 + plaqueH * 0.34, -0.34 - plaqueH * 0.34];
  for (const a of rivetAngles) {
    for (const ry of rivetYs) {
      const rivet = new THREE.Mesh(rivetGeo, mats.brassPlaque);
      const rRivet = rOuter + 0.01;
      rivet.position.set(Math.sin(a) * rRivet, ry, Math.cos(a) * rRivet);
      group.add(rivet);
    }
  }

  return group;
}

/**
 * Builds the continuous sculpted powdered-sugar snow terrain surface with world-space planar UVs
 * and higher radial resolution around the pond basin and outer snowbanks.
 */
function buildSnowTerrain(mats: VillageMaterials): THREE.Mesh {
  const angularSegs = 144;
  const radii: number[] = [];

  // Build non-uniform concentric rings: dense near pond & snowbanks, crisp across village core
  const addRings = (from: number, to: number, steps: number) => {
    for (let i = 1; i <= steps; i++) {
      radii.push(THREE.MathUtils.lerp(from, to, i / steps));
    }
  };
  radii.push(0);
  addRings(0, 5.8, 12);
  addRings(5.8, 12.2, 24); // Dense across pond zone (z=8.6, r=6.1..11.1)
  addRings(12.2, 14.9, 8); // Outer village meadow + train bed
  addRings(14.9, 17.45, 14); // Undulating snowbanks
  addRings(17.45, SNOW_RADIUS, 6); // Rollover tuck into walnut rim

  const ringCount = radii.length;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Vertex 0 is center (0, h(0,0), 0)
  vertices.push(0, getTerrainHeight(0, 0), 0);
  uvs.push(0.5, 0.5);

  // Ring vertices
  for (let ri = 1; ri < ringCount; ri++) {
    const rad = radii[ri];
    for (let ai = 0; ai < angularSegs; ai++) {
      const ang = (ai / angularSegs) * Math.PI * 2;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      const y = getTerrainHeight(x, z);
      vertices.push(x, y, z);
      // Planar world-space UVs so snow texture tiles uniformly without center pinching
      uvs.push(x / 18.0 + 0.5, z / 18.0 + 0.5);
    }
  }

  // Center fan triangles (counter-clockwise looking down from +Y)
  for (let ai = 0; ai < angularSegs; ai++) {
    const next = (ai + 1) % angularSegs;
    indices.push(0, 1 + next, 1 + ai);
  }

  // Concentric quad strips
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

  const snowMesh = new THREE.Mesh(geo, mats.powderedSnow);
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
 * Builds an extruded horizontal wafer-cobble strip following a 2D curve in XZ with world-space UVs.
 */
function buildWaferSpokeMesh(
  curvePoints: THREE.Vector2[],
  width: number,
  topY: number,
  thickness: number,
  material: THREE.Material,
  curbOut: THREE.Vector3[]
): THREE.Mesh {
  const curve = new THREE.SplineCurve(curvePoints);
  const segs = 16;
  const halfW = width * 0.5;
  const leftPts: THREE.Vector2[] = [];
  const rightPts: THREE.Vector2[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPoint(t);
    const tang = curve.getTangent(t).normalize();
    const perpX = -tang.y;
    const perpZ = tang.x;

    // Gentle flare at outer porch landing for welcoming doorstep
    const flare = 1 + 0.14 * smoothstep(0.65, 1.0, t);
    const hw = halfW * flare;

    leftPts.push(new THREE.Vector2(p.x + perpX * hw, p.y + perpZ * hw));
    rightPts.push(new THREE.Vector2(p.x - perpX * hw, p.y - perpZ * hw));

    // Place royal-icing curbstones along both edges (skip very start right on ring edge)
    if (i >= 1 && i <= segs - 1) {
      curbOut.push(new THREE.Vector3(p.x + perpX * (hw + 0.06), topY + 0.025, p.y + perpZ * (hw + 0.06)));
      curbOut.push(new THREE.Vector3(p.x - perpX * (hw + 0.06), topY + 0.025, p.y - perpZ * (hw + 0.06)));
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
    bevelSize: 0.015,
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
 * Builds the crisp Wafer-Cobblestone Ring Plaza (r = 3.1..5.6, y = 0.015),
 * inner centerpiece apron, 6 curved spokes reaching every delivery porch,
 * and royal-icing curbstone borders.
 */
function buildWaferPlazaAndWalkways(mats: VillageMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'waferPlaza';

  const ringInner = 3.1;
  const ringOuter = 5.6;
  const ringTopY = 0.018;
  const thickness = 0.032;

  // Main extruded wafer-cobble ring plaza
  const ringShape = new THREE.Shape();
  ringShape.absarc(0, 0, ringOuter, 0, Math.PI * 2, false);
  const holePath = new THREE.Path();
  holePath.absarc(0, 0, ringInner, 0, Math.PI * 2, true);
  ringShape.holes.push(holePath);

  const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
    depth: thickness,
    curveSegments: 72,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.018,
    bevelSegments: 2
  });
  ringGeo.rotateX(-Math.PI * 0.5);
  ringGeo.translate(0, ringTopY - thickness, 0);
  applyPlanarXZUVs(ringGeo, 0.24);
  ringGeo.computeVertexNormals();

  const ringMesh = new THREE.Mesh(ringGeo, mats.waferCobble);
  ringMesh.name = 'waferPlazaRing';
  ringMesh.receiveShadow = true;
  group.add(ringMesh);

  // Subtle decorative wafer medallion skirting the center tree base
  const apronShape = new THREE.Shape();
  apronShape.absarc(0, 0, 2.15, 0, Math.PI * 2, false);
  const apronGeo = new THREE.ExtrudeGeometry(apronShape, {
    depth: 0.028,
    curveSegments: 48,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.015,
    bevelSegments: 2
  });
  apronGeo.rotateX(-Math.PI * 0.5);
  apronGeo.translate(0, -0.008, 0);
  applyPlanarXZUVs(apronGeo, 0.28);
  apronGeo.computeVertexNormals();
  const apronMesh = new THREE.Mesh(apronGeo, mats.waferCobble);
  apronMesh.receiveShadow = true;
  group.add(apronMesh);

  // Collect all royal-icing curbstone positions for one crisp InstancedMesh
  const curbPositions: THREE.Vector3[] = [];

  // Spokes connecting cleanly from outer plaza edge (r = 5.54) to each of the 6 delivery porches
  interface SpokeDef {
    points: THREE.Vector2[];
    width: number;
    gapAngle: number;
    gapHalfArc: number;
  }

  const spokes: SpokeDef[] = [
    // Bakery porch (0, -5.0) -> bakery front threshold (0, -6.15)
    {
      points: [
        new THREE.Vector2(0, -5.46),
        new THREE.Vector2(0, -5.82),
        new THREE.Vector2(0, -6.22)
      ],
      width: 1.65,
      gapAngle: -Math.PI * 0.5,
      gapHalfArc: 0.175
    },
    // Windmill porch (-6.1, -2.2) -> windmill steps (-7.0, -2.65)
    {
      points: [
        new THREE.Vector2(-5.22, -1.86),
        new THREE.Vector2(-6.1, -2.2),
        new THREE.Vector2(-7.02, -2.64)
      ],
      width: 1.4,
      gapAngle: Math.atan2(-2.2, -6.1),
      gapHalfArc: 0.155
    },
    // Chapel porch (6.1, -2.2) -> chapel steps (7.0, -2.65)
    {
      points: [
        new THREE.Vector2(5.22, -1.86),
        new THREE.Vector2(6.1, -2.2),
        new THREE.Vector2(7.02, -2.64)
      ],
      width: 1.4,
      gapAngle: Math.atan2(-2.2, 6.1),
      gapHalfArc: 0.155
    },
    // Apothecary porch (-5.9, 3.5) -> apothecary steps (-6.75, 4.02)
    {
      points: [
        new THREE.Vector2(-4.78, 2.81),
        new THREE.Vector2(-5.9, 3.5),
        new THREE.Vector2(-6.75, 4.02)
      ],
      width: 1.4,
      gapAngle: Math.atan2(3.5, -5.9),
      gapHalfArc: 0.155
    },
    // Toyshop porch (5.9, 3.5) -> toyshop steps (6.75, 4.02)
    {
      points: [
        new THREE.Vector2(4.78, 2.81),
        new THREE.Vector2(5.9, 3.5),
        new THREE.Vector2(6.75, 4.02)
      ],
      width: 1.4,
      gapAngle: Math.atan2(3.5, 5.9),
      gapHalfArc: 0.155
    },
    // Pond porch (0, 5.1) -> pond north approach (0, 6.08)
    {
      points: [
        new THREE.Vector2(0, 5.46),
        new THREE.Vector2(0, 5.78),
        new THREE.Vector2(0, 6.08)
      ],
      width: 1.65,
      gapAngle: Math.PI * 0.5,
      gapHalfArc: 0.175
    }
  ];

  for (const s of spokes) {
    // Slightly lower topY by 0.002 where it meets ring so zero Z-fighting ever occurs
    const spokeMesh = buildWaferSpokeMesh(
      s.points,
      s.width,
      ringTopY - 0.002,
      thickness - 0.002,
      mats.waferCobble,
      curbPositions
    );
    group.add(spokeMesh);
  }

  // Inner plaza ring curbstones (r = 3.04)
  const innerCount = 84;
  for (let i = 0; i < innerCount; i++) {
    const a = (i / innerCount) * Math.PI * 2;
    curbPositions.push(new THREE.Vector3(Math.cos(a) * 3.04, ringTopY + 0.025, Math.sin(a) * 3.04));
  }

  // Center apron icing border pearls (r = 2.18)
  const apronCount = 56;
  for (let i = 0; i < apronCount; i++) {
    const a = (i / apronCount) * Math.PI * 2;
    curbPositions.push(new THREE.Vector3(Math.cos(a) * 2.18, ringTopY + 0.022, Math.sin(a) * 2.18));
  }

  // Outer plaza ring curbstones (r = 5.66), leaving clean openings at all 6 spokes
  const outerCount = 148;
  const wrapAngleDiff = (a: number, b: number) => {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  };

  for (let i = 0; i < outerCount; i++) {
    const a = (i / outerCount) * Math.PI * 2 - Math.PI;
    const inGap = spokes.some((s) => wrapAngleDiff(a, s.gapAngle) < s.gapHalfArc);
    if (inGap) continue;
    curbPositions.push(new THREE.Vector3(Math.cos(a) * 5.66, ringTopY + 0.025, Math.sin(a) * 5.66));
  }

  // Instanced plump royal-icing curbstones
  const curbGeo = new THREE.SphereGeometry(0.088, 9, 7);
  const curbMesh = new THREE.InstancedMesh(curbGeo, mats.royalIcing, curbPositions.length);
  curbMesh.name = 'icingCurbstones';
  curbMesh.receiveShadow = true;
  curbMesh.castShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < curbPositions.length; i++) {
    const p = curbPositions[i];
    const jitter = 0.92 + ((Math.sin(i * 17.3) + 1) * 0.5) * 0.16;
    dummy.position.copy(p);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(1.18 * jitter, 0.68 * jitter, 1.18 * jitter);
    dummy.updateMatrix();
    curbMesh.setMatrixAt(i, dummy.matrix);
  }
  curbMesh.instanceMatrix.needsUpdate = true;
  curbMesh.computeBoundingSphere();
  group.add(curbMesh);

  return group;
}

/**
 * Builds the complete walnut pastry platter, engraved brass nameplate,
 * sculpted powdered-sugar terrain, and wafer-cobblestone plaza & walkways.
 */
export function buildPlatterTerrain(mats: VillageMaterials): PlatterTerrainResult {
  const group = new THREE.Group();
  group.name = 'platterTerrain';

  const walnutPlatter = buildWalnutPlatter(mats);
  group.add(walnutPlatter);

  const snowSurface = buildSnowTerrain(mats);
  group.add(snowSurface);

  const plaza = buildWaferPlazaAndWalkways(mats);
  group.add(plaza);

  return {
    group,
    snowSurface,
    getTerrainHeight
  };
}
