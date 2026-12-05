import * as THREE from 'three';
import type { VillageMood } from '../../types/village';
import type { VillageMaterials } from '../materials';
import {
  createGumdrop,
  createIcingBeadLine,
  createScallopedEaves
} from '../geometryHelpers';
import {
  type BuiltLandmark,
  createArchedDoor,
  createCaramelStar,
  createGableRoofAssembly,
  createSnowFoundationSkirt,
  createVillageLantern,
  finalizeLandmarkMeshes
} from './shared';

/**
 * Helper: builds a tall Gothic pointed lancet stained sugar-glass window facing +Z.
 */
function createGothicLancetWindow(
  width: number,
  height: number,
  mats: VillageMaterials
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'gothicLancetWindow';

  const hw = width * 0.5;
  const bottomY = -height * 0.5;
  const springY = bottomY + height * 0.62;
  const apexY = height * 0.5;

  // Pointed Gothic stained glass shape
  const paneShape = new THREE.Shape();
  paneShape.moveTo(-hw, bottomY);
  paneShape.lineTo(hw, bottomY);
  paneShape.lineTo(hw, springY);
  paneShape.quadraticCurveTo(hw * 0.72, apexY - (apexY - springY) * 0.25, 0, apexY);
  paneShape.quadraticCurveTo(-hw * 0.72, apexY - (apexY - springY) * 0.25, -hw, springY);
  paneShape.closePath();

  const paneGeo = new THREE.ShapeGeometry(paneShape, 16);
  const pos = paneGeo.attributes.position;
  const uv = paneGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + hw) / width, (pos.getY(i) - bottomY) / height);
  }
  uv.needsUpdate = true;

  const paneMesh = new THREE.Mesh(paneGeo, mats.stainedRoseGlass);
  paneMesh.position.z = 0.04;
  paneMesh.userData.noShadow = true;
  group.add(paneMesh);

  // Extruded toasted gingerbread Gothic frame
  const ft = 0.068;
  const ohw = hw + ft;
  const outerShape = new THREE.Shape();
  outerShape.moveTo(-ohw, bottomY - ft * 0.5);
  outerShape.lineTo(ohw, bottomY - ft * 0.5);
  outerShape.lineTo(ohw, springY);
  outerShape.quadraticCurveTo(ohw * 0.72, apexY + ft * 0.6, 0, apexY + ft * 1.15);
  outerShape.quadraticCurveTo(-ohw * 0.72, apexY + ft * 0.6, -ohw, springY);
  outerShape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-hw, bottomY);
  hole.lineTo(hw, bottomY);
  hole.lineTo(hw, springY);
  hole.quadraticCurveTo(hw * 0.72, apexY - (apexY - springY) * 0.25, 0, apexY);
  hole.quadraticCurveTo(-hw * 0.72, apexY - (apexY - springY) * 0.25, -hw, springY);
  hole.closePath();
  outerShape.holes.push(hole);

  const frameGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.095,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 14
  });
  const frameMesh = new THREE.Mesh(frameGeo, mats.gingerbreadDark);
  group.add(frameMesh);

  // Delicate center vertical mullion & cross transom
  const mullion = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, height * 0.92, 0.025),
    mats.royalIcing
  );
  mullion.position.set(0, -height * 0.03, 0.055);
  group.add(mullion);

  const transom = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.92, 0.026, 0.025),
    mats.royalIcing
  );
  transom.position.set(0, springY - height * 0.14, 0.055);
  group.add(transom);

  // Piped royal-icing bead lancet arch outline
  const bz = 0.115;
  const pts: THREE.Vector3[] = [
    new THREE.Vector3(-hw - ft * 0.55, bottomY, bz),
    new THREE.Vector3(-hw - ft * 0.55, springY, bz),
    new THREE.Vector3(-hw * 0.65, springY + (apexY - springY) * 0.58, bz),
    new THREE.Vector3(0, apexY + ft * 0.75, bz),
    new THREE.Vector3(hw * 0.65, springY + (apexY - springY) * 0.58, bz),
    new THREE.Vector3(hw + ft * 0.55, springY, bz),
    new THREE.Vector3(hw + ft * 0.55, bottomY, bz)
  ];
  group.add(createIcingBeadLine(pts, 0.026, 0.052, mats.royalIcing));

  // Frosted windowsill
  const sill = new THREE.Mesh(
    new THREE.BoxGeometry(width + ft * 3, 0.08, 0.18),
    mats.royalIcing
  );
  sill.position.set(0, bottomY - 0.04, 0.09);
  group.add(sill);

  return group;
}

/**
 * Builds St. Cinnamon Chapel at (9.2, 0, -3.8), rotY = -0.6.
 * Features a steeply pitched alpine nave, Gothic stained sugar-glass lancet windows,
 * ornate piped-icing rose gable, tall slender frosted steeple (~6.85 units tall),
 * open belfry arches with a visible swinging caramel bell, and glowing front steps.
 */
export function buildCaramelChapel(mats: VillageMaterials): BuiltLandmark {
  const root = new THREE.Group();
  root.name = 'landmark_chapel';
  root.position.set(9.2, 0, -3.8);
  root.rotation.y = -0.6;

  // 1. Soft snow & royal-icing foundation skirt
  root.add(createSnowFoundationSkirt(1.74, 2.2, mats, 303, 24));

  // 2. Alpine chapel nave body & toasted foundation plinth
  const naveW = 2.48;
  const naveH = 2.22;
  const naveD = 3.16;

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(naveW + 0.16, 0.28, naveD + 0.16),
    mats.waferCobble
  );
  plinth.position.y = 0.14;
  root.add(plinth);

  const naveBody = new THREE.Mesh(
    new THREE.BoxGeometry(naveW, naveH, naveD),
    mats.gingerbreadWall
  );
  naveBody.position.y = 0.28 + naveH * 0.5;
  root.add(naveBody);

  // Side stepped gingerbread buttresses + vertical piped icing ribs
  const buttressZ = [-1.42, -0.48, 0.48, 1.42];
  for (const side of [-1, 1]) {
    for (const bz of buttressZ) {
      const buttress = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, naveH + 0.12, 0.2),
        mats.gingerbreadDark
      );
      buttress.position.set(side * (naveW * 0.5 + 0.05), 0.28 + naveH * 0.5, bz);
      root.add(buttress);

      const capSnow = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.08, 0.24),
        mats.royalIcing
      );
      capSnow.position.set(side * (naveW * 0.5 + 0.06), 0.28 + naveH + 0.07, bz);
      root.add(capSnow);

      root.add(
        createIcingBeadLine(
          [
            new THREE.Vector3(side * (naveW * 0.5 + 0.16), 0.3, bz),
            new THREE.Vector3(side * (naveW * 0.5 + 0.16), 0.28 + naveH, bz)
          ],
          0.032,
          0.075,
          mats.royalIcing
        )
      );
    }
  }

  // 3. Steep pitched overhanging alpine nave roof (ridge along Z, reaches y = 4.46)
  const naveRoof = createGableRoofAssembly({
    spanWidth: naveW,
    ridgeLength: naveD,
    ridgeHeight: 1.96,
    eaveOverhang: 0.3,
    ridgeOverhang: 0.28,
    ridgeAlongX: false,
    withRidgeGumdrops: true,
    mats
  });
  naveRoof.position.set(0, 0.28 + naveH, 0);
  root.add(naveRoof);

  // 4. Tall Gothic stained sugar-glass lancet windows along both nave sides + apse rear
  const sideWindowZ = [-0.95, 0, 0.95];
  for (const side of [-1, 1]) {
    for (const wz of sideWindowZ) {
      const lancet = createGothicLancetWindow(0.46, 1.28, mats);
      lancet.position.set(side * naveW * 0.5, 1.38, wz);
      lancet.rotation.y = side * Math.PI * 0.5;
      root.add(lancet);
    }
  }

  // Rear apse triplet lancet stained-glass composition
  const rearCenter = createGothicLancetWindow(0.56, 1.48, mats);
  rearCenter.position.set(0, 1.48, -naveD * 0.5);
  rearCenter.rotation.y = Math.PI;
  root.add(rearCenter);

  for (const rx of [-0.66, 0.66]) {
    const rearSide = createGothicLancetWindow(0.38, 1.12, mats);
    rearSide.position.set(rx, 1.32, -naveD * 0.5);
    rearSide.rotation.y = Math.PI;
    root.add(rearSide);
  }

  // 5. Glowing front steps, grand arched portal, and ornate piped-icing rose gable
  const stepMatGlow = mats.lanternGlow.clone();
  for (let s = 0; s < 3; s++) {
    const sw = 1.68 - s * 0.14;
    const sd = 0.28;
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(sw, 0.11, sd),
      mats.waferCobble
    );
    step.position.set(0, 0.055 + s * 0.105, naveD * 0.5 + 0.66 - s * 0.24);
    root.add(step);

    const stepEdgeFrost = new THREE.Mesh(
      new THREE.BoxGeometry(sw + 0.04, 0.028, 0.05),
      mats.royalIcing
    );
    stepEdgeFrost.position.set(0, 0.115 + s * 0.105, naveD * 0.5 + 0.78 - s * 0.24);
    root.add(stepEdgeFrost);
  }

  // Twin glowing step-post lanterns welcoming visitors
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.54, 0.18),
      mats.waferCobble
    );
    post.position.set(side * 0.92, 0.27, naveD * 0.5 + 0.54);
    root.add(post);

    const votive = createVillageLantern(mats, 0.72, stepMatGlow);
    votive.position.set(side * 0.92, 0.68, naveD * 0.5 + 0.54);
    root.add(votive);
  }

  // Grand double chapel doors
  const door = createArchedDoor(1.06, 1.48, mats, {
    doubleDoor: true,
    withWreath: true,
    withStep: false
  });
  door.position.set(0, 0.3, naveD * 0.5);
  root.add(door);

  // Ornate piped-icing rose window on the front gable above the portal
  const roseY = 2.66;
  const roseR = 0.44;
  const roseZ = naveD * 0.5 + 0.02;

  const roseRing = new THREE.Mesh(
    new THREE.TorusGeometry(roseR + 0.045, 0.055, 10, 28),
    mats.gingerbreadDark
  );
  roseRing.position.set(0, roseY, roseZ + 0.02);
  root.add(roseRing);

  const rosePane = new THREE.Mesh(
    new THREE.CircleGeometry(roseR, 28),
    mats.stainedRoseGlass
  );
  rosePane.position.set(0, roseY, roseZ + 0.035);
  rosePane.userData.noShadow = true;
  root.add(rosePane);

  // Ornate concentric piped-icing lace scallops + jewel gumdrops around rose gable
  const roseBeadPts: THREE.Vector3[] = [];
  const jewelMats = [mats.gumdropRuby, mats.gumdropAmber, mats.gumdropPlum, mats.gumdropSky];
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    roseBeadPts.push(
      new THREE.Vector3(
        Math.cos(a) * (roseR + 0.1),
        roseY + Math.sin(a) * (roseR + 0.1),
        roseZ + 0.055
      )
    );
    if (i < 8) {
      const ja = (i / 8) * Math.PI * 2;
      const jewel = createGumdrop(0.05, 0.068, jewelMats[i % jewelMats.length]);
      jewel.rotation.x = Math.PI * 0.5;
      jewel.position.set(
        Math.cos(ja) * (roseR + 0.18),
        roseY + Math.sin(ja) * (roseR + 0.18),
        roseZ + 0.04
      );
      root.add(jewel);
    }
  }
  root.add(createIcingBeadLine(roseBeadPts, 0.032, 0.068, mats.royalIcing));

  // Decorative piped gable filigree swags flanking the rose window
  root.add(
    createIcingBeadLine(
      [
        new THREE.Vector3(-0.98, 2.38, roseZ + 0.03),
        new THREE.Vector3(-0.62, 2.18, roseZ + 0.03),
        new THREE.Vector3(0, 2.02, roseZ + 0.03),
        new THREE.Vector3(0.62, 2.18, roseZ + 0.03),
        new THREE.Vector3(0.98, 2.38, roseZ + 0.03)
      ],
      0.036,
      0.072,
      mats.royalIcing
    )
  );

  // 6. Tall Slender Frosted Steeple (~6.85 units tall) with Open Belfry Arches & Swinging Caramel Bell
  const steepleGroup = new THREE.Group();
  steepleGroup.position.set(0, 0, 0.68);
  root.add(steepleGroup);

  const towerW = 1.18;
  const shaftBaseY = 2.85;
  const shaftH = 1.42; // top of solid base = 4.27
  const towerBase = new THREE.Mesh(
    new THREE.BoxGeometry(towerW, shaftH, towerW),
    mats.gingerbreadWall
  );
  towerBase.position.y = shaftBaseY + shaftH * 0.5;
  steepleGroup.add(towerBase);

  // Piped cornice ledge at belfry floor (y = 4.27)
  const belfryFloorY = shaftBaseY + shaftH;
  const belfryFloor = new THREE.Mesh(
    new THREE.BoxGeometry(towerW + 0.2, 0.14, towerW + 0.2),
    mats.gingerbreadDark
  );
  belfryFloor.position.y = belfryFloorY;
  steepleGroup.add(belfryFloor);

  const bHalf = towerW * 0.5 + 0.1;
  steepleGroup.add(
    createIcingBeadLine(
      [
        new THREE.Vector3(-bHalf, belfryFloorY + 0.08, bHalf),
        new THREE.Vector3(bHalf, belfryFloorY + 0.08, bHalf),
        new THREE.Vector3(bHalf, belfryFloorY + 0.08, -bHalf),
        new THREE.Vector3(-bHalf, belfryFloorY + 0.08, -bHalf),
        new THREE.Vector3(-bHalf, belfryFloorY + 0.08, bHalf)
      ],
      0.038,
      0.08,
      mats.royalIcing
    )
  );

  // Open Belfry Stage (y = 4.27 .. 5.26): 4 slender corner piers + arched belfry lintels
  const belfryH = 0.98;
  const pierOff = towerW * 0.5 - 0.1;
  const pierGeo = new THREE.BoxGeometry(0.18, belfryH, 0.18);
  const pierCoords: Array<[number, number]> = [
    [-pierOff, pierOff],
    [pierOff, pierOff],
    [pierOff, -pierOff],
    [-pierOff, -pierOff]
  ];
  for (const [px, pz] of pierCoords) {
    const pier = new THREE.Mesh(pierGeo, mats.gingerbreadDark);
    pier.position.set(px, belfryFloorY + belfryH * 0.5 + 0.04, pz);
    steepleGroup.add(pier);

    steepleGroup.add(
      createIcingBeadLine(
        [
          new THREE.Vector3(px + Math.sign(px) * 0.095, belfryFloorY + 0.1, pz + Math.sign(pz) * 0.095),
          new THREE.Vector3(px + Math.sign(px) * 0.095, belfryFloorY + belfryH + 0.04, pz + Math.sign(pz) * 0.095)
        ],
        0.028,
        0.068,
        mats.royalIcing
      )
    );
  }

  // Open belfry arched lintel beams on all 4 sides
  const belfryTopY = belfryFloorY + belfryH + 0.04;
  const archSpan = pierOff * 2;
  const lintelGeo = new THREE.BoxGeometry(archSpan + 0.22, 0.14, 0.16);
  const lintelPositions: Array<{ x: number; z: number; ry: number }> = [
    { x: 0, z: pierOff, ry: 0 },
    { x: 0, z: -pierOff, ry: 0 },
    { x: pierOff, z: 0, ry: Math.PI * 0.5 },
    { x: -pierOff, z: 0, ry: Math.PI * 0.5 }
  ];
  for (const lp of lintelPositions) {
    const lintel = new THREE.Mesh(lintelGeo, mats.gingerbreadDark);
    lintel.position.set(lp.x, belfryTopY, lp.z);
    lintel.rotation.y = lp.ry;
    steepleGroup.add(lintel);
  }

  // Pretzel-wood bell yoke beam spanning the open belfry
  const yokeBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, towerW * 0.9, 8),
    mats.pretzelWood
  );
  yokeBeam.rotation.z = Math.PI * 0.5;
  yokeBeam.position.set(0, belfryTopY - 0.16, 0);
  steepleGroup.add(yokeBeam);

  // Visible Swinging Caramel Bell (LatheGeometry with flared lip + chocolate clapper)
  const bellPivot = new THREE.Group();
  bellPivot.name = 'chapelBellPivot';
  bellPivot.position.set(0, belfryTopY - 0.16, 0);
  steepleGroup.add(bellPivot);

  const bellCrown = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.1, 0.14),
    mats.pretzelWood
  );
  bellCrown.position.y = -0.02;
  bellPivot.add(bellCrown);

  // Lathe bell profile hanging downward from y = -0.06 to y = -0.56
  const bellProfile: Array<[number, number]> = [
    [0.0, -0.06],
    [0.09, -0.07],
    [0.13, -0.14],
    [0.15, -0.26],
    [0.19, -0.39],
    [0.26, -0.50],
    [0.29, -0.55],
    [0.25, -0.56],
    [0.21, -0.51]
  ];
  const bellGeo = new THREE.LatheGeometry(
    bellProfile.map(([r, y]) => new THREE.Vector2(r, y)),
    22
  );
  bellGeo.computeVertexNormals();
  const bellMesh = new THREE.Mesh(bellGeo, mats.caramelGlaze);
  bellPivot.add(bellMesh);

  // Royal-icing decorative band around the bell skirt
  const bellTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.018, 8, 20),
    mats.royalIcing
  );
  bellTrim.rotation.x = Math.PI * 0.5;
  bellTrim.position.y = -0.47;
  bellPivot.add(bellTrim);

  // Dark chocolate clapper suspended inside bell
  const clapperRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.36, 6),
    mats.chocolateDark
  );
  clapperRod.position.y = -0.38;
  bellPivot.add(clapperRod);

  const clapperBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.056, 10, 8),
    mats.chocolateDark
  );
  clapperBall.position.y = -0.56;
  bellPivot.add(clapperBall);

  // Tall Slender Frosted Spire crowning the belfry (y = 5.31 .. 6.66)
  const spireBaseHalf = towerW * 0.62;
  const spireR = spireBaseHalf * Math.SQRT2;
  const spireH = 1.44;
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(spireR, spireH, 4),
    mats.gingerbreadRoof
  );
  spire.rotation.y = Math.PI * 0.25;
  spire.position.y = belfryTopY + spireH * 0.5 + 0.02;
  steepleGroup.add(spire);

  const spireSnow = new THREE.Mesh(
    new THREE.ConeGeometry(spireR * 0.72, spireH * 0.72, 4),
    mats.powderedSnow
  );
  spireSnow.rotation.y = Math.PI * 0.25;
  spireSnow.position.y = belfryTopY + spireH * 0.66 + 0.04;
  steepleGroup.add(spireSnow);

  // Scalloped eaves around all 4 belfry cornice edges
  const eaveLen = spireBaseHalf * 2;
  const eaveFaces: Array<{ x: number; z: number; ry: number }> = [
    { x: 0, z: spireBaseHalf, ry: 0 },
    { x: 0, z: -spireBaseHalf, ry: Math.PI },
    { x: spireBaseHalf, z: 0, ry: Math.PI * 0.5 },
    { x: -spireBaseHalf, z: 0, ry: -Math.PI * 0.5 }
  ];
  for (const ef of eaveFaces) {
    const eave = createScallopedEaves(eaveLen, 0.054, mats.royalIcing);
    eave.position.set(ef.x, belfryTopY + 0.05, ef.z);
    eave.rotation.y = ef.ry;
    steepleGroup.add(eave);
  }

  // Piped icing ridges climbing the 4 spire hips
  const spireApex = new THREE.Vector3(0, belfryTopY + spireH + 0.02, 0);
  const spireCorners = [
    new THREE.Vector3(-spireBaseHalf, belfryTopY + 0.06, spireBaseHalf),
    new THREE.Vector3(spireBaseHalf, belfryTopY + 0.06, spireBaseHalf),
    new THREE.Vector3(spireBaseHalf, belfryTopY + 0.06, -spireBaseHalf),
    new THREE.Vector3(-spireBaseHalf, belfryTopY + 0.06, -spireBaseHalf)
  ];
  for (const sc of spireCorners) {
    steepleGroup.add(createIcingBeadLine([sc, spireApex], 0.032, 0.072, mats.royalIcing));
  }

  // Glowing Spun-Caramel Star crowning the steeple (~6.88 units tall)
  const starMat = new THREE.MeshStandardMaterial({
    name: 'chapelSpunCaramelStar',
    color: new THREE.Color('#ffda7a'),
    emissive: new THREE.Color('#ffae34'),
    emissiveIntensity: 1.6,
    roughness: 0.22,
    metalness: 0.35
  });
  const starStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.038, 0.16, 8),
    mats.brassPlaque
  );
  starStem.position.y = belfryTopY + spireH + 0.08;
  steepleGroup.add(starStem);

  const spireStar = createCaramelStar(0.22, starMat);
  spireStar.position.y = belfryTopY + spireH + 0.27;
  spireStar.userData.noShadow = true;
  steepleGroup.add(spireStar);

  // 7. Warm Belfry & Rose-Gable PointLight (1 modest light, no shadows)
  const belfryLight = new THREE.PointLight('#ffc26e', 1.7, 8.8, 2);
  belfryLight.position.set(0, belfryFloorY + 0.45, 0.92);
  belfryLight.castShadow = false;
  root.add(belfryLight);

  const interactiveMeshes = finalizeLandmarkMeshes(root, 'chapel');

  // Animation & damped harmonic bell physics
  let baseGlow = 1.35;
  let ringEnergy = 0;
  let ringPhase = 0;

  const setMoodGlow = (intensity: number): void => {
    baseGlow = Math.max(0.15, intensity);
    if (ringEnergy < 0.01) {
      belfryLight.intensity = baseGlow * 1.3;
      starMat.emissiveIntensity = Math.max(0.7, baseGlow * 1.35);
      stepMatGlow.emissiveIntensity = Math.max(0.8, baseGlow * 1.65);
    }
  };

  const triggerReaction = (): void => {
    ringEnergy = 1.0;
    ringPhase = 0;
  };

  const update = (dt: number, elapsed: number, _mood: VillageMood): void => {
    // Gentle breeze sway when idle; dramatic damped harmonic swing when rung
    let bellAngle = Math.sin(elapsed * 1.35) * 0.045;
    let flashBoost = 0;

    if (ringEnergy > 0.004) {
      ringPhase += dt * 7.8;
      ringEnergy *= Math.exp(-dt * 1.05);
      const swing = Math.sin(ringPhase) * ringEnergy;
      bellAngle = swing * 0.68;

      // Warm belfry light pulses cleanly at each apex strike of the clapper
      const chimePulse = Math.pow(Math.abs(Math.sin(ringPhase)), 2) * ringEnergy;
      flashBoost = chimePulse * 2.6;

      if (ringEnergy <= 0.004) {
        ringEnergy = 0;
      }
    }

    bellPivot.rotation.x = bellAngle;
    spireStar.rotation.y = elapsed * 0.48 + ringEnergy * 2.5;

    belfryLight.intensity = baseGlow * 1.3 + flashBoost;
    starMat.emissiveIntensity = Math.max(0.7, baseGlow * 1.35) + flashBoost * 1.1;
    stepMatGlow.emissiveIntensity = Math.max(0.8, baseGlow * 1.65) + flashBoost * 0.55;
  };

  setMoodGlow(1.35);

  return {
    info: {
      id: 'chapel',
      name: 'St. Cinnamon Chapel',
      subtitle: 'Stained sugar-glass lancets beneath a ringing spun-caramel bell',
      actionLabel: 'Ring the Chapel Bell',
      position: new THREE.Vector3(9.2, 0, -3.8),
      cameraPosition: new THREE.Vector3(4.3, 4.4, 2.9),
      cameraTarget: new THREE.Vector3(9.2, 2.45, -3.8),
      object: root,
      interactiveMeshes
    },
    obstacles: [{ id: 'chapel', x: 9.2, z: -3.8, radius: 2.6 }],
    deliveryTarget: {
      landmarkId: 'chapel',
      name: 'St. Cinnamon Chapel',
      position: new THREE.Vector3(6.1, 0, -2.2),
      lookAt: new THREE.Vector3(9.2, 2.0, -3.8)
    },
    update,
    triggerReaction,
    setMoodGlow
  };
}
