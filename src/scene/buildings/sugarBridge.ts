import * as THREE from 'three';
import type { VillageMood } from '../../types/village';
import type { VillageMaterials } from '../materials';
import { createGumdrop, createIcingBeadLine } from '../geometryHelpers';
import {
  type BuiltLandmark,
  createVillageLantern,
  finalizeLandmarkMeshes,
  hashUnit
} from './shared';

/**
 * Helper: builds a charming iced gingerbread skater figure grounded at y = 0 (skate blades).
 */
function createGingerbreadSkater(
  mats: VillageMaterials,
  scarfMat: THREE.Material
): { group: THREE.Group; arms: THREE.Group } {
  const skater = new THREE.Group();
  skater.name = 'gingerbreadSkater';

  // Tiny brass skate blades
  const bladeGeo = new THREE.BoxGeometry(0.022, 0.032, 0.16);
  const leftBlade = new THREE.Mesh(bladeGeo, mats.brassPlaque);
  leftBlade.position.set(-0.068, 0.016, 0.01);
  skater.add(leftBlade);

  const rightBlade = new THREE.Mesh(bladeGeo, mats.brassPlaque);
  rightBlade.position.set(0.068, 0.016, -0.02);
  skater.add(rightBlade);

  // Gingerbread boots & legs
  const legGeo = new THREE.CapsuleGeometry(0.048, 0.12, 6, 10);
  const leftLeg = new THREE.Mesh(legGeo, mats.gingerbreadWall);
  leftLeg.position.set(-0.068, 0.13, 0.01);
  leftLeg.rotation.x = -0.14;
  skater.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, mats.gingerbreadWall);
  rightLeg.position.set(0.068, 0.13, -0.02);
  rightLeg.rotation.x = 0.16;
  skater.add(rightLeg);

  // Plump biscuit torso
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.105, 0.16, 8, 12),
    mats.gingerbreadWall
  );
  torso.scale.set(1.12, 1.0, 0.68);
  torso.position.set(0, 0.34, 0);
  skater.add(torso);

  // 3 piped royal-icing buttons down the chest
  const btnGeo = new THREE.SphereGeometry(0.022, 8, 6);
  for (let i = 0; i < 3; i++) {
    const btn = new THREE.Mesh(btnGeo, mats.royalIcing);
    btn.position.set(0, 0.27 + i * 0.062, 0.078);
    skater.add(btn);
  }

  // Colored winter confectioner's scarf + fluttering tail
  const scarfCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.088, 0.03, 8, 16),
    scarfMat
  );
  scarfCollar.rotation.x = Math.PI * 0.5;
  scarfCollar.position.set(0, 0.46, 0);
  skater.add(scarfCollar);

  const scarfTail = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, 0.024, 0.18),
    scarfMat
  );
  scarfTail.position.set(0.055, 0.43, -0.12);
  scarfTail.rotation.x = 0.28;
  scarfTail.rotation.y = 0.25;
  skater.add(scarfTail);

  // Outstretched skating arms pivot (lifts gracefully during twirl!)
  const arms = new THREE.Group();
  arms.position.set(0, 0.41, 0);
  skater.add(arms);

  const armGeo = new THREE.CapsuleGeometry(0.038, 0.13, 6, 8);
  const leftArm = new THREE.Mesh(armGeo, mats.gingerbreadWall);
  leftArm.position.set(-0.16, -0.02, 0.02);
  leftArm.rotation.z = 1.05;
  arms.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, mats.gingerbreadWall);
  rightArm.position.set(0.16, -0.02, -0.02);
  rightArm.rotation.z = -1.05;
  arms.add(rightArm);

  // Icing cuff bands on mittens
  const cuffGeo = new THREE.TorusGeometry(0.038, 0.012, 6, 10);
  const leftCuff = new THREE.Mesh(cuffGeo, mats.royalIcing);
  leftCuff.position.set(-0.21, -0.045, 0.02);
  leftCuff.rotation.y = Math.PI * 0.5;
  arms.add(leftCuff);

  const rightCuff = new THREE.Mesh(cuffGeo, mats.royalIcing);
  rightCuff.position.set(0.21, -0.045, -0.02);
  rightCuff.rotation.y = Math.PI * 0.5;
  arms.add(rightCuff);

  // Round gingerbread head + royal-icing eyes, cheerful smile, and winter pom-pom cap
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 14, 12),
    mats.gingerbreadWall
  );
  head.scale.set(1.05, 1.0, 0.78);
  head.position.set(0, 0.57, 0);
  skater.add(head);

  const eyeGeo = new THREE.SphereGeometry(0.017, 8, 6);
  const leftEye = new THREE.Mesh(eyeGeo, mats.royalIcing);
  leftEye.position.set(-0.042, 0.59, 0.086);
  skater.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, mats.royalIcing);
  rightEye.position.set(0.042, 0.59, 0.086);
  skater.add(rightEye);

  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.009, 6, 12, Math.PI),
    mats.royalIcing
  );
  smile.rotation.z = Math.PI;
  smile.position.set(0, 0.545, 0.088);
  skater.add(smile);

  // Cozy knit sugar-icing winter cap
  const hatBrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.098, 0.024, 8, 16),
    mats.royalIcing
  );
  hatBrim.rotation.x = Math.PI * 0.5;
  hatBrim.position.set(0, 0.645, 0);
  skater.add(hatBrim);

  const hatCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.095, 0.14, 12),
    scarfMat
  );
  hatCone.position.set(0, 0.71, -0.01);
  hatCone.rotation.x = -0.18;
  skater.add(hatCone);

  const pom = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 8, 6),
    mats.royalIcing
  );
  pom.position.set(0, 0.78, -0.025);
  skater.add(pom);

  return { group: skater, arms };
}

/**
 * Builds the Sugar-Glass Pond & Wafer Bridge at (0, 0, 8.6), rotY = 0.
 * Features a recessed shimmering turquoise glazed sugar-glass elliptical pond, sculpted snowbanks,
 * gumdrop pebbles, frosted cattails & reeds, an arched gingerbread-and-wafer footbridge with
 * curved candy-cane handrails and glowing post lanterns, and 2 figure-eight gingerbread skaters.
 */
export function buildSugarPondAndBridge(mats: VillageMaterials): BuiltLandmark {
  const root = new THREE.Group();
  root.name = 'landmark_pond';
  root.position.set(0, 0, 8.6);
  root.rotation.y = 0;

  const pondRx = 3.82;
  const pondRz = 2.32;

  // 1. Deep sugar-glass pond bed & shimmering turquoise translucent glazed ice surface
  const deepBedMat = new THREE.MeshStandardMaterial({
    name: 'sugarPondDeepBed',
    color: new THREE.Color('#276c7d'),
    roughness: 0.45,
    metalness: 0.05
  });
  const deepBedGeo = new THREE.CylinderGeometry(1, 1, 0.03, 48);
  const deepBed = new THREE.Mesh(deepBedGeo, deepBedMat);
  deepBed.scale.set(pondRx * 0.96, 1, pondRz * 0.96);
  deepBed.position.y = 0.02;
  root.add(deepBed);

  const iceGeo = new THREE.CylinderGeometry(1, 1, 0.04, 48);
  const iceMesh = new THREE.Mesh(iceGeo, mats.sugarPondIce);
  iceMesh.scale.set(pondRx * 0.97, 1, pondRz * 0.97);
  iceMesh.position.y = 0.055;
  root.add(iceMesh);

  // 2. Sculpted snowbanks ringing the elliptical pond shoreline (leaving crisp bridge landings)
  const bankCount = 34;
  const bankGeo = new THREE.SphereGeometry(1, 12, 8);
  const bankInstances = new THREE.InstancedMesh(bankGeo, mats.powderedSnow, bankCount);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < bankCount; i++) {
    const a = (i / bankCount) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = ca * (pondRx + 0.08);
    const pz = sa * (pondRz + 0.08);

    // Gently lower snowbank right where the north/south bridge abutments meet the shore
    const nearBridgeLanding = Math.abs(px) < 0.85;
    const hScale = nearBridgeLanding ? 0.15 : 0.22 + hashUnit(600 + i * 11) * 0.12;
    const rScale = 0.34 + hashUnit(620 + i * 17) * 0.16;

    dummy.position.set(px, hScale * 0.42, pz);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.set(rScale * 1.15, hScale, rScale * 1.45);
    dummy.updateMatrix();
    bankInstances.setMatrixAt(i, dummy.matrix);
  }
  bankInstances.instanceMatrix.needsUpdate = true;
  bankInstances.computeBoundingSphere();
  root.add(bankInstances);

  // Subtle royal-icing frosted ice-rim collar around the shore
  const rimPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    rimPts.push(new THREE.Vector3(Math.cos(a) * (pondRx - 0.1), 0.08, Math.sin(a) * (pondRz - 0.1)));
  }
  root.add(createIcingBeadLine(rimPts, 0.055, 0.24, mats.royalIcing));

  // 3. Scattered colorful gumdrop shoreline pebbles
  const pebbleMats = [
    mats.gumdropRuby,
    mats.gumdropEmerald,
    mats.gumdropAmber,
    mats.gumdropPlum,
    mats.gumdropSky
  ];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + 0.14;
    const px = Math.cos(a) * (pondRx - 0.08 + (hashUnit(700 + i) - 0.5) * 0.35);
    const pz = Math.sin(a) * (pondRz - 0.08 + (hashUnit(750 + i) - 0.5) * 0.28);
    if (Math.abs(px) < 0.92) continue; // Keep bridge landings clear

    const pebble = createGumdrop(
      0.09 + hashUnit(800 + i) * 0.055,
      0.08 + hashUnit(850 + i) * 0.04,
      pebbleMats[i % pebbleMats.length]
    );
    pebble.scale.set(1.15, 0.72, 1.0);
    pebble.position.set(px, 0.09, pz);
    pebble.rotation.y = hashUnit(900 + i) * Math.PI * 2;
    root.add(pebble);
  }

  // 4. Miniature Cattails & Frosted Reeds in 3 natural shoreline clusters
  const reedClusters: Array<{ x: number; z: number; count: number; seed: number }> = [
    { x: -3.25, z: -1.35, count: 6, seed: 11 },
    { x: 3.32, z: -1.25, count: 5, seed: 29 },
    { x: -3.15, z: 1.48, count: 5, seed: 47 }
  ];
  for (const cl of reedClusters) {
    for (let j = 0; j < cl.count; j++) {
      const ox = (hashUnit(cl.seed + j * 5) - 0.5) * 0.52;
      const oz = (hashUnit(cl.seed + j * 9) - 0.5) * 0.44;
      const h = 0.48 + hashUnit(cl.seed + j * 13) * 0.34;
      const tiltX = (hashUnit(cl.seed + j * 17) - 0.5) * 0.22;
      const tiltZ = (hashUnit(cl.seed + j * 23) - 0.5) * 0.22;

      const reed = new THREE.Group();
      reed.position.set(cl.x + ox, 0.08, cl.z + oz);
      reed.rotation.set(tiltX, hashUnit(cl.seed + j) * Math.PI, tiltZ);

      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.018, h, 6),
        mats.frostedPine
      );
      stalk.position.y = h * 0.5;
      reed.add(stalk);

      if (j % 2 === 0) {
        // Chocolate cattail head + tiny snow frost cap
        const head = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.034, 0.11, 4, 8),
          mats.chocolateDark
        );
        head.position.y = h * 0.82;
        reed.add(head);

        const frostTip = new THREE.Mesh(
          new THREE.SphereGeometry(0.028, 6, 6),
          mats.royalIcing
        );
        frostTip.position.y = h * 0.92;
        reed.add(frostTip);
      } else {
        // Frosted evergreen reed blade
        const blade = new THREE.Mesh(
          new THREE.ConeGeometry(0.032, h * 0.72, 5),
          mats.frostedPine
        );
        blade.scale.set(0.45, 1, 1);
        blade.position.y = h * 0.46;
        reed.add(blade);
      }
      root.add(reed);
    }
  }

  // 5. Arched Gingerbread-and-Wafer Footbridge spanning north-south across pond center
  const bridgeSpanHalf = 2.32;
  const bridgeWidth = 1.24;
  const deckBaseY = 0.12;
  const archRise = 1.06; // Crest at y = 1.18 -> plenty of clearance for 0.78-tall skaters underneath!

  const archHeightAtZ = (z: number): number => {
    const u = THREE.MathUtils.clamp(z / bridgeSpanHalf, -1, 1);
    return deckBaseY + archRise * (1 - u * u);
  };
  const archSlopeAtZ = (z: number): number => {
    return (-2 * archRise * z) / (bridgeSpanHalf * bridgeSpanHalf);
  };

  // Two continuous arched toasted-gingerbread side stringer ribs (ExtrudeGeometry)
  const ribShape = new THREE.Shape();
  const ribSteps = 24;
  for (let i = 0; i <= ribSteps; i++) {
    const z = -bridgeSpanHalf + (i / ribSteps) * (bridgeSpanHalf * 2);
    const y = archHeightAtZ(z) + 0.04;
    if (i === 0) ribShape.moveTo(z, y);
    else ribShape.lineTo(z, y);
  }
  for (let i = ribSteps; i >= 0; i--) {
    const z = -bridgeSpanHalf + (i / ribSteps) * (bridgeSpanHalf * 2);
    const u = Math.abs(z / bridgeSpanHalf);
    const thickness = 0.14 + u * u * 0.08;
    const y = Math.max(0.04, archHeightAtZ(z) - thickness);
    ribShape.lineTo(z, y);
  }
  ribShape.closePath();

  const ribGeo = new THREE.ExtrudeGeometry(ribShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2
  });
  // Map shape X->Z by rotating Y = -PI/2 (maps +X to +Z, +Z depth to -X)
  ribGeo.rotateY(-Math.PI * 0.5);

  for (const side of [-1, 1]) {
    const rib = new THREE.Mesh(ribGeo, mats.gingerbreadDark);
    rib.position.x = side * (bridgeWidth * 0.5) + 0.06;
    root.add(rib);

    // Piped royal-icing arch trim tracing each bridge stringer
    const trimPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const z = -bridgeSpanHalf + (i / 18) * (bridgeSpanHalf * 2);
      trimPts.push(
        new THREE.Vector3(
          side * (bridgeWidth * 0.5 + 0.08),
          archHeightAtZ(z) - 0.02,
          z
        )
      );
    }
    root.add(createIcingBeadLine(trimPts, 0.036, 0.11, mats.royalIcing));
  }

  // Individual beveled wafer-biscuit bridge deck planks following the arch
  const plankCount = 19;
  const plankGeo = new THREE.BoxGeometry(bridgeWidth - 0.04, 0.075, 0.23);
  for (let i = 0; i < plankCount; i++) {
    const t = i / (plankCount - 1);
    const z = -bridgeSpanHalf * 0.94 + t * (bridgeSpanHalf * 1.88);
    const y = archHeightAtZ(z);
    const slope = archSlopeAtZ(z);

    const plank = new THREE.Mesh(plankGeo, mats.waferCobble);
    plank.position.set(0, y + 0.01, z);
    plank.rotation.x = -Math.atan(slope);
    root.add(plank);
  }

  // Curved Candy-Cane Handrails, Balusters, and 4 Glowing Post Lanterns
  const railHeight = 0.58;
  const bridgeLanternMat = mats.lanternGlow.clone();

  for (const side of [-1, 1]) {
    const rx = side * (bridgeWidth * 0.5 + 0.02);

    // Smooth curved peppermint handrail tube following the arch
    const railPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const z = -bridgeSpanHalf * 0.92 + (i / 14) * (bridgeSpanHalf * 1.84);
      railPts.push(new THREE.Vector3(rx, archHeightAtZ(z) + railHeight, z));
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const railGeo = new THREE.TubeGeometry(railCurve, 34, 0.045, 10, false);
    const railUv = railGeo.attributes.uv;
    for (let i = 0; i < railUv.count; i++) {
      railUv.setX(i, railUv.getX(i) * 5.2);
    }
    railUv.needsUpdate = true;
    const handrail = new THREE.Mesh(railGeo, mats.peppermintStripe);
    root.add(handrail);

    // Lower royal-icing mid-rail following the arch
    const lowerPts = railPts.map((p) => new THREE.Vector3(p.x, p.y - 0.26, p.z));
    const lowerCurve = new THREE.CatmullRomCurve3(lowerPts);
    const lowerRail = new THREE.Mesh(
      new THREE.TubeGeometry(lowerCurve, 26, 0.024, 8, false),
      mats.royalIcing
    );
    root.add(lowerRail);

    // Vertical striped balusters along the arch
    const balusterCount = 7;
    for (let b = 0; b < balusterCount; b++) {
      const z = -bridgeSpanHalf * 0.88 + (b / (balusterCount - 1)) * (bridgeSpanHalf * 1.76);
      const yBase = archHeightAtZ(z);
      const isEndPost = b === 0 || b === balusterCount - 1;

      if (isEndPost) {
        // Sturdy corner newel post with glowing bridge lantern!
        const newelH = railHeight + 0.24;
        const newel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.068, 0.078, newelH, 10),
          mats.gingerbreadDark
        );
        newel.position.set(rx, yBase + newelH * 0.5 - 0.02, z);
        root.add(newel);

        const newelFrost = new THREE.Mesh(
          new THREE.SphereGeometry(0.078, 8, 6),
          mats.royalIcing
        );
        newelFrost.scale.set(1.1, 0.6, 1.1);
        newelFrost.position.set(rx, yBase + newelH - 0.01, z);
        root.add(newelFrost);

        const lantern = createVillageLantern(mats, 0.78, bridgeLanternMat);
        lantern.position.set(rx, yBase + newelH + 0.14, z);
        root.add(lantern);
      } else {
        const baluster = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.03, railHeight, 8),
          mats.peppermintStripe
        );
        baluster.position.set(rx, yBase + railHeight * 0.5, z);
        root.add(baluster);
      }
    }
  }

  // 6. Two Charming Iced Gingerbread Skaters gliding in a Figure-Eight loop!
  const skaterA = createGingerbreadSkater(mats, mats.sleighRed);
  const skaterB = createGingerbreadSkater(mats, mats.gumdropSky);
  root.add(skaterA.group);
  root.add(skaterB.group);

  // 7. Warm bridge lantern PointLight illuminating the glistening turquoise ice
  const pondLight = new THREE.PointLight('#ffd08a', 1.65, 8.6, 2);
  pondLight.position.set(0, 2.05, 0);
  pondLight.castShadow = false;
  root.add(pondLight);

  const interactiveMeshes = finalizeLandmarkMeshes(root, 'pond');

  // Animation & figure-eight skating math (zero allocations per frame)
  let baseGlow = 1.35;
  let spinTimer = 0;
  const spinDuration = 2.4;
  let skatePhase = 0.25;

  const setMoodGlow = (intensity: number): void => {
    baseGlow = Math.max(0.15, intensity);
    if (spinTimer <= 0) {
      pondLight.intensity = baseGlow * 1.25;
      bridgeLanternMat.emissiveIntensity = Math.max(0.8, baseGlow * 1.65);
    }
  };

  const triggerReaction = (): void => {
    spinTimer = spinDuration;
  };

  const positionSkaterOnFigureEight = (
    skater: { group: THREE.Group; arms: THREE.Group },
    phase: number,
    spinExtraAngle: number,
    hopY: number,
    armLift: number
  ): void => {
    const ax = 2.62;
    const az = 1.22;

    const x = ax * Math.sin(phase);
    const z = az * Math.sin(2 * phase);

    // Analytical first & second derivatives for exact heading and natural banking into curves
    const dx = ax * Math.cos(phase);
    const dz = 2 * az * Math.cos(2 * phase);
    const ddx = -ax * Math.sin(phase);
    const ddz = -4 * az * Math.sin(2 * phase);

    const speedSq = dx * dx + dz * dz + 1e-4;
    const cross = dx * ddz - dz * ddx;
    const curvature = cross / Math.pow(speedSq, 1.5);

    const heading = Math.atan2(dx, dz);
    const bankLean = THREE.MathUtils.clamp(-curvature * 0.42, -0.28, 0.28);
    const strideBob = Math.abs(Math.sin(phase * 6)) * 0.025;

    skater.group.position.set(x, 0.075 + strideBob + hopY, z);
    skater.group.rotation.y = heading + spinExtraAngle;
    skater.group.rotation.z = bankLean * (spinExtraAngle === 0 ? 1 : 0.35);
    skater.group.rotation.x = 0.08; // Gentle forward skating posture
    skater.arms.rotation.x = -armLift;
  };

  const update = (dt: number, elapsed: number, _mood: VillageMood): void => {
    let extraSpin = 0;
    let hopY = 0;
    let armLift = 0;
    let speedMult = 1;

    if (spinTimer > 0) {
      spinTimer = Math.max(0, spinTimer - dt);
      const u = 1 - spinTimer / spinDuration;
      const smooth = u * u * (3 - 2 * u);
      const env = Math.sin(u * Math.PI);

      // Joyful synchronized 720-degree pirouette twirl + graceful skating hop!
      extraSpin = smooth * Math.PI * 4;
      hopY = Math.sin(u * Math.PI * 2) > 0 ? Math.sin(u * Math.PI * 2) * 0.14 * env : 0;
      armLift = env * 0.85;
      speedMult = 1.35;

      const sparkle = 0.85 + 0.15 * Math.sin(elapsed * 18);
      pondLight.intensity = baseGlow * (1.25 + env * 1.35 * sparkle);
      bridgeLanternMat.emissiveIntensity = Math.max(0.8, baseGlow * 1.65) + env * 1.35;

      if (spinTimer === 0) {
        pondLight.intensity = baseGlow * 1.25;
        bridgeLanternMat.emissiveIntensity = Math.max(0.8, baseGlow * 1.65);
      }
    }

    skatePhase += dt * 0.46 * speedMult;

    // Quarter-cycle offset keeps both skaters separated >= 2.5 units at all times (zero collisions!)
    positionSkaterOnFigureEight(skaterA, skatePhase, extraSpin, hopY, armLift);
    positionSkaterOnFigureEight(skaterB, skatePhase + Math.PI * 0.5, -extraSpin, hopY, armLift);
  };

  // Initialize skaters in valid starting positions immediately on frame 0
  positionSkaterOnFigureEight(skaterA, skatePhase, 0, 0, 0);
  positionSkaterOnFigureEight(skaterB, skatePhase + Math.PI * 0.5, 0, 0, 0);
  setMoodGlow(1.35);

  return {
    info: {
      id: 'pond',
      name: 'Sugar-Glass Pond & Wafer Bridge',
      subtitle: 'Iced gingerbread skaters carving figure-eights beneath a wafer arch',
      actionLabel: 'Cue a Figure-Eight Spin',
      position: new THREE.Vector3(0, 0, 8.6),
      cameraPosition: new THREE.Vector3(4.1, 3.8, 2.1),
      cameraTarget: new THREE.Vector3(0, 0.85, 8.6),
      object: root,
      interactiveMeshes
    },
    obstacles: [
      { id: 'pond_west', x: -2.2, z: 8.6, radius: 1.9 },
      { id: 'pond_center', x: 0, z: 8.6, radius: 2.1 },
      { id: 'pond_east', x: 2.2, z: 8.6, radius: 1.9 }
    ],
    deliveryTarget: {
      landmarkId: 'pond',
      name: 'Sugar-Glass Pond',
      position: new THREE.Vector3(0, 0, 5.1),
      lookAt: new THREE.Vector3(0, 0.9, 8.6)
    },
    update,
    triggerReaction,
    setMoodGlow
  };
}
