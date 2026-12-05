import * as THREE from 'three';
import type { VillageMood } from '../../types/village';
import type { VillageMaterials } from '../materials';
import {
  createFrostedPineTree,
  createGumdrop,
  createIcingBeadLine,
  createPipedWindow,
  createScallopedEaves
} from '../geometryHelpers';
import {
  type BuiltLandmark,
  createArchedDoor,
  createGableRoofAssembly,
  createShopAwning,
  createSnowFoundationSkirt,
  createVillageLantern,
  createWaferChimney,
  finalizeLandmarkMeshes
} from './shared';

/**
 * Builds Peppermint Apothecary at (-8.8, 0, 5.2), rotY = 2.15.
 * Cozy storybook cottage with asymmetric steeply pitched catslide roof, front dormer window,
 * curved candy-cane doorway arch studded with glowing elixir jewels, hanging peppermint shingle sign,
 * gumdrop flowerbox, pretzel firewood stack, and stone-wafer chimney (ChimneyAnchor).
 */
export function buildPeppermintApothecary(mats: VillageMaterials): BuiltLandmark {
  const root = new THREE.Group();
  root.name = 'landmark_apothecary';
  root.position.set(-8.8, 0, 5.2);
  root.rotation.y = 2.15;

  // 1. Soft snow & royal-icing foundation skirt
  root.add(createSnowFoundationSkirt(1.92, 1.66, mats, 404, 20));

  // 2. Cottage main body + wafer-cobble wainscot plinth
  const bodyW = 2.94;
  const bodyH = 1.72;
  const bodyD = 2.34;

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW + 0.14, 0.28, bodyD + 0.14),
    mats.waferCobble
  );
  plinth.position.y = 0.14;
  root.add(plinth);

  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW, bodyH, bodyD),
    mats.gingerbreadWall
  );
  walls.position.y = bodyH * 0.5 + 0.08;
  root.add(walls);

  // Corner toasted pilasters + vertical royal-icing bead corners
  const pilGeo = new THREE.BoxGeometry(0.16, bodyH + 0.1, 0.16);
  const corners: Array<[number, number]> = [
    [-bodyW * 0.5, bodyD * 0.5],
    [bodyW * 0.5, bodyD * 0.5],
    [-bodyW * 0.5, -bodyD * 0.5],
    [bodyW * 0.5, -bodyD * 0.5]
  ];
  for (const [cx, cz] of corners) {
    const pil = new THREE.Mesh(pilGeo, mats.gingerbreadDark);
    pil.position.set(cx, bodyH * 0.5 + 0.08, cz);
    root.add(pil);

    root.add(
      createIcingBeadLine(
        [
          new THREE.Vector3(cx + Math.sign(cx) * 0.085, 0.18, cz + Math.sign(cz) * 0.085),
          new THREE.Vector3(cx + Math.sign(cx) * 0.085, bodyH + 0.08, cz + Math.sign(cz) * 0.085)
        ],
        0.036,
        0.075,
        mats.royalIcing
      )
    );
  }

  // 3. Asymmetric Steeply Pitched Storybook Roof (ridge along X, swooping lower over front +Z)
  const roofBaseY = bodyH + 0.06; // 1.78
  const ridgeZ = -0.22; // Off-center ridge creates a lush catslide front roof slope
  const ridgeY = 3.74;
  const frontEaveZ = bodyD * 0.5 + 0.36; // +1.53
  const frontEaveY = roofBaseY - 0.18; // 1.60 (cozy low overhang!)
  const backEaveZ = -bodyD * 0.5 - 0.26; // -1.43
  const backEaveY = roofBaseY + 0.06; // 1.84
  const roofLenX = bodyW + 0.52;

  // Asymmetric triangular gable infill extruded along X
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-bodyD * 0.5, roofBaseY);
  gableShape.lineTo(bodyD * 0.5, roofBaseY);
  gableShape.lineTo(ridgeZ, ridgeY);
  gableShape.closePath();
  // Shape is in (Z, Y) -> rotate around Y by +PI/2 maps shape-X to -Z, so use -Z for x-coord:
  const asymGableShape = new THREE.Shape();
  asymGableShape.moveTo(-bodyD * 0.5, roofBaseY);
  asymGableShape.lineTo(bodyD * 0.5, roofBaseY);
  asymGableShape.lineTo(-ridgeZ, ridgeY);
  asymGableShape.closePath();
  const asymGableGeo = new THREE.ExtrudeGeometry(asymGableShape, {
    depth: bodyW,
    bevelEnabled: false
  });
  asymGableGeo.translate(0, 0, -bodyW * 0.5);
  asymGableGeo.rotateY(Math.PI * 0.5);
  const asymGableMesh = new THREE.Mesh(asymGableGeo, mats.gingerbreadWall);
  root.add(asymGableMesh);

  // Front steep catslide roof slab
  const fdz = frontEaveZ - ridgeZ;
  const fdy = ridgeY - frontEaveY;
  const frontSlopeLen = Math.hypot(fdz, fdy) + 0.1;
  const frontAngle = Math.atan2(fdy, fdz);
  const frontRoof = new THREE.Mesh(
    new THREE.BoxGeometry(roofLenX, 0.11, frontSlopeLen),
    mats.gingerbreadRoof
  );
  frontRoof.position.set(0, (ridgeY + frontEaveY) * 0.5 + 0.04, (ridgeZ + frontEaveZ) * 0.5);
  frontRoof.rotation.x = frontAngle;
  root.add(frontRoof);

  // Snow blanket aligned strictly along front roof normal
  const snowNormOff = 0.082;
  const frontSnow = new THREE.Mesh(
    new THREE.BoxGeometry(roofLenX * 0.96, 0.072, frontSlopeLen * 0.85),
    mats.powderedSnow
  );
  frontSnow.position.set(
    0,
    (ridgeY + frontEaveY) * 0.5 + 0.04 + Math.cos(frontAngle) * snowNormOff + Math.sin(frontAngle) * 0.08,
    (ridgeZ + frontEaveZ) * 0.5 + Math.sin(frontAngle) * snowNormOff - Math.cos(frontAngle) * 0.08
  );
  frontSnow.rotation.x = frontAngle;
  root.add(frontSnow);

  // Back steep roof slab
  const bdz = ridgeZ - backEaveZ;
  const bdy = ridgeY - backEaveY;
  const backSlopeLen = Math.hypot(bdz, bdy) + 0.1;
  const backAngle = Math.atan2(bdy, bdz);
  const backRoof = new THREE.Mesh(
    new THREE.BoxGeometry(roofLenX, 0.11, backSlopeLen),
    mats.gingerbreadRoof
  );
  backRoof.position.set(0, (ridgeY + backEaveY) * 0.5 + 0.04, (ridgeZ + backEaveZ) * 0.5);
  backRoof.rotation.x = -backAngle;
  root.add(backRoof);

  const backSnow = new THREE.Mesh(
    new THREE.BoxGeometry(roofLenX * 0.96, 0.072, backSlopeLen * 0.85),
    mats.powderedSnow
  );
  backSnow.position.set(
    0,
    (ridgeY + backEaveY) * 0.5 + 0.04 + Math.cos(backAngle) * snowNormOff + Math.sin(backAngle) * 0.08,
    (ridgeZ + backEaveZ) * 0.5 - Math.sin(backAngle) * snowNormOff + Math.cos(backAngle) * 0.08
  );
  backSnow.rotation.x = -backAngle;
  root.add(backSnow);

  // Frosted ridge roll + jewel gumdrop shingle studs along the roof ridge
  const ridgeRoll = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.088, roofLenX - 0.1, 6, 12),
    mats.royalIcing
  );
  ridgeRoll.rotation.z = Math.PI * 0.5;
  ridgeRoll.position.set(0, ridgeY + 0.11, ridgeZ);
  root.add(ridgeRoll);

  const ridgeGems = [
    mats.gumdropPlum,
    mats.gumdropEmerald,
    mats.gumdropRuby,
    mats.gumdropSky,
    mats.gumdropAmber
  ];
  const ridgeDropCount = 7;
  for (let i = 0; i < ridgeDropCount; i++) {
    const gx = -roofLenX * 0.43 + (i / (ridgeDropCount - 1)) * (roofLenX * 0.86);
    const drop = createGumdrop(0.095, 0.125, ridgeGems[i % ridgeGems.length]);
    drop.position.set(gx, ridgeY + 0.16, ridgeZ);
    root.add(drop);
  }

  // Scalloped royal-icing eaves along front & back eaves + piped gable rakes on west & east sides
  const frontEaves = createScallopedEaves(roofLenX, 0.074, mats.royalIcing);
  frontEaves.position.set(0, frontEaveY + 0.02, frontEaveZ + 0.02);
  root.add(frontEaves);

  const backEaves = createScallopedEaves(roofLenX, 0.074, mats.royalIcing);
  backEaves.position.set(0, backEaveY + 0.02, backEaveZ - 0.02);
  root.add(backEaves);

  for (const sx of [-1, 1]) {
    const rx = sx * (roofLenX * 0.5 + 0.02);
    root.add(
      createIcingBeadLine(
        [
          new THREE.Vector3(rx, frontEaveY + 0.04, frontEaveZ),
          new THREE.Vector3(rx, ridgeY + 0.1, ridgeZ),
          new THREE.Vector3(rx, backEaveY + 0.04, backEaveZ)
        ],
        0.044,
        0.08,
        mats.royalIcing
      )
    );
  }

  // 4. Cozy Front Dormer Window projecting from the front slope
  const dormer = new THREE.Group();
  dormer.position.set(-0.66, 2.38, 0.72);
  root.add(dormer);

  const dormerBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.74, 0.86),
    mats.gingerbreadWall
  );
  dormer.add(dormerBox);

  const dormerRoof = createGableRoofAssembly({
    spanWidth: 0.84,
    ridgeLength: 0.9,
    ridgeHeight: 0.48,
    eaveOverhang: 0.14,
    ridgeOverhang: 0.14,
    ridgeAlongX: false,
    withRidgeGumdrops: false,
    mats
  });
  dormerRoof.position.set(0, 0.36, 0.04);
  dormer.add(dormerRoof);

  const dormerWin = createPipedWindow(0.46, 0.52, mats, true);
  dormerWin.position.set(0, -0.02, 0.43);
  dormer.add(dormerWin);

  // Dedicated glow overlay material for Apothecary reaction ("Brew Spiced Elixir")
  const apothecaryGlowMat = mats.sugarGlassWindow.clone();
  const dormerGlowPane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.42),
    apothecaryGlowMat
  );
  dormerGlowPane.position.set(0, -0.04, 0.475);
  dormerGlowPane.userData.noShadow = true;
  dormer.add(dormerGlowPane);

  // 5. Curved Candy-Cane Doorway Arch with Elixir Jewels + Arched Door
  const doorX = 0.62;
  const doorZ = bodyD * 0.5;
  const door = createArchedDoor(0.8, 1.24, mats, {
    doubleDoor: false,
    withWreath: false,
    withStep: true
  });
  door.position.set(doorX, 0.08, doorZ);
  root.add(door);

  // Curved candy-cane doorway arch tube sweeping smoothly over the portal
  const archPts: THREE.Vector3[] = [];
  const archRadius = 0.54;
  const archSpringY = 0.92;
  const archZ = doorZ + 0.16;
  archPts.push(new THREE.Vector3(doorX - archRadius, 0.08, archZ));
  archPts.push(new THREE.Vector3(doorX - archRadius, archSpringY * 0.5, archZ));
  archPts.push(new THREE.Vector3(doorX - archRadius, archSpringY, archZ));
  for (let i = 1; i <= 10; i++) {
    const a = Math.PI - (i / 10) * Math.PI;
    archPts.push(
      new THREE.Vector3(
        doorX + Math.cos(a) * archRadius,
        archSpringY + Math.sin(a) * archRadius,
        archZ
      )
    );
  }
  archPts.push(new THREE.Vector3(doorX + archRadius, archSpringY * 0.5, archZ));
  archPts.push(new THREE.Vector3(doorX + archRadius, 0.08, archZ));

  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const archGeo = new THREE.TubeGeometry(archCurve, 36, 0.068, 12, false);
  const archUv = archGeo.attributes.uv;
  for (let i = 0; i < archUv.count; i++) {
    archUv.setX(i, archUv.getX(i) * 4.5);
  }
  archUv.needsUpdate = true;
  const candyArch = new THREE.Mesh(archGeo, mats.peppermintStripe);
  root.add(candyArch);

  // Dedicated glowing elixir jewel beads framing the candy-cane doorway arch
  const elixirJewelMat = new THREE.MeshStandardMaterial({
    name: 'apothecaryElixirJewels',
    color: new THREE.Color('#ff72a6'),
    emissive: new THREE.Color('#ff4088'),
    emissiveIntensity: 0.65,
    roughness: 0.18,
    metalness: 0.05
  });
  const jewelGeo = new THREE.SphereGeometry(0.055, 10, 8);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 0.12 + (i / 6) * Math.PI * 0.76;
    const jewel = new THREE.Mesh(jewelGeo, elixirJewelMat);
    jewel.position.set(
      doorX + Math.cos(a) * (archRadius + 0.055),
      archSpringY + Math.sin(a) * (archRadius + 0.055),
      archZ + 0.045
    );
    jewel.userData.noShadow = true;
    root.add(jewel);
  }

  // 6. Front Window + Flowerbox filled with Mini Gumdrops
  const frontWin = createPipedWindow(0.84, 0.74, mats, false);
  frontWin.position.set(-0.68, 0.96, doorZ);
  root.add(frontWin);

  const frontGlowPane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.64),
    apothecaryGlowMat
  );
  frontGlowPane.position.set(-0.68, 0.96, doorZ + 0.045);
  frontGlowPane.userData.noShadow = true;
  root.add(frontGlowPane);

  // Flowerbox beneath the left front window
  const flowerBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.22, 0.28),
    mats.gingerbreadDark
  );
  flowerBox.position.set(-0.68, 0.44, doorZ + 0.15);
  root.add(flowerBox);

  const flowerMoss = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 0.08, 0.22),
    mats.frostedPine
  );
  flowerMoss.position.set(-0.68, 0.56, doorZ + 0.15);
  root.add(flowerMoss);

  const blossomMats = [
    mats.gumdropRuby,
    mats.gumdropPlum,
    mats.gumdropSky,
    mats.gumdropAmber,
    mats.gumdropEmerald
  ];
  for (let i = 0; i < 6; i++) {
    const fx = -0.68 - 0.34 + i * 0.136;
    const fz = doorZ + 0.12 + (i % 2) * 0.08;
    const bloom = createGumdrop(0.054, 0.072, blossomMats[i % blossomMats.length]);
    bloom.position.set(fx, 0.59, fz);
    root.add(bloom);
  }

  // 7. Hanging Apothecary Shingle Sign (Peppermint-Swirl Medallion)
  const signBracket = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.055, 0.055),
    mats.pretzelWood
  );
  signBracket.position.set(bodyW * 0.5 + 0.2, 1.48, doorZ - 0.22);
  root.add(signBracket);

  const signPivot = new THREE.Group();
  signPivot.position.set(bodyW * 0.5 + 0.34, 1.44, doorZ - 0.22);
  root.add(signPivot);

  const signChain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.14, 6),
    mats.brassPlaque
  );
  signChain.position.y = -0.07;
  signPivot.add(signChain);

  const medallion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.06, 22),
    mats.peppermintSwirl
  );
  medallion.rotation.x = Math.PI * 0.5;
  medallion.position.y = -0.34;
  signPivot.add(medallion);

  const medallionRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.245, 0.028, 8, 22),
    mats.brassPlaque
  );
  medallionRim.position.y = -0.34;
  signPivot.add(medallionRim);

  // Side & back windows for 360-degree craft
  const eastWin = createPipedWindow(0.62, 0.68, mats, true);
  eastWin.rotation.y = Math.PI * 0.5;
  eastWin.position.set(bodyW * 0.5, 1.0, -0.1);
  root.add(eastWin);

  const backWin = createPipedWindow(0.68, 0.68, mats, false);
  backWin.rotation.y = Math.PI;
  backWin.position.set(-0.35, 1.02, -bodyD * 0.5);
  root.add(backWin);

  // Cozy southern-facing gable window above the firewood stack so the cottage glows warmly from hero view
  const westWin = createPipedWindow(0.66, 0.72, mats, true);
  westWin.rotation.y = -Math.PI * 0.5;
  westWin.position.set(-bodyW * 0.5, 1.14, 0.05);
  root.add(westWin);

  const westAtticWin = createPipedWindow(0.46, 0.5, mats, true);
  westAtticWin.rotation.y = -Math.PI * 0.5;
  westAtticWin.position.set(-bodyW * 0.5, 2.26, -0.1);
  root.add(westAtticWin);

  // 8. Pretzel Firewood Stack tucked beside the west wall
  const woodGroup = new THREE.Group();
  woodGroup.name = 'pretzelFirewoodStack';
  woodGroup.position.set(-bodyW * 0.5 - 0.24, 0.08, 0.05);
  root.add(woodGroup);

  // Small lean-to pretzel shelter frame
  const logGeo = new THREE.CylinderGeometry(0.058, 0.062, 0.44, 8);
  logGeo.rotateZ(Math.PI * 0.5);
  const rows = [4, 3, 2];
  for (let r = 0; r < rows.length; r++) {
    const count = rows[r];
    for (let c = 0; c < count; c++) {
      const log = new THREE.Mesh(logGeo, mats.pretzelWood);
      const zOff = (c - (count - 1) * 0.5) * 0.125;
      log.position.set(0, 0.06 + r * 0.105, zOff);
      woodGroup.add(log);
    }
  }
  const woodSnow = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.075, 0.28, 4, 8),
    mats.powderedSnow
  );
  woodSnow.rotation.x = Math.PI * 0.5;
  woodSnow.position.set(0, 0.36, 0);
  woodGroup.add(woodSnow);

  // 9. Stone-Wafer Chimney with exact world ChimneyAnchor
  const chimneyBuild = createWaferChimney(0.48, 0.48, 2.25, mats);
  chimneyBuild.group.position.set(0.92, 2.02, -0.54);
  root.add(chimneyBuild.group);

  // 10. Warm cottage PointLight
  const cottageLight = new THREE.PointLight('#ffba74', 1.6, 7.8, 2);
  cottageLight.position.set(0.15, 1.65, 2.05);
  cottageLight.castShadow = false;
  root.add(cottageLight);

  root.updateMatrixWorld(true);
  const chimneyWorldPos = new THREE.Vector3();
  chimneyBuild.flueAnchor.getWorldPosition(chimneyWorldPos);

  const interactiveMeshes = finalizeLandmarkMeshes(root, 'apothecary');

  let baseGlow = 1.35;
  let brewTimer = 0;
  const brewDuration = 2.2;

  const setMoodGlow = (intensity: number): void => {
    baseGlow = Math.max(0.15, intensity);
    if (brewTimer <= 0) {
      cottageLight.intensity = baseGlow * 1.2;
      apothecaryGlowMat.emissiveIntensity = baseGlow;
      elixirJewelMat.emissiveIntensity = Math.max(0.35, baseGlow * 0.6);
    }
  };

  const triggerReaction = (): void => {
    brewTimer = brewDuration;
  };

  const update = (dt: number, elapsed: number, _mood: VillageMood): void => {
    let signSwing = Math.sin(elapsed * 1.55) * 0.08;

    if (brewTimer > 0) {
      brewTimer = Math.max(0, brewTimer - dt);
      const u = 1 - brewTimer / brewDuration;
      const env = Math.sin(u * Math.PI);
      const shimmer = 0.8 + 0.2 * Math.sin(elapsed * 18);

      cottageLight.intensity = baseGlow * (1.2 + env * 1.95 * shimmer);
      apothecaryGlowMat.emissiveIntensity = baseGlow + env * 1.65 * shimmer;
      elixirJewelMat.emissiveIntensity = Math.max(0.35, baseGlow * 0.6) + env * 2.4 * shimmer;
      signSwing += Math.sin(u * Math.PI * 5) * (1 - u) * 0.34;

      if (brewTimer === 0) {
        cottageLight.intensity = baseGlow * 1.2;
        apothecaryGlowMat.emissiveIntensity = baseGlow;
        elixirJewelMat.emissiveIntensity = Math.max(0.35, baseGlow * 0.6);
      }
    }

    signPivot.rotation.z = signSwing;
  };

  setMoodGlow(1.35);

  return {
    info: {
      id: 'apothecary',
      name: 'Peppermint Apothecary',
      subtitle: 'Botanical tonics, candied ginger root, and spiced winter elixirs',
      actionLabel: 'Brew Spiced Elixir',
      position: new THREE.Vector3(-8.8, 0, 5.2),
      cameraPosition: new THREE.Vector3(-2.5, 3.7, 1.4),
      cameraTarget: new THREE.Vector3(-8.8, 1.85, 5.2),
      object: root,
      interactiveMeshes,
      chimney: chimneyWorldPos
    },
    obstacles: [{ id: 'apothecary', x: -8.8, z: 5.2, radius: 2.4 }],
    deliveryTarget: {
      landmarkId: 'apothecary',
      name: 'Peppermint Apothecary',
      position: new THREE.Vector3(-5.9, 0, 3.5),
      lookAt: new THREE.Vector3(-8.8, 1.6, 5.2)
    },
    chimney: {
      landmarkId: 'apothecary',
      position: chimneyWorldPos,
      active: true
    },
    update,
    triggerReaction,
    setMoodGlow
  };
}

/**
 * Builds Nutcracker Toyshop at (8.8, 0, 5.2), rotY = -2.15.
 * Cheerful half-timbered gingerbread cottage with darker gingerbread timber framing,
 * colorful gumdrop trim, bay display window showcasing miniature candy blocks & frosted toy pine,
 * festive piped wreath on the door, crooked chimney (ChimneyAnchor), and striped awning.
 */
export function buildNutcrackerToyshop(mats: VillageMaterials): BuiltLandmark {
  const root = new THREE.Group();
  root.name = 'landmark_toyshop';
  root.position.set(8.8, 0, 5.2);
  root.rotation.y = -2.15;

  // 1. Soft snow & royal-icing foundation skirt
  root.add(createSnowFoundationSkirt(1.94, 1.68, mats, 505, 20));

  // 2. Half-timbered gingerbread cottage walls
  const bodyW = 2.98;
  const bodyH = 1.82;
  const bodyD = 2.42;

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW + 0.14, 0.26, bodyD + 0.14),
    mats.waferCobble
  );
  plinth.position.y = 0.13;
  root.add(plinth);

  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW, bodyH, bodyD),
    mats.gingerbreadWall
  );
  walls.position.y = bodyH * 0.5 + 0.08;
  root.add(walls);

  // Darker gingerbread half-timbering posts, horizontal cornice beams, and diagonal braces
  const timberDepth = 0.08;
  const beamH = new THREE.BoxGeometry(bodyW + 0.16, 0.13, timberDepth);
  for (const sz of [-1, 1]) {
    const topBeam = new THREE.Mesh(beamH, mats.gingerbreadDark);
    topBeam.position.set(0, bodyH + 0.04, sz * (bodyD * 0.5 + 0.02));
    root.add(topBeam);

    const midBeam = new THREE.Mesh(beamH, mats.gingerbreadDark);
    midBeam.position.set(0, 0.3, sz * (bodyD * 0.5 + 0.02));
    root.add(midBeam);
  }
  const sideBeamGeo = new THREE.BoxGeometry(timberDepth, 0.13, bodyD + 0.16);
  for (const sx of [-1, 1]) {
    const sTop = new THREE.Mesh(sideBeamGeo, mats.gingerbreadDark);
    sTop.position.set(sx * (bodyW * 0.5 + 0.02), bodyH + 0.04, 0);
    root.add(sTop);

    const sMid = new THREE.Mesh(sideBeamGeo, mats.gingerbreadDark);
    sMid.position.set(sx * (bodyW * 0.5 + 0.02), 1.06, 0);
    root.add(sMid);

    // Side wall diagonal half-timber X braces
    const braceGeo = new THREE.BoxGeometry(0.065, 0.96, 0.085);
    for (const dir of [-1, 1]) {
      const brace = new THREE.Mesh(braceGeo, mats.gingerbreadDark);
      brace.position.set(sx * (bodyW * 0.5 + 0.025), 1.46, dir * 0.62);
      brace.rotation.x = dir * 0.58;
      root.add(brace);
    }
  }

  // Vertical corner timber posts + piped royal-icing beads
  const postGeo = new THREE.BoxGeometry(0.16, bodyH + 0.1, 0.16);
  const corners: Array<[number, number]> = [
    [-bodyW * 0.5, bodyD * 0.5],
    [bodyW * 0.5, bodyD * 0.5],
    [-bodyW * 0.5, -bodyD * 0.5],
    [bodyW * 0.5, -bodyD * 0.5]
  ];
  for (const [cx, cz] of corners) {
    const post = new THREE.Mesh(postGeo, mats.gingerbreadDark);
    post.position.set(cx, bodyH * 0.5 + 0.08, cz);
    root.add(post);

    root.add(
      createIcingBeadLine(
        [
          new THREE.Vector3(cx + Math.sign(cx) * 0.085, 0.18, cz + Math.sign(cz) * 0.085),
          new THREE.Vector3(cx + Math.sign(cx) * 0.085, bodyH + 0.08, cz + Math.sign(cz) * 0.085)
        ],
        0.036,
        0.078,
        mats.royalIcing
      )
    );
  }

  // Colorful gumdrop trim studded along the front cornice timber beam
  const gumRowMats = [
    mats.gumdropRuby,
    mats.gumdropAmber,
    mats.gumdropEmerald,
    mats.gumdropSky,
    mats.gumdropPlum
  ];
  for (let i = 0; i < 9; i++) {
    const gx = -1.24 + i * 0.31;
    const drop = createGumdrop(0.056, 0.075, gumRowMats[i % gumRowMats.length]);
    drop.rotation.x = Math.PI * 0.5;
    drop.position.set(gx, bodyH + 0.04, bodyD * 0.5 + 0.07);
    root.add(drop);
  }

  // 3. Steep Front-Facing Gabled Roof (distinct orientation & pitch from Apothecary!)
  const roof = createGableRoofAssembly({
    spanWidth: bodyW,
    ridgeLength: bodyD,
    ridgeHeight: 1.88,
    eaveOverhang: 0.32,
    ridgeOverhang: 0.3,
    ridgeAlongX: false,
    withRidgeGumdrops: true,
    mats
  });
  roof.position.set(0, bodyH + 0.06, 0);
  root.add(roof);

  // Decorative half-timber chevron beams & arched window on the front gable triangle
  const gableWin = createPipedWindow(0.56, 0.64, mats, true);
  gableWin.position.set(0, bodyH + 0.84, bodyD * 0.5 + 0.01);
  root.add(gableWin);

  for (const sx of [-1, 1]) {
    const chevron = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.92, 0.07),
      mats.gingerbreadDark
    );
    chevron.position.set(sx * 0.72, bodyH + 0.54, bodyD * 0.5 + 0.03);
    chevron.rotation.z = sx * 0.42;
    root.add(chevron);
  }

  // 4. Festive Wreath Door + Striped Awning + Hanging Lantern (left front)
  const doorX = -0.78;
  const frontZ = bodyD * 0.5;
  const door = createArchedDoor(0.82, 1.28, mats, {
    doubleDoor: false,
    withWreath: true,
    withStep: true
  });
  door.position.set(doorX, 0.08, frontZ);
  root.add(door);

  const doorAwning = createShopAwning(1.16, 0.48, 0.22, mats);
  doorAwning.position.set(doorX, 1.66, frontZ + 0.02);
  root.add(doorAwning);

  const toyLanternMat = mats.lanternGlow.clone();
  const porchLantern = createVillageLantern(mats, 0.82, toyLanternMat);
  porchLantern.position.set(-0.14, 1.56, frontZ + 0.32);
  root.add(porchLantern);

  // 5. Projecting Bay Display Window showcasing miniature stacked candy blocks & frosted toy pine
  const bayX = 0.56;
  const bayGroup = new THREE.Group();
  bayGroup.position.set(bayX, 0.92, frontZ + 0.24);
  root.add(bayGroup);

  // Bay base plinth & snow-dusted display sill
  const bayBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.34, 0.56),
    mats.gingerbreadDark
  );
  bayBase.position.y = -0.54;
  bayGroup.add(bayBase);

  const bayStage = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.08, 0.58),
    mats.royalIcing
  );
  bayStage.position.y = -0.34;
  bayGroup.add(bayStage);

  // Warm illuminated toyshop interior backdrop (cloned material for reaction glow!)
  const toyBackdropMat = mats.sugarGlassWindow.clone();
  const bayBack = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 0.84),
    toyBackdropMat
  );
  bayBack.position.set(0, 0.08, -0.22);
  bayBack.userData.noShadow = true;
  bayGroup.add(bayBack);

  // Side walls of bay window + slender corner mullions
  const baySideGeo = new THREE.BoxGeometry(0.08, 0.88, 0.52);
  const bayLeft = new THREE.Mesh(baySideGeo, mats.gingerbreadDark);
  bayLeft.position.set(-0.56, 0.08, 0);
  bayGroup.add(bayLeft);

  const bayRight = new THREE.Mesh(baySideGeo, mats.gingerbreadDark);
  bayRight.position.set(0.56, 0.08, 0);
  bayGroup.add(bayRight);

  // Top bay lintel + miniature frosted bay rooflet with scalloped eaves
  const bayRoof = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.12, 0.66),
    mats.gingerbreadRoof
  );
  bayRoof.position.set(0, 0.55, 0.04);
  bayRoof.rotation.x = 0.2;
  bayGroup.add(bayRoof);

  const bayRoofSnow = new THREE.Mesh(
    new THREE.BoxGeometry(1.26, 0.075, 0.58),
    mats.powderedSnow
  );
  bayRoofSnow.position.set(0, 0.62, 0.02);
  bayRoofSnow.rotation.x = 0.2;
  bayGroup.add(bayRoofSnow);

  const bayEaves = createScallopedEaves(1.3, 0.052, mats.royalIcing);
  bayEaves.position.set(0, 0.48, 0.35);
  bayGroup.add(bayEaves);

  // Rotating Music-Box Display Stage inside the Bay Window!
  const toyTurntable = new THREE.Group();
  toyTurntable.name = 'toyshopMusicBoxTurntable';
  toyTurntable.position.set(0, -0.29, 0.04);
  bayGroup.add(toyTurntable);

  // Tiny frosted toy pine on the left of the display turntable
  const miniPine = createFrostedPineTree(0.52, 0.17, mats, true);
  miniPine.position.set(-0.24, 0, 0.02);
  toyTurntable.add(miniPine);

  // Miniature stacked candy blocks pyramid on the right of the display turntable
  const blockGeo = new THREE.BoxGeometry(0.145, 0.145, 0.145);
  const blockSpecs: Array<{ x: number; y: number; z: number; ry: number; mat: THREE.Material }> = [
    { x: 0.14, y: 0.073, z: 0.04, ry: 0.18, mat: mats.gumdropRuby },
    { x: 0.30, y: 0.073, z: 0.02, ry: -0.22, mat: mats.gumdropSky },
    { x: 0.22, y: 0.218, z: 0.03, ry: 0.42, mat: mats.gumdropAmber },
    { x: 0.22, y: 0.363, z: 0.03, ry: -0.15, mat: mats.gumdropEmerald }
  ];
  for (const bs of blockSpecs) {
    const blk = new THREE.Mesh(blockGeo, bs.mat);
    blk.position.set(bs.x, bs.y, bs.z);
    blk.rotation.y = bs.ry;
    toyTurntable.add(blk);
  }

  // Tiny peppermint-striped toy drum front-center
  const miniDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.11, 14),
    mats.peppermintStripe
  );
  miniDrum.position.set(0.02, 0.055, 0.14);
  toyTurntable.add(miniDrum);

  const drumTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.088, 0.016, 14),
    mats.royalIcing
  );
  drumTop.position.set(0.02, 0.115, 0.14);
  toyTurntable.add(drumTop);

  // Side & rear glowing windows
  const westWin = createPipedWindow(0.64, 0.68, mats, false);
  westWin.rotation.y = -Math.PI * 0.5;
  westWin.position.set(-bodyW * 0.5, 0.96, 0);
  root.add(westWin);

  const eastWin = createPipedWindow(0.64, 0.68, mats, true);
  eastWin.rotation.y = Math.PI * 0.5;
  eastWin.position.set(bodyW * 0.5, 0.96, 0);
  root.add(eastWin);

  const backWin = createPipedWindow(0.72, 0.68, mats, true);
  backWin.rotation.y = Math.PI;
  backWin.position.set(0, 1.0, -bodyD * 0.5);
  root.add(backWin);

  // 6. Whimsical Crooked Chimney with exact world ChimneyAnchor
  const chimneyBuild = createWaferChimney(0.48, 0.48, 2.24, mats, { crooked: true });
  chimneyBuild.group.position.set(-0.94, 2.08, -0.44);
  root.add(chimneyBuild.group);

  // 7. Warm Toyshop Bay PointLight
  const shopLight = new THREE.PointLight('#ffc474', 1.65, 8.0, 2);
  shopLight.position.set(0.45, 1.55, 2.15);
  shopLight.castShadow = false;
  root.add(shopLight);

  root.updateMatrixWorld(true);
  const chimneyWorldPos = new THREE.Vector3();
  chimneyBuild.flueAnchor.getWorldPosition(chimneyWorldPos);

  const interactiveMeshes = finalizeLandmarkMeshes(root, 'toyshop');

  let baseGlow = 1.35;
  let musicBoxTimer = 0;
  const musicBoxDuration = 2.6;
  let spinAngle = 0;

  const setMoodGlow = (intensity: number): void => {
    baseGlow = Math.max(0.15, intensity);
    if (musicBoxTimer <= 0) {
      shopLight.intensity = baseGlow * 1.25;
      toyBackdropMat.emissiveIntensity = baseGlow;
      toyLanternMat.emissiveIntensity = Math.max(0.8, baseGlow * 1.65);
    }
  };

  const triggerReaction = (): void => {
    musicBoxTimer = musicBoxDuration;
  };

  const update = (dt: number, elapsed: number, _mood: VillageMood): void => {
    let angularSpeed = 0.28; // Gentle music-box showcase turn
    let bobY = 0;

    if (musicBoxTimer > 0) {
      musicBoxTimer = Math.max(0, musicBoxTimer - dt);
      const u = 1 - musicBoxTimer / musicBoxDuration;
      const env = Math.sin(u * Math.PI);

      angularSpeed = 0.28 + env * 7.2;
      bobY = Math.abs(Math.sin(u * Math.PI * 6)) * env * 0.065;

      const twinkle = 0.85 + 0.15 * Math.sin(elapsed * 20);
      shopLight.intensity = baseGlow * (1.25 + env * 1.85 * twinkle);
      toyBackdropMat.emissiveIntensity = baseGlow + env * 1.75 * twinkle;
      toyLanternMat.emissiveIntensity = Math.max(0.8, baseGlow * 1.65) + env * 1.4;

      if (musicBoxTimer === 0) {
        shopLight.intensity = baseGlow * 1.25;
        toyBackdropMat.emissiveIntensity = baseGlow;
        toyLanternMat.emissiveIntensity = Math.max(0.8, baseGlow * 1.65);
      }
    }

    spinAngle += dt * angularSpeed;
    toyTurntable.rotation.y = spinAngle;
    toyTurntable.position.y = -0.29 + bobY;
  };

  setMoodGlow(1.35);

  return {
    info: {
      id: 'toyshop',
      name: 'Nutcracker Toyshop',
      subtitle: 'Clockwork sugar soldiers, candy blocks, and tin music boxes',
      actionLabel: 'Wind the Music Box',
      position: new THREE.Vector3(8.8, 0, 5.2),
      cameraPosition: new THREE.Vector3(2.5, 3.7, 1.4),
      cameraTarget: new THREE.Vector3(8.8, 1.85, 5.2),
      object: root,
      interactiveMeshes,
      chimney: chimneyWorldPos
    },
    obstacles: [{ id: 'toyshop', x: 8.8, z: 5.2, radius: 2.4 }],
    deliveryTarget: {
      landmarkId: 'toyshop',
      name: 'Nutcracker Toyshop',
      position: new THREE.Vector3(5.9, 0, 3.5),
      lookAt: new THREE.Vector3(8.8, 1.6, 5.2)
    },
    chimney: {
      landmarkId: 'toyshop',
      position: chimneyWorldPos,
      active: true
    },
    update,
    triggerReaction,
    setMoodGlow
  };
}
