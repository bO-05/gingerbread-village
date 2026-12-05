import * as THREE from 'three';
import type { VillageMaterials } from './materials';

function seededJitter(index: number): number {
  const s = Math.sin(index * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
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

  const sphereGeo = new THREE.SphereGeometry(safeRadius, 10, 8);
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
 * Builds a piped royal-icing scalloped eave trim centered on X from -length/2 to +length/2,
 * hanging downward in -Y along a roofline edge.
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

  // Continuous piped header bead sealing the roof edge
  const barGeo = new THREE.CylinderGeometry(r * 0.42, r * 0.42, safeLen, 10);
  barGeo.rotateZ(Math.PI * 0.5);
  const barMesh = new THREE.Mesh(barGeo, material);
  barMesh.castShadow = true;
  barMesh.receiveShadow = true;
  group.add(barMesh);

  // Hanging scalloped icing lobes
  const step = r * 1.55;
  const count = Math.max(2, Math.floor(safeLen / step));
  const actualStep = safeLen / count;

  const lobeGeo = new THREE.SphereGeometry(r * 0.78, 12, 10);
  const lobes = new THREE.InstancedMesh(lobeGeo, material, count);
  lobes.castShadow = true;
  lobes.receiveShadow = true;

  const dripIndices: number[] = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const x = -safeLen * 0.5 + (i + 0.5) * actualStep;
    const alt = i % 2 === 0 ? 1.0 : 0.88;
    const jitter = 0.94 + seededJitter(i + 11) * 0.12;
    dummy.position.set(x, -r * 0.48 * alt, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1.06 * jitter, 1.18 * alt * jitter, 0.72);
    dummy.updateMatrix();
    lobes.setMatrixAt(i, dummy.matrix);

    if (i % 3 === 1 || (i % 2 === 0 && seededJitter(i + 41) > 0.62)) {
      dripIndices.push(i);
    }
  }
  lobes.instanceMatrix.needsUpdate = true;
  lobes.computeBoundingSphere();
  group.add(lobes);

  // Delicate royal-icing icicle droplets hanging from selected scallops
  if (dripIndices.length > 0) {
    const dripGeo = new THREE.ConeGeometry(r * 0.28, r * 1.35, 8);
    dripGeo.rotateX(Math.PI);
    const drips = new THREE.InstancedMesh(dripGeo, material, dripIndices.length);
    drips.castShadow = true;
    drips.receiveShadow = true;

    for (let j = 0; j < dripIndices.length; j++) {
      const idx = dripIndices[j];
      const x = -safeLen * 0.5 + (idx + 0.5) * actualStep;
      const lenScale = 0.75 + seededJitter(idx + 73) * 0.65;
      dummy.position.set(x, -r * (0.95 + 0.52 * lenScale), 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, lenScale, 0.85);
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
 * Helper: builds a sculpted pine bough skirt with gently fluted, drooping evergreen lobes.
 */
function createScallopedConeGeometry(
  bottomRadius: number,
  topRadius: number,
  tierHeight: number,
  lobes: number,
  fluteDepth: number,
  droopAmount: number
): THREE.BufferGeometry {
  const radialSegs = lobes * 4;
  const heightSegs = 6;
  const geo = new THREE.CylinderGeometry(
    topRadius,
    bottomRadius,
    tierHeight,
    radialSegs,
    heightSegs,
    false
  );

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    if (dist < 1e-4) continue;

    // t = 0 at top of cone, 1 at bottom skirt rim
    const t = THREE.MathUtils.clamp(0.5 - y / tierHeight, 0, 1);
    const angle = Math.atan2(z, x);
    const wave = Math.cos(angle * lobes);

    // Subtle concave alpine pine sweep + scalloped bough lobes near skirt rim
    const flare = 1 + t * t * (0.12 + wave * fluteDepth);
    const droop = -t * t * droopAmount * (0.55 + 0.45 * wave);

    pos.setXYZ(i, x * flare, y + droop, z * flare);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a multi-tiered frosted alpine pine tree grounded at y = 0, with scalloped evergreen boughs,
 * fluffy powdered-snow caps on every tier, and optional warm fairy-light bulbs & jewel ornaments.
 */
export function createFrostedPineTree(
  height: number,
  radius: number,
  mats: VillageMaterials,
  withFairyLights = false
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'frostedPineTree';

  const h = Math.max(0.6, height);
  const r = Math.max(0.25, radius);

  // Salted pretzel-wood trunk rooted at y = 0
  const trunkH = h * 0.24;
  const trunkR = Math.max(0.05, r * 0.16);
  const trunkGeo = new THREE.CylinderGeometry(trunkR * 0.78, trunkR * 1.05, trunkH, 10);
  const trunk = new THREE.Mesh(trunkGeo, mats.pretzelWood);
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // 4 overlapping scalloped bough tiers with snow caps
  const tiers = [
    { yBase: h * 0.16, tierH: h * 0.34, botR: r * 1.0, topR: r * 0.26, lobes: 9, rot: 0.0 },
    { yBase: h * 0.36, tierH: h * 0.32, botR: r * 0.8, topR: r * 0.19, lobes: 8, rot: 0.42 },
    { yBase: h * 0.55, tierH: h * 0.29, botR: r * 0.58, topR: r * 0.12, lobes: 7, rot: 0.85 },
    { yBase: h * 0.72, tierH: h * 0.28, botR: r * 0.36, topR: 0.015, lobes: 6, rot: 1.25 }
  ];

  const bulbPositions: THREE.Vector3[] = [];
  const ornamentPositions: THREE.Vector3[] = [];

  for (let idx = 0; idx < tiers.length; idx++) {
    const t = tiers[idx];
    const boughGeo = createScallopedConeGeometry(
      t.botR,
      t.topR,
      t.tierH,
      t.lobes,
      0.13,
      t.tierH * 0.08
    );
    const bough = new THREE.Mesh(boughGeo, mats.frostedPine);
    bough.position.y = t.yBase + t.tierH * 0.5;
    bough.rotation.y = t.rot;
    bough.castShadow = true;
    bough.receiveShadow = true;
    group.add(bough);

    // Matching powdered-snow cap draped softly over the upper bough surface
    const snowCapGeo = createScallopedConeGeometry(
      t.botR * 0.96,
      Math.max(0.01, t.topR * 0.98),
      t.tierH * 0.64,
      t.lobes,
      0.15,
      t.tierH * 0.09
    );
    const snowCap = new THREE.Mesh(snowCapGeo, mats.powderedSnow);
    snowCap.position.y = t.yBase + t.tierH * 0.69;
    snowCap.rotation.y = t.rot + 0.06;
    snowCap.castShadow = true;
    snowCap.receiveShadow = true;
    group.add(snowCap);

    if (withFairyLights && idx < tiers.length - 1) {
      const lightCount = t.lobes;
      for (let k = 0; k < lightCount; k++) {
        const ang = t.rot + (k / lightCount) * Math.PI * 2;
        const rimR = t.botR * 1.04;
        const py = t.yBase + t.tierH * 0.12;
        if (k % 2 === 0) {
          bulbPositions.push(new THREE.Vector3(Math.cos(ang) * rimR, py, Math.sin(ang) * rimR));
        } else {
          ornamentPositions.push(
            new THREE.Vector3(Math.cos(ang) * rimR * 0.96, py + t.tierH * 0.08, Math.sin(ang) * rimR * 0.96)
          );
        }
      }
    }
  }

  // Crown accent: warm caramel star when fairy lights are enabled, or a fluffy snow puff otherwise
  if (withFairyLights) {
    const starSize = Math.max(0.07, r * 0.14);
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
      depth: starSize * 0.3,
      bevelEnabled: true,
      bevelThickness: starSize * 0.08,
      bevelSize: starSize * 0.06,
      bevelSegments: 2
    });
    starGeo.center();
    const starMesh = new THREE.Mesh(starGeo, mats.caramelGlaze);
    starMesh.position.y = h + starSize * 0.45;
    starMesh.castShadow = true;
    group.add(starMesh);

    // Fairy-light glowing bulbs
    if (bulbPositions.length > 0) {
      const bulbR = Math.max(0.025, r * 0.045);
      const bulbGeo = new THREE.SphereGeometry(bulbR, 8, 6);
      const bulbs = new THREE.InstancedMesh(bulbGeo, mats.lanternGlow, bulbPositions.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < bulbPositions.length; i++) {
        dummy.position.copy(bulbPositions[i]);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        bulbs.setMatrixAt(i, dummy.matrix);
      }
      bulbs.instanceMatrix.needsUpdate = true;
      bulbs.computeBoundingSphere();
      group.add(bulbs);
    }

    // Jewel gumdrop ornaments alternating ruby / amber / emerald
    const ornamentMats = [mats.gumdropRuby, mats.gumdropAmber, mats.gumdropEmerald];
    const ornR = Math.max(0.032, r * 0.058);
    for (let i = 0; i < ornamentPositions.length; i++) {
      const orn = new THREE.Mesh(
        new THREE.SphereGeometry(ornR, 10, 8),
        ornamentMats[i % ornamentMats.length]
      );
      orn.position.copy(ornamentPositions[i]);
      orn.castShadow = true;
      group.add(orn);
    }
  } else {
    const tipPuff = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(0.04, r * 0.08), 10, 8),
      mats.royalIcing
    );
    tipPuff.position.y = h * 0.99;
    tipPuff.castShadow = true;
    group.add(tipPuff);
  }

  return group;
}
