import * as THREE from 'three';
import type { VillageMood } from '../../types/village';
import type { VillageMaterials } from '../materials';
import {
  createGumdrop,
  createIcingBeadLine,
  createPipedWindow,
  createScallopedEaves
} from '../geometryHelpers';
import {
  type BuiltLandmark,
  createArchedDoor,
  createSnowFoundationSkirt,
  createVillageLantern,
  finalizeLandmarkMeshes
} from './shared';

/**
 * Builds Pfefferminz Windmill at (-9.2, 0, -3.8), rotY = 0.55.
 * Features an octagonal tapered gingerbread tower (~5.85 units tall), candy-cane mid-level balcony,
 * frosted dome cap, stacked sugar-cube flour sacks, and 4 rotating wafer-and-icing lattice sails.
 */
export function buildCandyWindmill(mats: VillageMaterials): BuiltLandmark {
  const root = new THREE.Group();
  root.name = 'landmark_windmill';
  root.position.set(-9.2, 0, -3.8);
  root.rotation.y = 0.55;

  const OCT_ROT = Math.PI / 8; // Aligns a flat octagonal face directly toward +Z

  // 1. Soft snow & royal-icing foundation skirt
  root.add(createSnowFoundationSkirt(1.94, 1.94, mats, 202, 22));

  // 2. Wafer-cobble octagonal base plinth
  const plinthH = 0.72;
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.56, 1.68, plinthH, 8),
    mats.waferCobble
  );
  plinth.rotation.y = OCT_ROT;
  plinth.position.y = plinthH * 0.5;
  root.add(plinth);

  // 3. Tapered octagonal gingerbread tower shaft (y = 0.72 .. 4.56)
  const lowerH = 1.92;
  const lowerTower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.24, 1.52, lowerH, 8),
    mats.gingerbreadWall
  );
  lowerTower.rotation.y = OCT_ROT;
  lowerTower.position.y = plinthH + lowerH * 0.5;
  root.add(lowerTower);

  const upperH = 1.92;
  const upperTower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.24, upperH, 8),
    mats.gingerbreadWall
  );
  upperTower.rotation.y = OCT_ROT;
  upperTower.position.y = plinthH + lowerH + upperH * 0.5;
  root.add(upperTower);

  const towerTopY = plinthH + lowerH + upperH; // 4.56

  // Piped royal-icing vertical ribs climbing all 8 octagonal corners + horizontal cornice rings
  const plinthRingPts: THREE.Vector3[] = [];
  const topRingPts: THREE.Vector3[] = [];
  for (let i = 0; i < 8; i++) {
    const a = OCT_ROT + (i / 8) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    const botPt = new THREE.Vector3(ca * 1.56, plinthH, sa * 1.56);
    const midPt = new THREE.Vector3(ca * 1.26, plinthH + lowerH, sa * 1.26);
    const topPt = new THREE.Vector3(ca * 0.97, towerTopY, sa * 0.97);

    root.add(createIcingBeadLine([botPt, midPt, topPt], 0.036, 0.088, mats.royalIcing));
    plinthRingPts.push(botPt);
    topRingPts.push(topPt);
  }
  plinthRingPts.push(plinthRingPts[0].clone());
  topRingPts.push(topRingPts[0].clone());
  root.add(createIcingBeadLine(plinthRingPts, 0.044, 0.085, mats.royalIcing));
  root.add(createIcingBeadLine(topRingPts, 0.042, 0.082, mats.royalIcing));

  // 4. Mid-level Candy-Cane Balcony Rail wrapping around the tower (y = 2.48)
  const balcY = 2.48;
  const balcRadius = 1.56;
  const balcDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(balcRadius, balcRadius * 0.95, 0.14, 8),
    mats.gingerbreadDark
  );
  balcDeck.rotation.y = OCT_ROT;
  balcDeck.position.y = balcY;
  root.add(balcDeck);

  // Snow blanket ring resting on the balcony deck
  const balcSnow = new THREE.Mesh(
    new THREE.TorusGeometry(balcRadius * 0.88, 0.06, 8, 24),
    mats.royalIcing
  );
  balcSnow.rotation.x = Math.PI * 0.5;
  balcSnow.position.y = balcY + 0.075;
  root.add(balcSnow);

  // Candy-cane balcony posts + pretzel brackets + top peppermint handrail + jewel gumdrops
  const postHeight = 0.56;
  const gumCycle = [mats.gumdropRuby, mats.gumdropEmerald, mats.gumdropAmber, mats.gumdropSky];
  const railPts: THREE.Vector3[] = [];
  for (let i = 0; i < 8; i++) {
    const a = OCT_ROT + (i / 8) * Math.PI * 2;
    const px = Math.cos(a) * (balcRadius - 0.07);
    const pz = Math.sin(a) * (balcRadius - 0.07);

    // Stripped peppermint post
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, postHeight, 10),
      mats.peppermintStripe
    );
    post.position.set(px, balcY + 0.07 + postHeight * 0.5, pz);
    root.add(post);

    // Gumdrop finial atop each corner post
    const finial = createGumdrop(0.065, 0.085, gumCycle[i % gumCycle.length]);
    finial.position.set(px, balcY + 0.07 + postHeight, pz);
    root.add(finial);

    // Angled pretzel corbel bracket supporting balcony underside
    const corbel = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.36, 0.09),
      mats.pretzelWood
    );
    corbel.position.set(Math.cos(a) * 1.32, balcY - 0.18, Math.sin(a) * 1.32);
    corbel.rotation.y = -a;
    corbel.rotation.z = -0.45;
    root.add(corbel);

    railPts.push(new THREE.Vector3(px, balcY + 0.07 + postHeight - 0.05, pz));
  }
  // Connect posts with striped peppermint horizontal rails & lower piped icing rail
  for (let i = 0; i < 8; i++) {
    const p0 = railPts[i];
    const p1 = railPts[(i + 1) % 8];
    const segLen = p0.distanceTo(p1);
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, segLen, 10),
      mats.peppermintStripe
    );
    rail.position.copy(mid);
    rail.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3().subVectors(p1, p0).normalize()
    );
    root.add(rail);

    const midLower = mid.clone();
    midLower.y -= 0.24;
    const subRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, segLen, 8),
      mats.royalIcing
    );
    subRail.position.copy(midLower);
    subRail.quaternion.copy(rail.quaternion);
    root.add(subRail);
  }

  // 5. Frosted Onion-Dome Mill Cap (y = 4.56 .. 5.88)
  const capGroup = new THREE.Group();
  capGroup.position.y = towerTopY;
  root.add(capGroup);

  const domeProfile: Array<[number, number]> = [
    [1.14, 0.0],
    [1.18, 0.16],
    [1.06, 0.38],
    [0.82, 0.65],
    [0.52, 0.88],
    [0.24, 1.06],
    [0.06, 1.18],
    [0.0, 1.24]
  ];
  const domeGeo = new THREE.LatheGeometry(
    domeProfile.map(([r, y]) => new THREE.Vector2(r, y)),
    16
  );
  domeGeo.computeVertexNormals();
  const domeRoof = new THREE.Mesh(domeGeo, mats.gingerbreadRoof);
  capGroup.add(domeRoof);

  // Thick dripping royal-icing snow frosting glaze over the upper dome
  const frostProfile: Array<[number, number]> = [
    [0.98, 0.38],
    [0.86, 0.62],
    [0.57, 0.88],
    [0.28, 1.08],
    [0.08, 1.2],
    [0.0, 1.27]
  ];
  const frostGeo = new THREE.LatheGeometry(
    frostProfile.map(([r, y]) => new THREE.Vector2(r, y)),
    16
  );
  frostGeo.computeVertexNormals();
  const domeFrost = new THREE.Mesh(frostGeo, mats.powderedSnow);
  capGroup.add(domeFrost);

  // Scalloped royal-icing eaves around all 8 cap facets
  const capApothem = 1.11 * Math.cos(Math.PI / 8);
  const capFacetLen = 2 * 1.11 * Math.sin(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const eave = createScallopedEaves(capFacetLen + 0.04, 0.056, mats.royalIcing);
    eave.position.set(Math.sin(ang) * capApothem, 0.03, Math.cos(ang) * capApothem);
    eave.rotation.y = ang;
    capGroup.add(eave);
  }

  // Caramel finial ball & peppermint medallion spire atop the dome (~5.92 total height)
  const capFinial = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 12, 10),
    mats.caramelGlaze
  );
  capFinial.position.y = 1.32;
  capGroup.add(capFinial);

  // 6. Arched recessed entrance door facing +Z + warm porch lantern
  const frontApothemBot = 1.54 * Math.cos(Math.PI / 8);
  const door = createArchedDoor(0.86, 1.28, mats, {
    doubleDoor: false,
    withWreath: true,
    withStep: true
  });
  door.position.set(0, 0.08, frontApothemBot - 0.05);
  root.add(door);

  const millLanternMat = mats.lanternGlow.clone();
  const bracket = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.34),
    mats.pretzelWood
  );
  bracket.position.set(0.62, 1.48, frontApothemBot + 0.08);
  root.add(bracket);

  const lantern = createVillageLantern(mats, 0.88, millLanternMat);
  lantern.position.set(0.62, 1.28, frontApothemBot + 0.22);
  root.add(lantern);

  // 7. Glowing piped windows on octagonal facets (lower + upper story)
  const placeFacetWindow = (
    facetIndex: number,
    y: number,
    towerRadiusAtY: number,
    w: number,
    h: number,
    arched: boolean
  ): void => {
    const ang = (facetIndex / 8) * Math.PI * 2;
    const dist = towerRadiusAtY * Math.cos(Math.PI / 8) - 0.02;
    const win = createPipedWindow(w, h, mats, arched);
    win.position.set(Math.sin(ang) * dist, y, Math.cos(ang) * dist);
    win.rotation.y = ang;
    root.add(win);
  };

  // Lower tier windows (facets 1, 3, 5, 7 + 2, 6)
  placeFacetWindow(1, 1.55, 1.39, 0.56, 0.68, true);
  placeFacetWindow(7, 1.55, 1.39, 0.56, 0.68, true);
  placeFacetWindow(3, 1.55, 1.39, 0.52, 0.64, false);
  placeFacetWindow(5, 1.55, 1.39, 0.52, 0.64, false);

  // Upper tier windows above the balcony
  placeFacetWindow(0, 3.22, 1.15, 0.58, 0.72, true);
  placeFacetWindow(2, 3.42, 1.11, 0.52, 0.64, true);
  placeFacetWindow(4, 3.42, 1.11, 0.52, 0.64, true);
  placeFacetWindow(6, 3.42, 1.11, 0.52, 0.64, true);

  // 8. Stacked sugar-cube flour sacks by the entrance
  const sackGroup = new THREE.Group();
  sackGroup.name = 'flourSacks';
  const sackSpecs: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }> = [
    { x: -0.96, y: 0.22, z: 1.44, sx: 0.25, sy: 0.29, sz: 0.22, ry: 0.3 },
    { x: -1.32, y: 0.2, z: 1.24, sx: 0.23, sy: 0.26, sz: 0.21, ry: -0.4 },
    { x: -1.12, y: 0.54, z: 1.34, sx: 0.21, sy: 0.24, sz: 0.19, ry: 0.8 },
    { x: 0.98, y: 0.21, z: 1.42, sx: 0.24, sy: 0.27, sz: 0.21, ry: -0.2 }
  ];
  for (const s of sackSpecs) {
    const sack = new THREE.Group();
    sack.position.set(s.x, s.y, s.z);
    sack.rotation.y = s.ry;

    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(1, 12, 10),
      mats.royalIcing
    );
    belly.scale.set(s.sx, s.sy, s.sz);
    sack.add(belly);

    const tie = new THREE.Mesh(
      new THREE.TorusGeometry(s.sx * 0.42, 0.022, 6, 12),
      mats.caramelGlaze
    );
    tie.rotation.x = Math.PI * 0.5;
    tie.position.y = s.sy * 0.78;
    sack.add(tie);

    const ruffle = new THREE.Mesh(
      new THREE.ConeGeometry(s.sx * 0.44, s.sy * 0.42, 8),
      mats.royalIcing
    );
    ruffle.rotation.x = Math.PI;
    ruffle.position.y = s.sy * 0.96;
    sack.add(ruffle);

    sackGroup.add(sack);
  }
  // Miniature crystalline sugar cubes stacked beside the right flour sack
  const cubeGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const cubePositions: Array<[number, number, number, number]> = [
    [1.3, 0.13, 1.28, 0.2],
    [1.46, 0.13, 1.22, -0.15],
    [1.37, 0.27, 1.25, 0.45]
  ];
  for (const [cx, cy, cz, ry] of cubePositions) {
    const cube = new THREE.Mesh(cubeGeo, mats.powderedSnow);
    cube.position.set(cx, cy, cz);
    cube.rotation.y = ry;
    sackGroup.add(cube);
  }
  root.add(sackGroup);

  // 9. Four Detailed Rotating Wafer-and-Icing Lattice Windmill Sails (tilted hub facing +Z)
  const hubHousing = new THREE.Group();
  hubHousing.position.set(0, 4.34, 0.88);
  hubHousing.rotation.x = -0.11; // Slight upward alpine tilt clears balcony cleanly
  root.add(hubHousing);

  // Projecting dark gingerbread windshaft collar
  const shaftBox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.27, 0.92, 10),
    mats.gingerbreadDark
  );
  shaftBox.rotation.x = Math.PI * 0.5;
  shaftBox.position.z = 0.42;
  hubHousing.add(shaftBox);

  const rotorPivot = new THREE.Group();
  rotorPivot.name = 'windmillRotor';
  rotorPivot.position.set(0, 0, 0.9);
  hubHousing.add(rotorPivot);

  // Glossy peppermint-swirl hub cap & brass ring
  const hubCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.3, 0.14, 24),
    mats.peppermintSwirl
  );
  hubCap.rotation.x = Math.PI * 0.5;
  hubCap.position.z = 0.04;
  rotorPivot.add(hubCap);

  const hubRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.29, 0.036, 8, 22),
    mats.brassPlaque
  );
  hubRim.position.z = 0.08;
  rotorPivot.add(hubRim);

  // Build 4 symmetrical lattice sails
  const sailLen = 2.02;
  const sailWidth = 0.54;
  const sailTipMats = [mats.gumdropRuby, mats.gumdropEmerald, mats.gumdropAmber, mats.gumdropSky];

  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Group();
    blade.rotation.z = (b / 4) * Math.PI * 2 + Math.PI * 0.25;
    rotorPivot.add(blade);

    // Main pretzel-wood structural spar
    const spar = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, sailLen, 0.085),
      mats.pretzelWood
    );
    spar.position.set(0, sailLen * 0.5 + 0.14, 0);
    blade.add(spar);

    // Asymmetric wafer-and-icing sail lattice panel angled slightly into the wind
    const sailPlane = new THREE.Group();
    sailPlane.rotation.y = 0.16;
    blade.add(sailPlane);

    const outerRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, sailLen - 0.36, 0.042),
      mats.gingerbreadDark
    );
    outerRail.position.set(sailWidth, sailLen * 0.5 + 0.3, 0);
    sailPlane.add(outerRail);

    const midRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, sailLen - 0.36, 0.032),
      mats.royalIcing
    );
    midRail.position.set(sailWidth * 0.5, sailLen * 0.5 + 0.3, 0.01);
    sailPlane.add(midRail);

    // Crisp wafer biscuit sail slats & royal-icing lattice crossbars
    const slatCount = 7;
    for (let s = 0; s < slatCount; s++) {
      const sy = 0.52 + (s / (slatCount - 1)) * (sailLen - 0.44);
      const crossbar = new THREE.Mesh(
        new THREE.BoxGeometry(sailWidth, 0.036, 0.036),
        mats.royalIcing
      );
      crossbar.position.set(sailWidth * 0.5, sy, 0.01);
      sailPlane.add(crossbar);

      if (s < slatCount - 1) {
        const panelY = sy + (sailLen - 0.44) / (slatCount - 1) * 0.5;
        const waferSlat = new THREE.Mesh(
          new THREE.BoxGeometry(sailWidth * 0.88, 0.16, 0.018),
          mats.waferCobble
        );
        waferSlat.position.set(sailWidth * 0.5, panelY, -0.008);
        sailPlane.add(waferSlat);
      }
    }

    // Jewel gumdrop perched on each sail spar tip
    const tipDrop = createGumdrop(0.068, 0.09, sailTipMats[b]);
    tipDrop.position.set(0, sailLen + 0.14, 0);
    blade.add(tipDrop);
  }

  // 10. Warm modest entrance PointLight
  const millLight = new THREE.PointLight('#ffbe70', 1.65, 8.2, 2);
  millLight.position.set(0.55, 1.85, 2.2);
  millLight.castShadow = false;
  root.add(millLight);

  const interactiveMeshes = finalizeLandmarkMeshes(root, 'windmill');

  // Animation & reaction state
  let baseGlow = 1.35;
  let gustTimer = 0;
  const gustDuration = 3.0;
  let currentAngularVel = 0.52;

  const setMoodGlow = (intensity: number): void => {
    baseGlow = Math.max(0.15, intensity);
    millLight.intensity = baseGlow * 1.25;
    millLanternMat.emissiveIntensity = Math.max(0.8, baseGlow * 1.65);
  };

  const triggerReaction = (): void => {
    gustTimer = gustDuration;
  };

  const update = (dt: number, elapsed: number, _mood: VillageMood): void => {
    let targetVel = 0.52 + Math.sin(elapsed * 0.45) * 0.08;
    let lightBoost = 0;

    if (gustTimer > 0) {
      gustTimer = Math.max(0, gustTimer - dt);
      const u = 1 - gustTimer / gustDuration;
      // Fast wind-up, sweeping alpine gust sustain, smooth glide back down
      const gustCurve = Math.sin(Math.pow(u, 0.65) * Math.PI);
      targetVel = 0.52 + gustCurve * 3.85;
      lightBoost = gustCurve * 0.75;
    }

    // Smooth inertia on the wooden windmill sails
    const blend = Math.min(1, dt * 4.5);
    currentAngularVel += (targetVel - currentAngularVel) * blend;
    rotorPivot.rotation.z -= currentAngularVel * dt;

    millLight.intensity = baseGlow * (1.25 + lightBoost);
    millLanternMat.emissiveIntensity = Math.max(0.8, baseGlow * 1.65) + lightBoost * 0.9;
  };

  setMoodGlow(1.35);

  return {
    info: {
      id: 'windmill',
      name: 'Pfefferminz Windmill',
      subtitle: 'Wafer-lattice sails milling powdered sugar in the alpine breeze',
      actionLabel: 'Catch the Alpine Gust',
      position: new THREE.Vector3(-9.2, 0, -3.8),
      cameraPosition: new THREE.Vector3(-4.2, 4.2, 2.8),
      cameraTarget: new THREE.Vector3(-9.2, 2.35, -3.8),
      object: root,
      interactiveMeshes
    },
    obstacles: [{ id: 'windmill', x: -9.2, z: -3.8, radius: 2.5 }],
    deliveryTarget: {
      landmarkId: 'windmill',
      name: 'Pfefferminz Windmill',
      position: new THREE.Vector3(-6.1, 0, -2.2),
      lookAt: new THREE.Vector3(-9.2, 1.8, -3.8)
    },
    update,
    triggerReaction,
    setMoodGlow
  };
}
