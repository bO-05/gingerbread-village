import * as THREE from 'three';
import type { VillageMaterials } from './materials';

function seededJitter(index: number): number {
  const s = Math.sin(index * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

let cachedContactShadowTexture: THREE.CanvasTexture | null = null;

/**
 * Lazily builds a shared soft radial dark-indigo-espresso ambient-occlusion texture
 * for grounding buildings, trees, stalls, benches, and snowmen onto the snow platter.
 */
function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTexture) {
    return cachedContactShadowTexture;
  }

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cx, size * 0.04, cx, cx, cx);
    // Soft alpine indigo-espresso ambient occlusion with feathered edges
    grad.addColorStop(0.0, 'rgba(20, 17, 36, 0.94)');
    grad.addColorStop(0.32, 'rgba(24, 20, 42, 0.72)');
    grad.addColorStop(0.6, 'rgba(30, 26, 50, 0.34)');
    grad.addColorStop(0.82, 'rgba(36, 32, 58, 0.10)');
    grad.addColorStop(1.0, 'rgba(40, 35, 62, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedContactShadowTexture = tex;
  return tex;
}

/**
 * Creates a soft baked radial ambient-occlusion contact shadow decal disc at y = 0.008
 * with depthWrite disabled and polygonOffset so it grounds props cleanly without Z-fighting.
 */
export function createContactShadowDecal(
  rx: number,
  rz = rx,
  opacity = 0.36
): THREE.Mesh {
  const safeRx = Math.max(0.08, rx);
  const safeRz = Math.max(0.08, rz);

  const geo = new THREE.PlaneGeometry(2, 2);
  geo.rotateX(-Math.PI * 0.5);

  const mat = new THREE.MeshBasicMaterial({
    name: 'contactShadowDecalMat',
    map: getContactShadowTexture(),
    transparent: true,
    opacity: THREE.MathUtils.clamp(opacity, 0.02, 0.85),
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'contactShadowDecal';
  mesh.scale.set(safeRx, 1, safeRz);
  mesh.position.y = 0.008;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.noShadow = true;
  mesh.userData.isContactShadow = true;
  return mesh;
}

/**
 * Merges multiple BufferGeometries (position, normal, uv) into a single non-indexed BufferGeometry
 * so composite props like capped candy canes stay a single crisp Mesh.
 */
function mergeSimpleGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let totalVertices = 0;
  for (const g of nonIndexed) {
    totalVertices += g.attributes.position.count;
  }

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  const uvs = new Float32Array(totalVertices * 2);

  let vOffset = 0;
  for (const g of nonIndexed) {
    const pos = g.attributes.position;
    let norm = g.attributes.normal;
    if (!norm) {
      g.computeVertexNormals();
      norm = g.attributes.normal;
    }
    const uv = g.attributes.uv;

    for (let i = 0; i < pos.count; i++) {
      const i3 = (vOffset + i) * 3;
      const i2 = (vOffset + i) * 2;
      positions[i3] = pos.getX(i);
      positions[i3 + 1] = pos.getY(i);
      positions[i3 + 2] = pos.getZ(i);

      normals[i3] = norm.getX(i);
      normals[i3 + 1] = norm.getY(i);
      normals[i3 + 2] = norm.getZ(i);

      if (uv) {
        uvs[i2] = uv.getX(i);
        uvs[i2 + 1] = uv.getY(i);
      }
    }
    vOffset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

/**
 * Pipes plump spherical royal-icing beads evenly along any 3D polyline.
 * Guarantees crisp beads at every polyline vertex and uses a single InstancedMesh for performance.
 */
export function createIcingBeadLine(
  points: THREE.Vector3[],
  beadRadius: number,
  spacing: number,
  material: THREE.Material
): THREE.InstancedMesh {
  const safeRadius = Math.max(0.005, beadRadius);
  const safeSpacing = Math.max(safeRadius * 0.5, spacing);
  const positions: THREE.Vector3[] = [];

  if (points.length === 1) {
    positions.push(points[0].clone());
  } else if (points.length >= 2) {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dist = a.distanceTo(b);
      if (dist < 1e-5) {
        if (i === 0) positions.push(a.clone());
        continue;
      }
      const steps = Math.max(1, Math.round(dist / safeSpacing));
      const startStep = i === 0 ? 0 : 1;
      for (let s = startStep; s <= steps; s++) {
        const t = s / steps;
        positions.push(new THREE.Vector3().lerpVectors(a, b, t));
      }
    }
  }

  const sphereGeo = new THREE.SphereGeometry(safeRadius, 7, 5);
  const mesh = new THREE.InstancedMesh(sphereGeo, material, positions.length);
  mesh.name = 'icingBeadLine';

  const dummy = new THREE.Object3D();
  for (let i = 0; i < positions.length; i++) {
    const jitter = 0.94 + seededJitter(i + 3) * 0.12;
    dummy.position.copy(positions[i]);
    dummy.rotation.set(0, seededJitter(i + 19) * Math.PI * 2, 0);
    // Slightly plump piped-dot silhouette
    dummy.scale.set(jitter * 1.04, jitter * 0.94, jitter * 1.04);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }

  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (positions.length > 0) {
    mesh.computeBoundingSphere();
  }
  return mesh;
}

/**
 * Builds a hand-piped royal-icing scalloped eave trim centered on X from -length/2 to +length/2,
 * hanging downward in -Y along a roofline edge with organic irregular frosting festoons and
 * varied natural royal-icing drips/icicles.
 */
export function createScallopedEaves(
  length: number,
  scallopRadius: number,
  material: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'scallopedEaves';

  const safeLen = Math.max(0.1, length);
  const r = Math.max(0.02, scallopRadius);
  const seedBase = Math.round(safeLen * 137 + r * 911);

  // Gently undulating continuous piped header bead sealing the roof edge
  const barSegs = Math.max(8, Math.min(20, Math.round(safeLen * 4)));
  const barPts: THREE.Vector3[] = [];
  for (let i = 0; i <= barSegs; i++) {
    const t = i / barSegs;
    const x = -safeLen * 0.5 + t * safeLen;
    const sag = Math.sin(t * Math.PI * (2 + (seedBase % 3)) + seedBase * 0.3) * r * 0.08;
    const puffZ = Math.cos(t * Math.PI * 5 + seedBase) * r * 0.05;
    barPts.push(new THREE.Vector3(x, sag, puffZ));
  }
  const barCurve = new THREE.CatmullRomCurve3(barPts);
  const barGeo = new THREE.TubeGeometry(barCurve, barSegs, r * 0.44, 7, false);
  const barMesh = new THREE.Mesh(barGeo, material);
  barMesh.castShadow = true;
  barMesh.receiveShadow = true;
  group.add(barMesh);

  // Organic hand-piped frosting lobes (varied widths, plumpness, and natural sag)
  const step = r * 1.48;
  const count = Math.max(3, Math.floor(safeLen / step));
  const actualStep = safeLen / count;

  const lobeGeo = new THREE.SphereGeometry(r * 0.82, 9, 6);
  const lobes = new THREE.InstancedMesh(lobeGeo, material, count);
  lobes.castShadow = true;
  lobes.receiveShadow = true;

  interface DripPlacement {
    x: number;
    yOffset: number;
    lenScale: number;
    widthScale: number;
    tiltZ: number;
  }
  const dripsList: DripPlacement[] = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const u1 = seededJitter(seedBase + i * 17 + 5);
    const u2 = seededJitter(seedBase + i * 29 + 13);
    const u3 = seededJitter(seedBase + i * 43 + 31);

    const xJitter = (u1 - 0.5) * actualStep * 0.18;
    const x = -safeLen * 0.5 + (i + 0.5) * actualStep + xJitter;

    // Gentle organic rhythm instead of rigid alternating identical semi-circles
    const rhythm = 0.82 + 0.34 * Math.sin(i * 1.15 + seedBase * 0.2) * 0.5 + u2 * 0.26;
    const widthScale = 0.92 + u1 * 0.34;
    const droopScale = 0.85 + rhythm * 0.42;

    dummy.position.set(x, -r * (0.34 + 0.18 * rhythm), (u3 - 0.5) * r * 0.08);
    dummy.rotation.set(0, 0, (u2 - 0.5) * 0.14);
    dummy.scale.set(widthScale, droopScale, 0.72 + u3 * 0.14);
    dummy.updateMatrix();
    lobes.setMatrixAt(i, dummy.matrix);

    // Clustered organic royal-icing drips & icicles of varied natural lengths
    const clusterWave = Math.sin(i * 0.85 + seedBase * 0.5);
    if (clusterWave > -0.15 && u3 > 0.34) {
      const isLongIcicle = u2 > 0.66;
      const lenScale = isLongIcicle
        ? 1.18 + u1 * 0.72
        : 0.52 + u1 * 0.56;
      dripsList.push({
        x: x + (u2 - 0.5) * r * 0.22,
        yOffset: -r * (0.48 + 0.14 * rhythm),
        lenScale,
        widthScale: isLongIcicle ? 0.88 + u3 * 0.24 : 0.72 + u3 * 0.28,
        tiltZ: (u1 - 0.5) * 0.09
      });
    }
  }
  lobes.instanceMatrix.needsUpdate = true;
  lobes.computeBoundingSphere();
  group.add(lobes);

  // Smooth rounded-tip hand-piped icing drips/icicles (LatheGeometry with plump teardrop tip)
  if (dripsList.length > 0) {
    const dripProfile: Array<[number, number]> = [
      [0.0, 0.0],
      [0.34, 0.0],
      [0.32, -0.18],
      [0.24, -0.45],
      [0.19, -0.72],
      [0.21, -0.88],
      [0.15, -0.97],
      [0.0, -1.02]
    ];
    const dripPts = dripProfile.map(([rx, ry]) => new THREE.Vector2(rx * r * 1.05, ry * r * 1.48));
    const dripGeo = new THREE.LatheGeometry(dripPts, 8);
    dripGeo.computeVertexNormals();

    const drips = new THREE.InstancedMesh(dripGeo, material, dripsList.length);
    drips.castShadow = true;
    drips.receiveShadow = true;

    for (let j = 0; j < dripsList.length; j++) {
      const d = dripsList[j];
      dummy.position.set(d.x, d.yOffset, 0);
      dummy.rotation.set(0, 0, d.tiltZ);
      dummy.scale.set(d.widthScale, d.lenScale, d.widthScale * 0.9);
      dummy.updateMatrix();
      drips.setMatrixAt(j, dummy.matrix);
    }
    drips.instanceMatrix.needsUpdate = true;
    drips.computeBoundingSphere();
    group.add(drips);
  }

  return group;
}

/**
 * Builds a smooth J-hook striped candy cane grounded at y = 0 up to y = height,
 * using CatmullRomCurve3 + TubeGeometry with rounded closed candy ends.
 */
export function createCandyCane(
  height: number,
  tubeRadius: number,
  material: THREE.Material
): THREE.Mesh {
  const h = Math.max(0.2, height);
  const r = Math.max(0.01, Math.min(tubeRadius, h * 0.14));

  // Proportions: straight shaft ~74% of height, graceful J-hook curve peaking cleanly at y = h
  const hookRadius = Math.max(r * 2.1, h * 0.18);
  const straightTop = Math.max(r * 2, h - hookRadius - r);
  const hookCenterX = hookRadius;
  const hookCenterY = straightTop;

  const curvePoints: THREE.Vector3[] = [
    new THREE.Vector3(0, r, 0),
    new THREE.Vector3(0, r + (straightTop - r) * 0.38, 0),
    new THREE.Vector3(0, straightTop * 0.78, 0),
    new THREE.Vector3(0, straightTop, 0)
  ];

  // Semicircular hook arc from angle PI (left, x=0) over PI/2 (top) down to -0.15*PI (tip)
  const arcSteps = 10;
  for (let i = 1; i <= arcSteps; i++) {
    const t = i / arcSteps;
    const angle = Math.PI - t * (Math.PI * 1.12);
    const px = hookCenterX + Math.cos(angle) * hookRadius;
    const py = hookCenterY + Math.sin(angle) * hookRadius;
    curvePoints.push(new THREE.Vector3(px, py, 0));
  }

  const curve = new THREE.CatmullRomCurve3(curvePoints, false, 'centripetal', 0.5);
  const tubeGeo = new THREE.TubeGeometry(curve, 44, r, 14, false);

  // Scale UVs along shaft length so diagonal peppermint stripes wrap crisply at natural pitch
  const curveLen = curve.getLength();
  const uRepeat = Math.max(1.2, curveLen / (r * 14));
  const uvAttr = tubeGeo.attributes.uv;
  for (let i = 0; i < uvAttr.count; i++) {
    uvAttr.setX(i, uvAttr.getX(i) * uRepeat);
  }
  uvAttr.needsUpdate = true;

  // Rounded end-caps at base and hook tip so the candy cane is completely watertight
  const startCap = new THREE.SphereGeometry(r * 0.995, 14, 8);
  const startPos = curve.getPoint(0);
  startCap.translate(startPos.x, startPos.y, startPos.z);

  const endCap = new THREE.SphereGeometry(r * 0.995, 14, 8);
  const endPos = curve.getPoint(1);
  endCap.translate(endPos.x, endPos.y, endPos.z);

  const mergedGeo = mergeSimpleGeometries([tubeGeo, startCap, endCap]);
  tubeGeo.dispose();
  startCap.dispose();
  endCap.dispose();

  const mesh = new THREE.Mesh(mergedGeo, material);
  mesh.name = 'candyCane';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds a recessed glowing sugar-glass window framed in toasted gingerbread trim,
 * a snow-frosted windowsill, and a hand-piped royal icing bead outline.
 * Faces +Z with back flush at z = 0.
 */
export function createPipedWindow(
  width: number,
  height: number,
  mats: VillageMaterials,
  arched = false
): THREE.Group {
  const group = new THREE.Group();
  group.name = arched ? 'pipedArchedWindow' : 'pipedWindow';

  const w = Math.max(0.25, width);
  const h = Math.max(0.3, height);
  const frameDepth = Math.min(0.11, Math.min(w, h) * 0.14);
  const frameThick = Math.min(0.09, Math.min(w, h) * 0.11);
  const beadR = Math.max(0.024, Math.min(w, h) * 0.045);

  if (arched) {
    const archR = w * 0.5;
    const rectH = Math.max(0.05, h - archR);
    const bottomY = -h * 0.5;
    const springY = bottomY + rectH;

    // Arched sugar-glass pane with normalized [0..1] planar UVs
    const glassShape = new THREE.Shape();
    glassShape.moveTo(-archR, bottomY);
    glassShape.lineTo(archR, bottomY);
    glassShape.lineTo(archR, springY);
    glassShape.absarc(0, springY, archR, 0, Math.PI, false);
    glassShape.closePath();

    const glassGeo = new THREE.ShapeGeometry(glassShape, 20);
    const pos = glassGeo.attributes.position;
    const uv = glassGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      uv.setXY(i, (px + archR) / w, (py - bottomY) / h);
    }
    uv.needsUpdate = true;

    const glassMesh = new THREE.Mesh(glassGeo, mats.sugarGlassWindow);
    glassMesh.position.z = frameDepth * 0.35;
    group.add(glassMesh);

    // Outer toasted gingerbread arch frame (extruded shape with window cutout)
    const outerR = archR + frameThick;
    const outerShape = new THREE.Shape();
    outerShape.moveTo(-outerR, bottomY - frameThick * 0.4);
    outerShape.lineTo(outerR, bottomY - frameThick * 0.4);
    outerShape.lineTo(outerR, springY);
    outerShape.absarc(0, springY, outerR, 0, Math.PI, false);
    outerShape.closePath();

    const holePath = new THREE.Path();
    holePath.moveTo(-archR, bottomY);
    holePath.lineTo(archR, bottomY);
    holePath.lineTo(archR, springY);
    holePath.absarc(0, springY, archR, 0, Math.PI, false);
    holePath.closePath();
    outerShape.holes.push(holePath);

    const frameGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: frameDepth,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 20
    });
    const frameMesh = new THREE.Mesh(frameGeo, mats.gingerbreadDark);
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    group.add(frameMesh);

    // Piped royal-icing arch outline
    const borderPts: THREE.Vector3[] = [];
    const bz = frameDepth + beadR * 0.65;
    const br = archR + frameThick * 0.55;
    borderPts.push(new THREE.Vector3(-br, bottomY, bz));
    borderPts.push(new THREE.Vector3(-br, springY, bz));
    const archSegments = 12;
    for (let i = 1; i <= archSegments; i++) {
      const ang = Math.PI - (i / archSegments) * Math.PI;
      borderPts.push(new THREE.Vector3(Math.cos(ang) * br, springY + Math.sin(ang) * br, bz));
    }
    borderPts.push(new THREE.Vector3(br, bottomY, bz));

    const icingOutline = createIcingBeadLine(borderPts, beadR, beadR * 1.68, mats.royalIcing);
    group.add(icingOutline);

    // Jewel gumdrop keystone perched at the crown of the arch
    const keystone = createGumdrop(beadR * 1.45, beadR * 1.9, mats.gumdropRuby);
    keystone.rotation.x = Math.PI * 0.5;
    keystone.position.set(0, springY + br + beadR * 0.2, frameDepth * 0.95);
    group.add(keystone);
  } else {
    // Rectangular recessed glowing sugar-glass pane
    const glassGeo = new THREE.PlaneGeometry(w, h);
    const glassMesh = new THREE.Mesh(glassGeo, mats.sugarGlassWindow);
    glassMesh.position.z = frameDepth * 0.35;
    group.add(glassMesh);

    // Toasted gingerbread 4-rail surround frame
    const railHGeo = new THREE.BoxGeometry(w + frameThick * 2, frameThick, frameDepth);
    const topRail = new THREE.Mesh(railHGeo, mats.gingerbreadDark);
    topRail.position.set(0, h * 0.5 + frameThick * 0.5, frameDepth * 0.5);
    topRail.castShadow = true;
    topRail.receiveShadow = true;
    group.add(topRail);

    const railVGeo = new THREE.BoxGeometry(frameThick, h, frameDepth);
    const leftRail = new THREE.Mesh(railVGeo, mats.gingerbreadDark);
    leftRail.position.set(-w * 0.5 - frameThick * 0.5, 0, frameDepth * 0.5);
    leftRail.castShadow = true;
    leftRail.receiveShadow = true;
    group.add(leftRail);

    const rightRail = new THREE.Mesh(railVGeo, mats.gingerbreadDark);
    rightRail.position.set(w * 0.5 + frameThick * 0.5, 0, frameDepth * 0.5);
    rightRail.castShadow = true;
    rightRail.receiveShadow = true;
    group.add(rightRail);

    // Piped royal-icing bead border around the left, top, and right edges
    const bz = frameDepth + beadR * 0.65;
    const bx = w * 0.5 + frameThick * 0.55;
    const byTop = h * 0.5 + frameThick * 0.55;
    const byBot = -h * 0.5;
    const icingOutline = createIcingBeadLine(
      [
        new THREE.Vector3(-bx, byBot, bz),
        new THREE.Vector3(-bx, byTop, bz),
        new THREE.Vector3(bx, byTop, bz),
        new THREE.Vector3(bx, byBot, bz)
      ],
      beadR,
      beadR * 1.68,
      mats.royalIcing
    );
    group.add(icingOutline);

    // Cute caramel-glaze dot accent at top center
    const crownDot = new THREE.Mesh(
      new THREE.SphereGeometry(beadR * 1.25, 10, 8),
      mats.caramelGlaze
    );
    crownDot.position.set(0, byTop + beadR * 0.15, bz + beadR * 0.2);
    crownDot.castShadow = true;
    group.add(crownDot);
  }

  // Protruding gingerbread windowsill + fluffy royal-icing snow cushion
  const sillW = w + frameThick * 3.0;
  const sillH = frameThick * 1.15;
  const sillD = frameDepth * 1.95;
  const sillMesh = new THREE.Mesh(
    new THREE.BoxGeometry(sillW, sillH, sillD),
    mats.gingerbreadDark
  );
  sillMesh.position.set(0, -h * 0.5 - sillH * 0.5, sillD * 0.5);
  sillMesh.castShadow = true;
  sillMesh.receiveShadow = true;
  group.add(sillMesh);

  // Fluffy snow-icing puff resting across the windowsill
  const snowSillGeo = new THREE.CapsuleGeometry(sillH * 0.52, Math.max(0.05, sillW * 0.78), 6, 10);
  snowSillGeo.rotateZ(Math.PI * 0.5);
  const snowSill = new THREE.Mesh(snowSillGeo, mats.royalIcing);
  snowSill.scale.set(1, 0.72, 0.92);
  snowSill.position.set(0, -h * 0.5 + sillH * 0.18, sillD * 0.72);
  snowSill.castShadow = true;
  snowSill.receiveShadow = true;
  group.add(snowSill);

  return group;
}

/**
 * Builds a plump confectioner's gumdrop dome via LatheGeometry, grounded at y = 0.
 */
export function createGumdrop(
  radius: number,
  height: number,
  material: THREE.Material
): THREE.Mesh {
  const r = Math.max(0.02, radius);
  const h = Math.max(0.03, height);

  // Authentic plump gumdrop profile: soft flat base, gentle swelling hip, tapered waist, domed crown
  const profile: Array<[number, number]> = [
    [0.0, 0.0],
    [0.84, 0.0],
    [0.95, 0.06],
    [1.0, 0.18],
    [0.98, 0.34],
    [0.91, 0.52],
    [0.8, 0.69],
    [0.64, 0.83],
    [0.44, 0.93],
    [0.22, 0.985],
    [0.0, 1.0]
  ];

  const lathePoints = profile.map(([rx, ry]) => new THREE.Vector2(rx * r, ry * h));
  const geo = new THREE.LatheGeometry(lathePoints, 24);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'gumdrop';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Deterministic PRNG for organic tree variation so pines never look like rubber-stamped clones.
 */
function createTreeRng(seed: number): () => number {
  let s = (Math.floor(seed * 9973) ^ 0x5f3759df) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Helper: builds an organically sculpted, smoothly drooping alpine spruce bough tier
 * with high radial smoothness (16-18 segs), deep multi-harmonic drooping pine fronds,
 * subtle asymmetry, and a softly tucked underside rim (zero harsh faceted low-poly cones).
 */
function createOrganicBoughTierGeometry(
  bottomRadius: number,
  topRadius: number,
  tierHeight: number,
  radialSegs: number,
  primaryLobes: number,
  phaseA: number,
  phaseB: number,
  eccentricityAngle: number,
  eccentricityAmt: number,
  droopAmount: number
): THREE.BufferGeometry {
  const heightSegs = 3;
  const ringCount = heightSegs + 1;
  const cols = radialSegs + 1;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const secondaryLobes = Math.max(3, primaryLobes - 2);
  const eccCos = Math.cos(eccentricityAngle);
  const eccSin = Math.sin(eccentricityAngle);

  // [heightT (0=top, 1=skirt rim), radiusFrac, droopWeight]
  const stations: Array<[number, number, number]> = [
    [0.0, 0.0, 0.0],
    [0.44, 0.48, 0.34],
    [0.92, 1.0, 1.0],
    [0.83, 0.58, 0.5] // Softly tucked evergreen underside
  ];

  for (let ri = 0; ri < ringCount; ri++) {
    const [hT, rFrac, droopW] = stations[ri];
    const baseR = THREE.MathUtils.lerp(topRadius, bottomRadius, rFrac);
    const baseY = (0.5 - hT) * tierHeight;

    for (let ai = 0; ai < cols; ai++) {
      const u = ai / radialSegs;
      const angle = u * Math.PI * 2;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);

      // Rich organic multi-harmonic drooping evergreen bough fronds
      const waveA = Math.sin(angle * primaryLobes + phaseA);
      const waveB = Math.cos(angle * secondaryLobes + phaseB);
      const waveC = Math.sin(angle * 2 + phaseA * 0.7);
      const boughWave = 0.54 * waveA + 0.3 * waveB + 0.16 * waveC;

      const asym = 1.0 + eccentricityAmt * (ca * eccCos + sa * eccSin);
      const radialMod = (1.0 + droopW * (0.1 + boughWave * 0.165)) * asym;
      const r = baseR * radialMod;

      const yDroop = -droopW * droopAmount * (0.56 + 0.44 * boughWave);

      vertices.push(ca * r, baseY + yDroop, sa * r);
      uvs.push(u * 2.2, 1.0 - hT);
    }
  }

  for (let ri = 0; ri < heightSegs; ri++) {
    for (let ai = 0; ai < radialSegs; ai++) {
      const a = ri * cols + ai;
      const b = a + 1;
      const c = (ri + 1) * cols + ai;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: builds a softly molded, puffed snow-blanket cushion resting ONLY on the outer
 * horizontal bough ledges & frond tips (leaving ~60% rich deep evergreen pine foliage clearly
 * visible so trees read as lush snow-dusted spruces rather than white cones!).
 */
function createSnowBlanketCapGeometry(
  bottomRadius: number,
  topRadius: number,
  tierHeight: number,
  radialSegs: number,
  primaryLobes: number,
  phaseA: number,
  phaseB: number,
  eccentricityAngle: number,
  eccentricityAmt: number,
  windAngle: number,
  droopAmount: number,
  isCrownTier: boolean
): THREE.BufferGeometry {
  const heightSegs = 2;
  const ringCount = heightSegs + 1;
  const cols = radialSegs + 1;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const secondaryLobes = Math.max(3, primaryLobes - 2);
  const eccCos = Math.cos(eccentricityAngle);
  const eccSin = Math.sin(eccentricityAngle);
  const windCos = Math.cos(windAngle);
  const windSin = Math.sin(windAngle);

  // Drapes softly over the mid-to-outer bough shoulder so deep evergreen boughs show generously above & below!
  const stations: Array<[number, number, number, number]> = isCrownTier
    ? [
        [0.02, 0.02, 0.0, 0.05],
        [0.34, 0.36, 0.24, 0.068],
        [0.6, 0.7, 0.64, 0.012]
      ]
    : [
        [0.4, 0.44, 0.28, 0.018], // Feathers smoothly out from under the evergreen upper slope
        [0.64, 0.72, 0.62, 0.065], // Plump puffed snow pillow cresting on the bough shoulder
        [0.86, 0.94, 0.94, 0.012]  // Softly rolled frosting edge leaving dark evergreen bough tips peeking out below
      ];

  for (let ri = 0; ri < ringCount; ri++) {
    const [hT, rFrac, droopW, puffThick] = stations[ri];
    const baseR = THREE.MathUtils.lerp(topRadius * 1.02, bottomRadius * 0.96, rFrac);
    const baseY = (0.5 - hT) * tierHeight;

    for (let ai = 0; ai < cols; ai++) {
      const u = ai / radialSegs;
      const angle = u * Math.PI * 2;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);

      const waveA = Math.sin(angle * primaryLobes + phaseA);
      const waveB = Math.cos(angle * secondaryLobes + phaseB);
      const waveC = Math.sin(angle * 2 + phaseA * 0.7);
      const boughWave = 0.54 * waveA + 0.3 * waveB + 0.16 * waveC;

      const asym = 1.0 + eccentricityAmt * (ca * eccCos + sa * eccSin);
      const windBias = 0.5 + 0.5 * (ca * windCos + sa * windSin);

      // Snow piles thickest atop protruding bough fronds and pulls back cleanly in the shadowed valleys
      const frondPillow = THREE.MathUtils.clamp(0.5 + 0.5 * boughWave, 0, 1);
      const lipPullback = ri === 2 ? 0.86 + 0.18 * frondPillow + 0.08 * windBias : 1.0;

      const radialMod = (1.0 + droopW * (0.095 + boughWave * 0.16)) * asym * lipPullback;
      const r = baseR * radialMod + (ri === 1 ? tierHeight * 0.025 * frondPillow : 0);

      const yDroop = -droopW * droopAmount * (0.54 + 0.44 * boughWave);
      const yLift =
        tierHeight * puffThick * (0.55 + 0.55 * frondPillow + 0.35 * windBias);

      vertices.push(ca * r, baseY + yDroop + yLift, sa * r);
      uvs.push(u * 2.0, 1.0 - hT);
    }
  }

  for (let ri = 0; ri < heightSegs; ri++) {
    for (let ai = 0; ai < radialSegs; ai++) {
      const a = ri * cols + ai;
      const b = a + 1;
      const c = (ri + 1) * cols + ai;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an organic, storybook multi-tiered snow-draped alpine spruce grounded at y = 0,
 * with lush drooping evergreen bough skirts, puffed snow-pillow ledges, subtle trunk lean,
 * varied proportions, and merged bough/snow geometries (~680-890 tris, only 3 base draw calls).
 */
export function createFrostedPineTree(
  height: number,
  radius: number,
  mats: VillageMaterials,
  withFairyLights = false,
  seed?: number
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'frostedPineTree';

  const h = Math.max(0.45, height);
  const r = Math.max(0.16, radius);
  const resolvedSeed = seed ?? h * 137.3 + r * 511.7 + (withFairyLights ? 19.3 : 3.7);
  const rng = createTreeRng(resolvedSeed);

  // Subtle organic trunk lean (restrained on grand hero centerpieces >= 4.8 tall)
  const leanScale = h >= 4.8 ? 0.015 : 0.032 + rng() * 0.028;
  const leanAngle = rng() * Math.PI * 2;
  const leanX = Math.cos(leanAngle) * leanScale;
  const leanZ = Math.sin(leanAngle) * leanScale;

  // Aspect character: slightly fuller heritage pine vs sleeker alpine spruce
  const fullness = 0.92 + rng() * 0.16;
  const windAngle = rng() * Math.PI * 2;
  const eccAngle = rng() * Math.PI * 2;
  const eccAmt = 0.045 + rng() * 0.045;

  // Gently curving pretzel-wood trunk rooted cleanly at y = 0 with subtle root flare
  const trunkH = h * 0.34;
  const trunkR = Math.max(0.038, r * 0.145);
  const trunkGeo = new THREE.CylinderGeometry(trunkR * 0.62, trunkR * 1.18, trunkH, 8, 3);
  const tPos = trunkGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const ty = tPos.getY(i) + trunkH * 0.5;
    const frac = THREE.MathUtils.clamp(ty / trunkH, 0, 1);
    const bend = frac * frac * trunkH;
    tPos.setXYZ(
      i,
      tPos.getX(i) + leanX * bend,
      tPos.getY(i),
      tPos.getZ(i) + leanZ * bend
    );
  }
  trunkGeo.computeVertexNormals();

  const trunk = new THREE.Mesh(trunkGeo, mats.pretzelWood);
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // 4 tiers for compact/medium trees, 5 lush overlapping tiers for tall alpine spruces
  const tierCount = h >= 3.3 ? 5 : 4;
  const bulbPositions: THREE.Vector3[] = [];
  const ornamentPositions: THREE.Vector3[] = [];
  const boughGeos: THREE.BufferGeometry[] = [];
  const snowGeos: THREE.BufferGeometry[] = [];
  const tierMatrix = new THREE.Matrix4();
  const tierQuat = new THREE.Quaternion();
  const tierEuler = new THREE.Euler();
  const tierPos = new THREE.Vector3();
  const unitScale = new THREE.Vector3(1, 1, 1);

  for (let idx = 0; idx < tierCount; idx++) {
    const frac = idx / (tierCount - 1);
    const yBase =
      tierCount === 5
        ? THREE.MathUtils.lerp(h * 0.12, h * 0.74, frac) + (rng() - 0.5) * h * 0.015
        : THREE.MathUtils.lerp(h * 0.13, h * 0.71, frac) + (rng() - 0.5) * h * 0.016;

    const tierH =
      tierCount === 5
        ? THREE.MathUtils.lerp(h * 0.34, h * 0.26, frac) * (0.96 + rng() * 0.08)
        : THREE.MathUtils.lerp(h * 0.37, h * 0.29, frac) * (0.96 + rng() * 0.08);

    const radiusCurve = Math.pow(1 - frac * 0.78, 0.92);
    const botR = r * fullness * radiusCurve * (0.96 + rng() * 0.08);
    const topR = idx === tierCount - 1 ? Math.max(0.012, r * 0.02) : botR * (0.24 + frac * 0.04);

    const radialSegs = idx < 2 ? 18 : 16;
    const primaryLobes = Math.max(5, 8 - Math.floor(idx * 0.8));
    const phaseA = rng() * Math.PI * 2;
    const phaseB = rng() * Math.PI * 2;
    const droopAmt = tierH * (0.16 + (1 - frac) * 0.08);

    const midY = yBase + tierH * 0.5;
    const heightFrac = midY / h;
    const cx = leanX * heightFrac * heightFrac * h * 0.85;
    const cz = leanZ * heightFrac * heightFrac * h * 0.85;

    tierPos.set(cx, midY, cz);
    tierEuler.set(leanZ * 0.55 * heightFrac, rng() * 0.35, -leanX * 0.55 * heightFrac);
    tierQuat.setFromEuler(tierEuler);
    tierMatrix.compose(tierPos, tierQuat, unitScale);

    const boughGeo = createOrganicBoughTierGeometry(
      botR,
      topR,
      tierH,
      radialSegs,
      primaryLobes,
      phaseA,
      phaseB,
      eccAngle + idx * 0.7,
      eccAmt,
      droopAmt
    );
    boughGeo.applyMatrix4(tierMatrix);
    boughGeos.push(boughGeo);

    const snowCapGeo = createSnowBlanketCapGeometry(
      botR,
      topR,
      tierH,
      radialSegs,
      primaryLobes,
      phaseA,
      phaseB,
      eccAngle + idx * 0.7,
      eccAmt,
      windAngle,
      droopAmt,
      idx === tierCount - 1
    );
    snowCapGeo.applyMatrix4(tierMatrix);
    snowGeos.push(snowCapGeo);

    if (withFairyLights && idx < tierCount - 1) {
      const lightCount = primaryLobes + 1;
      for (let k = 0; k < lightCount; k++) {
        const ang = phaseA * 0.3 + (k / lightCount) * Math.PI * 2;
        const rimR = botR * 1.02;
        const py = yBase + tierH * 0.14;
        const px = cx + Math.cos(ang) * rimR;
        const pz = cz + Math.sin(ang) * rimR;
        if (k % 2 === 0) {
          bulbPositions.push(new THREE.Vector3(px, py, pz));
        } else {
          ornamentPositions.push(new THREE.Vector3(px * 0.96, py + tierH * 0.08, pz * 0.96));
        }
      }
    }
  }

  // Merge all evergreen boughs into 1 mesh & all snow blankets into 1 mesh (dramatically cuts draw calls!)
  const mergedBoughs = new THREE.Mesh(mergeSimpleGeometries(boughGeos), mats.frostedPine);
  mergedBoughs.name = 'pineBoughs';
  mergedBoughs.castShadow = true;
  mergedBoughs.receiveShadow = true;
  group.add(mergedBoughs);

  const mergedSnow = new THREE.Mesh(mergeSimpleGeometries(snowGeos), mats.powderedSnow);
  mergedSnow.name = 'pineSnowCaps';
  mergedSnow.castShadow = true;
  mergedSnow.receiveShadow = true;
  group.add(mergedSnow);

  const tipX = leanX * h * 0.82;
  const tipZ = leanZ * h * 0.82;

  // Crown accent: warm glowing star when fairy lights are enabled, or a soft snow crown puff
  if (withFairyLights) {
    const starSize = Math.max(0.065, r * 0.14);
    const starShape = new THREE.Shape();
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const rad = i % 2 === 0 ? starSize : starSize * 0.44;
      const ang = (i / (spikes * 2)) * Math.PI * 2 - Math.PI * 0.5;
      const sx = Math.cos(ang) * rad;
      const sy = Math.sin(ang) * rad;
      if (i === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();

    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: starSize * 0.28,
      bevelEnabled: true,
      bevelThickness: starSize * 0.07,
      bevelSize: starSize * 0.05,
      bevelSegments: 2
    });
    starGeo.center();
    const starMesh = new THREE.Mesh(starGeo, mats.lanternGlow);
    starMesh.position.set(tipX, h + starSize * 0.32, tipZ);
    starMesh.castShadow = true;
    group.add(starMesh);

    if (bulbPositions.length > 0) {
      const bulbR = Math.max(0.024, r * 0.044);
      const bulbGeo = new THREE.SphereGeometry(bulbR, 7, 5);
      const bulbs = new THREE.InstancedMesh(bulbGeo, mats.lanternGlow, bulbPositions.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < bulbPositions.length; i++) {
        dummy.position.copy(bulbPositions[i]);
        dummy.scale.setScalar(0.9 + (i % 3) * 0.1);
        dummy.updateMatrix();
        bulbs.setMatrixAt(i, dummy.matrix);
      }
      bulbs.instanceMatrix.needsUpdate = true;
      bulbs.computeBoundingSphere();
      group.add(bulbs);
    }

    // Group ornaments by material into at most 3 InstancedMeshes instead of 12 individual meshes
    if (ornamentPositions.length > 0) {
      const ornamentMats = [mats.gumdropRuby, mats.gumdropAmber, mats.gumdropEmerald];
      const buckets: THREE.Vector3[][] = [[], [], []];
      for (let i = 0; i < ornamentPositions.length; i++) {
        buckets[i % 3].push(ornamentPositions[i]);
      }
      const ornR = Math.max(0.03, r * 0.055);
      const ornGeo = new THREE.SphereGeometry(ornR, 8, 6);
      const dummy = new THREE.Object3D();
      for (let b = 0; b < 3; b++) {
        if (buckets[b].length === 0) continue;
        const inst = new THREE.InstancedMesh(ornGeo, ornamentMats[b], buckets[b].length);
        for (let k = 0; k < buckets[b].length; k++) {
          dummy.position.copy(buckets[b][k]);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          inst.setMatrixAt(k, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        inst.castShadow = true;
        group.add(inst);
      }
    }
  } else {
    const tipPuff = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(0.036, r * 0.072), 10, 7),
      mats.powderedSnow
    );
    tipPuff.scale.set(1.12, 0.85, 0.96);
    tipPuff.position.set(tipX, h * 0.985, tipZ);
    tipPuff.castShadow = true;
    tipPuff.receiveShadow = true;
    group.add(tipPuff);
  }

  return group;
}
