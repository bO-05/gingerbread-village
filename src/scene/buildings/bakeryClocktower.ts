import * as THREE from 'three';
import type { VillageMood } from '../../types/village';
import type { VillageMaterials } from '../materials';
import {
  createCandyCane,
  createGumdrop,
  createIcingBeadLine,
  createPipedWindow,
  createScallopedEaves
} from '../geometryHelpers';
import {
  type BuiltLandmark,
  createArchedDoor,
  createCaramelStar,
  createGableRoofAssembly,
  createShopAwning,
  createSnowFoundationSkirt,
  createVillageLantern,
  createWaferChimney,
  finalizeLandmarkMeshes
} from './shared';

/**
 * Builds the hero landmark: Zuckerhaus Bakery & Clocktower at (0, 0, -8.8).
 * Features a two-story gingerbread bakery, striped display awnings with miniature pastries,
 * candy-cane porch columns, stained sugar-glass rose window, animated peppermint-swirl clockface,
 * and tall stone-wafer chimney with world-space ChimneyAnchor.
 */
export function buildBakeryClocktower(mats: VillageMaterials): BuiltLandmark {
  const root = new THREE.Group();
  root.name = 'landmark_bakery';
  root.position.set(0, 0, -8.8);
  root.rotation.y = 0;

  // 1. Grounded snow & royal-icing foundation skirt
  root.add(createSnowFoundationSkirt(2.42, 1.92, mats, 101, 24));

  // Stepped wafer-cobble bakery entrance stoop
  const stoop = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.16, 0.78),
    mats.waferCobble
  );
  stoop.position.set(0, 0.08, 1.78);
  root.add(stoop);

  const stoopIcing = createIcingBeadLine(
    [
      new THREE.Vector3(-0.88, 0.16, 2.16),
      new THREE.Vector3(0.88, 0.16, 2.16)
    ],
    0.04,
    0.075,
    mats.royalIcing
  );
  root.add(stoopIcing);

  // 2. Two-story gingerbread bakery massing
  const bodyW = 4.24;
  const lowerH = 1.72;
  const upperH = 1.18;
  const bodyD = 2.96;

  const lowerWall = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW, lowerH, bodyD),
    mats.gingerbreadWall
  );
  lowerWall.position.set(0, lowerH * 0.5, 0);
  root.add(lowerWall);

  // Upper story slight jetty overhang for authentic Alpine craft
  const upperW = bodyW + 0.16;
  const upperD = bodyD + 0.12;
  const upperWall = new THREE.Mesh(
    new THREE.BoxGeometry(upperW, upperH, upperD),
    mats.gingerbreadWall
  );
  upperWall.position.set(0, lowerH + upperH * 0.5, 0);
  root.add(upperWall);

  // Toasted dark gingerbread corner pilasters & belt course
  const pilasterGeo = new THREE.BoxGeometry(0.18, lowerH + upperH + 0.04, 0.18);
  const cornerCoords: Array<[number, number]> = [
    [-upperW * 0.5, upperD * 0.5],
    [upperW * 0.5, upperD * 0.5],
    [-upperW * 0.5, -upperD * 0.5],
    [upperW * 0.5, -upperD * 0.5]
  ];
  for (const [cx, cz] of cornerCoords) {
    const pil = new THREE.Mesh(pilasterGeo, mats.gingerbreadDark);
    pil.position.set(cx, (lowerH + upperH) * 0.5, cz);
    root.add(pil);

    // Vertical piped royal-icing beads running up each corner
    const sx = Math.sign(cx);
    const sz = Math.sign(cz);
    root.add(
      createIcingBeadLine(
        [
          new THREE.Vector3(cx + sx * 0.09, 0.12, cz + sz * 0.09),
          new THREE.Vector3(cx + sx * 0.09, lowerH + upperH, cz + sz * 0.09)
        ],
        0.042,
        0.082,
        mats.royalIcing
      )
    );
  }

  // Horizontal belt molding between 1st and 2nd story
  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(upperW + 0.16, 0.14, upperD + 0.16),
    mats.gingerbreadDark
  );
  belt.position.set(0, lowerH, 0);
  root.add(belt);

  // Piped royal-icing bead ribbon around the belt course
  const bx = upperW * 0.5 + 0.1;
  const bz = upperD * 0.5 + 0.1;
  root.add(
    createIcingBeadLine(
      [
        new THREE.Vector3(-bx, lowerH + 0.06, bz),
        new THREE.Vector3(bx, lowerH + 0.06, bz),
        new THREE.Vector3(bx, lowerH + 0.06, -bz),
        new THREE.Vector3(-bx, lowerH + 0.06, -bz),
        new THREE.Vector3(-bx, lowerH + 0.06, bz)
      ],
      0.042,
      0.088,
      mats.royalIcing
    )
  );

  // Jewel gumdrops tucked along front belt course
  const gumPalette = [mats.gumdropRuby, mats.gumdropEmerald, mats.gumdropAmber];
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) <= 1) continue;
    const drop = createGumdrop(0.062, 0.082, gumPalette[(i + 6) % gumPalette.length]);
    drop.rotation.x = Math.PI * 0.5;
    drop.position.set(i * 0.58, lowerH + 0.01, bz + 0.02);
    root.add(drop);
  }

  // 3. Steeply pitched overhanging main gabled roof (ridge along X)
  const mainRoof = createGableRoofAssembly({
    spanWidth: upperD,
    ridgeLength: upperW,
    ridgeHeight: 1.72,
    eaveOverhang: 0.34,
    ridgeOverhang: 0.28,
    ridgeAlongX: true,
    withRidgeGumdrops: true,
    mats
  });
  mainRoof.position.set(0, lowerH + upperH, 0);
  root.add(mainRoof);

  // 4. Double arched bakery door flanked by candy-cane porch pillars & warm porch lantern
  const door = createArchedDoor(1.12, 1.38, mats, {
    doubleDoor: true,
    withWreath: false,
    withStep: false
  });
  door.position.set(0, 0.16, bodyD * 0.5);
  root.add(door);

  // Candy-cane porch columns framing the entryway
  const leftCane = createCandyCane(1.62, 0.072, mats.peppermintStripe);
  leftCane.position.set(-0.78, 0.14, bodyD * 0.5 + 0.36);
  leftCane.rotation.y = Math.PI; // hook curves inward gracefully
  root.add(leftCane);

  const rightCane = createCandyCane(1.62, 0.072, mats.peppermintStripe);
  rightCane.position.set(0.78, 0.14, bodyD * 0.5 + 0.36);
  root.add(rightCane);

  // Dedicated glow material for the bakery oven hearth & porch lantern so reaction pulses locally
  const bakeryHearthMat = mats.sugarGlassWindow.clone();
  const bakeryLanternMat = mats.lanternGlow.clone();

  const porchLantern = createVillageLantern(mats, 0.95, bakeryLanternMat);
  porchLantern.position.set(0, 1.88, bodyD * 0.5 + 0.42);
  root.add(porchLantern);

  // 5. Left & right warm pastry display windows with striped awnings (bouncing on reaction!)
  const awningPivots: THREE.Group[] = [];
  const sideOffsets = [-1.42, 1.42];
  const pastryMats = [
    mats.gumdropRuby,
    mats.gumdropAmber,
    mats.gumdropPlum,
    mats.gumdropEmerald,
    mats.caramelGlaze
  ];

  for (let s = 0; s < sideOffsets.length; s++) {
    const sx = sideOffsets[s];
    const displayWin = createPipedWindow(1.06, 0.84, mats, false);
    displayWin.position.set(sx, 0.92, bodyD * 0.5);
    root.add(displayWin);

    // Warm oven-hearth backing glow pane overlaid slightly inside the display bay
    const hearthPane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.74),
      bakeryHearthMat
    );
    hearthPane.position.set(sx, 0.92, bodyD * 0.5 + 0.045);
    hearthPane.userData.noShadow = true;
    root.add(hearthPane);

    // Miniature pastries & gumdrop tarts displayed on a confectioner's exterior sill shelf
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 0.06, 0.32),
      mats.gingerbreadDark
    );
    shelf.position.set(sx, 0.47, bodyD * 0.5 + 0.18);
    root.add(shelf);

    for (let p = 0; p < 4; p++) {
      const px = sx - 0.36 + p * 0.24;
      if ((p + s) % 2 === 0) {
        // Iced pastry tart with ruby/amber gumdrop topping
        const crust = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.062, 0.055, 10),
          mats.waferCobble
        );
        crust.position.set(px, 0.525, bodyD * 0.5 + 0.22);
        root.add(crust);

        const icingDollop = createGumdrop(0.052, 0.068, pastryMats[(p + s * 2) % pastryMats.length]);
        icingDollop.position.set(px, 0.55, bodyD * 0.5 + 0.22);
        root.add(icingDollop);
      } else {
        // Frosted ring donut
        const donut = new THREE.Mesh(
          new THREE.TorusGeometry(0.055, 0.026, 8, 14),
          mats.royalIcing
        );
        donut.rotation.x = Math.PI * 0.5;
        donut.position.set(px, 0.525, bodyD * 0.5 + 0.22);
        root.add(donut);
      }
    }

    // Striped red-and-cream bakery awning
    const awningPivot = new THREE.Group();
    awningPivot.position.set(sx, 1.48, bodyD * 0.5 + 0.02);
    const awning = createShopAwning(1.24, 0.52, 0.24, mats);
    awningPivot.add(awning);
    root.add(awningPivot);
    awningPivots.push(awningPivot);

    // Upper-story arched window above each display bay
    const upperWin = createPipedWindow(0.66, 0.78, mats, true);
    upperWin.position.set(sx, lowerH + upperH * 0.52, upperD * 0.5);
    root.add(upperWin);
  }

  // Side & rear windows so the bakery glows beautifully from every orbit angle
  const westLower = createPipedWindow(0.74, 0.82, mats, false);
  westLower.rotation.y = -Math.PI * 0.5;
  westLower.position.set(-bodyW * 0.5, 0.94, 0.2);
  root.add(westLower);

  const eastLower = createPipedWindow(0.74, 0.82, mats, false);
  eastLower.rotation.y = Math.PI * 0.5;
  eastLower.position.set(bodyW * 0.5, 0.94, 0.2);
  root.add(eastLower);

  const westUpper = createPipedWindow(0.62, 0.74, mats, true);
  westUpper.rotation.y = -Math.PI * 0.5;
  westUpper.position.set(-upperW * 0.5, lowerH + upperH * 0.52, 0.2);
  root.add(westUpper);

  const eastUpper = createPipedWindow(0.62, 0.74, mats, true);
  eastUpper.rotation.y = Math.PI * 0.5;
  eastUpper.position.set(upperW * 0.5, lowerH + upperH * 0.52, 0.2);
  root.add(eastUpper);

  for (const bxBack of [-1.15, 1.15]) {
    const backWin = createPipedWindow(0.72, 0.78, mats, true);
    backWin.rotation.y = Math.PI;
    backWin.position.set(bxBack, 1.0, -bodyD * 0.5);
    root.add(backWin);
  }

  // 6. Centered Hero Clocktower rising above the roofline (~6.35 units tall)
  const towerW = 1.62;
  const towerD = 1.48;
  const towerBaseY = lowerH + 0.1;
  const towerShaftH = 3.25; // reaches y = 5.07
  const towerZ = 0.62;

  const towerGroup = new THREE.Group();
  towerGroup.position.set(0, towerBaseY, towerZ);
  root.add(towerGroup);

  const towerShaft = new THREE.Mesh(
    new THREE.BoxGeometry(towerW, towerShaftH, towerD),
    mats.gingerbreadWall
  );
  towerShaft.position.y = towerShaftH * 0.5;
  towerGroup.add(towerShaft);

  // Dark gingerbread tower corner ribs & piped icing beads
  const tCornerGeo = new THREE.BoxGeometry(0.14, towerShaftH + 0.04, 0.14);
  const tCorners: Array<[number, number]> = [
    [-towerW * 0.5, towerD * 0.5],
    [towerW * 0.5, towerD * 0.5],
    [-towerW * 0.5, -towerD * 0.5],
    [towerW * 0.5, -towerD * 0.5]
  ];
  for (const [cx, cz] of tCorners) {
    const rib = new THREE.Mesh(tCornerGeo, mats.gingerbreadDark);
    rib.position.set(cx, towerShaftH * 0.5, cz);
    towerGroup.add(rib);

    towerGroup.add(
      createIcingBeadLine(
        [
          new THREE.Vector3(cx + Math.sign(cx) * 0.07, 0.08, cz + Math.sign(cz) * 0.07),
          new THREE.Vector3(cx + Math.sign(cx) * 0.07, towerShaftH, cz + Math.sign(cz) * 0.07)
        ],
        0.036,
        0.075,
        mats.royalIcing
      )
    );
  }

  // Glowing stained-sugar-glass ROSE WINDOW centered below the clockface
  const roseY = 1.24; // world y = 3.06
  const roseR = 0.44;
  const roseZ = towerD * 0.5 + 0.02;

  const roseFrame = new THREE.Mesh(
    new THREE.TorusGeometry(roseR + 0.04, 0.055, 10, 28),
    mats.gingerbreadDark
  );
  roseFrame.position.set(0, roseY, roseZ + 0.02);
  towerGroup.add(roseFrame);

  const rosePane = new THREE.Mesh(
    new THREE.CircleGeometry(roseR, 28),
    mats.stainedRoseGlass
  );
  rosePane.position.set(0, roseY, roseZ + 0.035);
  rosePane.userData.noShadow = true;
  towerGroup.add(rosePane);

  // Piped icing ring around the rose window
  const roseBeadPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    roseBeadPts.push(
      new THREE.Vector3(
        Math.cos(a) * (roseR + 0.095),
        roseY + Math.sin(a) * (roseR + 0.095),
        roseZ + 0.055
      )
    );
  }
  towerGroup.add(createIcingBeadLine(roseBeadPts, 0.03, 0.068, mats.royalIcing));

  // Working PEPPERMINT-SWIRL CLOCKFACE with animated chocolate hour & minute hands
  const clockY = 2.48; // world y = 4.30
  const clockR = 0.52;
  const clockZ = towerD * 0.5 + 0.03;

  const clockBezel = new THREE.Mesh(
    new THREE.TorusGeometry(clockR + 0.05, 0.055, 12, 32),
    mats.brassPlaque
  );
  clockBezel.position.set(0, clockY, clockZ + 0.025);
  towerGroup.add(clockBezel);

  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(clockR, clockR, 0.05, 32),
    mats.peppermintSwirl
  );
  clockFace.rotation.x = Math.PI * 0.5;
  clockFace.position.set(0, clockY, clockZ + 0.015);
  towerGroup.add(clockFace);

  // 12 tempered dark chocolate hour pip studs
  const pipGeo = new THREE.SphereGeometry(0.028, 8, 6);
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    const isCardinal = h % 3 === 0;
    const pip = new THREE.Mesh(pipGeo, mats.chocolateDark);
    pip.scale.setScalar(isCardinal ? 1.35 : 0.9);
    pip.position.set(
      Math.sin(a) * (clockR * 0.8),
      clockY + Math.cos(a) * (clockR * 0.8),
      clockZ + 0.05
    );
    towerGroup.add(pip);
  }

  // Piped royal-icing bead wreath framing the clock bezel
  const clockBeadPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    clockBeadPts.push(
      new THREE.Vector3(
        Math.cos(a) * (clockR + 0.11),
        clockY + Math.sin(a) * (clockR + 0.11),
        clockZ + 0.04
      )
    );
  }
  towerGroup.add(createIcingBeadLine(clockBeadPts, 0.032, 0.072, mats.royalIcing));

  // Clock hand pivots (rotating around -Z for clockwise sweep when facing +Z)
  const hourHandPivot = new THREE.Group();
  hourHandPivot.position.set(0, clockY, clockZ + 0.065);
  const hourHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, clockR * 0.54, 0.024),
    mats.chocolateDark
  );
  hourHand.position.y = clockR * 0.22;
  hourHandPivot.add(hourHand);
  towerGroup.add(hourHandPivot);

  const minuteHandPivot = new THREE.Group();
  minuteHandPivot.position.set(0, clockY, clockZ + 0.088);
  const minuteHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, clockR * 0.78, 0.022),
    mats.chocolateDark
  );
  minuteHand.position.y = clockR * 0.34;
  minuteHandPivot.add(minuteHand);
  towerGroup.add(minuteHandPivot);

  const centerBoss = new THREE.Mesh(
    new THREE.SphereGeometry(0.058, 12, 8),
    mats.caramelGlaze
  );
  centerBoss.position.set(0, clockY, clockZ + 0.1);
  towerGroup.add(centerBoss);

  // Side tower mini arched louvers/windows
  for (const side of [-1, 1]) {
    const sideTowerWin = createPipedWindow(0.46, 0.62, mats, true);
    sideTowerWin.rotation.y = side * Math.PI * 0.5;
    sideTowerWin.position.set(side * towerW * 0.5, clockY - 0.1, 0);
    towerGroup.add(sideTowerWin);
  }

  // Steep frosted 4-sided pyramidal clocktower spire roof (world y = 5.07..6.38)
  const spireH = 1.28;
  const spireBaseHalf = towerW * 0.62;
  const spireRadius = spireBaseHalf * Math.SQRT2;
  const spireRoof = new THREE.Mesh(
    new THREE.ConeGeometry(spireRadius, spireH, 4),
    mats.gingerbreadRoof
  );
  spireRoof.rotation.y = Math.PI * 0.25;
  spireRoof.position.y = towerShaftH + spireH * 0.5 - 0.02;
  towerGroup.add(spireRoof);

  // Soft snow cap on upper half of spire
  const spireSnow = new THREE.Mesh(
    new THREE.ConeGeometry(spireRadius * 0.68, spireH * 0.66, 4),
    mats.powderedSnow
  );
  spireSnow.rotation.y = Math.PI * 0.25;
  spireSnow.position.y = towerShaftH + spireH * 0.68;
  towerGroup.add(spireSnow);

  // Scalloped royal-icing eaves around all 4 sides of the clocktower roofline
  const eaveLen = spireBaseHalf * 2;
  const eaveSpecs: Array<{ x: number; z: number; ry: number }> = [
    { x: 0, z: spireBaseHalf, ry: 0 },
    { x: 0, z: -spireBaseHalf, ry: Math.PI },
    { x: spireBaseHalf, z: 0, ry: Math.PI * 0.5 },
    { x: -spireBaseHalf, z: 0, ry: -Math.PI * 0.5 }
  ];
  for (const es of eaveSpecs) {
    const eaves = createScallopedEaves(eaveLen, 0.062, mats.royalIcing);
    eaves.position.set(es.x, towerShaftH + 0.02, es.z);
    eaves.rotation.y = es.ry;
    towerGroup.add(eaves);
  }

  // Piped icing ridges climbing the 4 spire hips
  const apex = new THREE.Vector3(0, towerShaftH + spireH, 0);
  const hipBases = [
    new THREE.Vector3(-spireBaseHalf, towerShaftH + 0.02, spireBaseHalf),
    new THREE.Vector3(spireBaseHalf, towerShaftH + 0.02, spireBaseHalf),
    new THREE.Vector3(spireBaseHalf, towerShaftH + 0.02, -spireBaseHalf),
    new THREE.Vector3(-spireBaseHalf, towerShaftH + 0.02, -spireBaseHalf)
  ];
  for (const hb of hipBases) {
    towerGroup.add(createIcingBeadLine([hb, apex], 0.036, 0.075, mats.royalIcing));
  }

  // Gleaming caramel star finial at peak (~6.45 units world height)
  const finialStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.045, 0.16, 8),
    mats.brassPlaque
  );
  finialStem.position.y = towerShaftH + spireH + 0.06;
  towerGroup.add(finialStem);

  const finialStar = createCaramelStar(0.18, mats.caramelGlaze);
  finialStar.position.y = towerShaftH + spireH + 0.24;
  towerGroup.add(finialStar);

  // 7. Tall stone-wafer chimney with exact world ChimneyAnchor
  const chimneyBuild = createWaferChimney(0.56, 0.56, 2.55, mats);
  chimneyBuild.group.position.set(-1.58, 2.95, -0.78);
  root.add(chimneyBuild.group);

  // 8. Warm bakery porch & hearth PointLight (1 modest light, no shadows for 60fps)
  const hearthLight = new THREE.PointLight('#ffba66', 1.85, 9.0, 2);
  hearthLight.position.set(0, 1.95, 2.45);
  hearthLight.castShadow = false;
  root.add(hearthLight);

  // Compute exact world-space chimney anchor
  root.updateMatrixWorld(true);
  const chimneyWorldPos = new THREE.Vector3();
  chimneyBuild.flueAnchor.getWorldPosition(chimneyWorldPos);

  const interactiveMeshes = finalizeLandmarkMeshes(root, 'bakery');

  // Animation & reaction state (zero allocations in update loop)
  let baseGlowIntensity = 1.35;
  let reactionTimer = 0;
  const reactionDuration = 1.5;
  let clockMinutes = 10 * 60 + 10; // Classic storybook 10:10 starting pose

  const setMoodGlow = (intensity: number): void => {
    baseGlowIntensity = Math.max(0.15, intensity);
    if (reactionTimer <= 0) {
      hearthLight.intensity = baseGlowIntensity * 1.45;
      bakeryHearthMat.emissiveIntensity = baseGlowIntensity;
      bakeryLanternMat.emissiveIntensity = Math.max(0.8, baseGlowIntensity * 1.65);
    }
  };

  const triggerReaction = (): void => {
    reactionTimer = reactionDuration;
  };

  const update = (dt: number, elapsed: number, _mood: VillageMood): void => {
    let clockSpeed = 2.4; // Gentle storybook clock progression

    if (reactionTimer > 0) {
      reactionTimer = Math.max(0, reactionTimer - dt);
      const u = 1 - reactionTimer / reactionDuration; // 0 -> 1
      const env = Math.sin(u * Math.PI); // Smooth bell envelope

      // Spin clock hands merrily
      clockSpeed = 2.4 + env * 520;

      // Pulse hearth glow warmly
      const flicker = 0.88 + 0.12 * Math.sin(elapsed * 26);
      hearthLight.intensity = baseGlowIntensity * (1.45 + env * 2.15 * flicker);
      bakeryHearthMat.emissiveIntensity = baseGlowIntensity + env * 1.65 * flicker;
      bakeryLanternMat.emissiveIntensity = Math.max(0.8, baseGlowIntensity * 1.65) + env * 1.4;

      // Joyful spring bounce on the striped bakery awnings
      const bounce = Math.sin(u * Math.PI * 4) * (1 - u) * 0.14;
      for (let i = 0; i < awningPivots.length; i++) {
        awningPivots[i].rotation.x = bounce;
        awningPivots[i].scale.set(1, 1 - bounce * 0.5, 1 + bounce * 0.3);
      }

      if (reactionTimer === 0) {
        for (let i = 0; i < awningPivots.length; i++) {
          awningPivots[i].rotation.x = 0;
          awningPivots[i].scale.set(1, 1, 1);
        }
        hearthLight.intensity = baseGlowIntensity * 1.45;
        bakeryHearthMat.emissiveIntensity = baseGlowIntensity;
        bakeryLanternMat.emissiveIntensity = Math.max(0.8, baseGlowIntensity * 1.65);
      }
    } else {
      // Subtle living hearth breath
      const breath = 1 + Math.sin(elapsed * 2.3) * 0.05;
      hearthLight.intensity = baseGlowIntensity * 1.45 * breath;
    }

    clockMinutes += dt * clockSpeed;
    const minAngle = -((clockMinutes % 60) / 60) * Math.PI * 2;
    const hourAngle = -(((clockMinutes / 60) % 12) / 12) * Math.PI * 2;
    minuteHandPivot.rotation.z = minAngle;
    hourHandPivot.rotation.z = hourAngle;

    // Gentle twinkle rotate on spire star
    finialStar.rotation.y = elapsed * 0.35;
  };

  setMoodGlow(1.35);

  return {
    info: {
      id: 'bakery',
      name: 'Zuckerhaus Bakery & Clocktower',
      subtitle: 'Hearth-baked spice loaves beneath a ticking peppermint clock',
      actionLabel: 'Stoke the Ovens',
      position: new THREE.Vector3(0, 0, -8.8),
      cameraPosition: new THREE.Vector3(3.35, 5.2, 2.5),
      cameraTarget: new THREE.Vector3(0.95, 2.85, -8.8),
      object: root,
      interactiveMeshes,
      chimney: chimneyWorldPos
    },
    obstacles: [{ id: 'bakery', x: 0, z: -8.8, radius: 3.2 }],
    deliveryTarget: {
      landmarkId: 'bakery',
      name: 'Zuckerhaus Bakery',
      position: new THREE.Vector3(0, 0, -5.0),
      lookAt: new THREE.Vector3(0, 1.6, -8.8)
    },
    chimney: {
      landmarkId: 'bakery',
      position: chimneyWorldPos,
      active: true
    },
    update,
    triggerReaction,
    setMoodGlow
  };
}
