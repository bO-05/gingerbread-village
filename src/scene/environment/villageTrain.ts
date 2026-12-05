import * as THREE from 'three';
import type { VillageMaterials } from '../materials';
import { createIcingBeadLine, createScallopedEaves } from '../geometryHelpers';

export interface VillageTrainResult {
  group: THREE.Group;
  update: (dt: number, elapsed: number, lampFactor: number) => void;
}

const TRACK_RADIUS = 14.3;
const RAIL_GAUGE = 0.44;
const TRAIN_ANGULAR_SPEED = 0.155; // rad/s clockwise (~2.22 units/s)
const COACH_ANGLE_LAG = 0.148; // ~2.12 units behind locomotive center

interface SteamPuff {
  sprite: THREE.Sprite;
  velocity: THREE.Vector3;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  active: boolean;
}

function createSoftPuffTexture(): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(255, 250, 244, 0.92)');
    grad.addColorStop(0.38, 'rgba(248, 242, 236, 0.58)');
    grad.addColorStop(0.72, 'rgba(235, 232, 234, 0.18)');
    grad.addColorStop(1.0, 'rgba(225, 225, 230, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the circular twin chocolate-wafer rails and 96 salted-pretzel sleepers at r = 14.3.
 */
function buildPerimeterTrack(mats: VillageMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'gingerbreadExpressTrack';

  const sleeperCount = 96;
  const sleeperGeo = new THREE.BoxGeometry(0.86, 0.048, 0.14);
  const sleepers = new THREE.InstancedMesh(sleeperGeo, mats.pretzelWood, sleeperCount);
  sleepers.receiveShadow = true;
  sleepers.castShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    const a = (i / sleeperCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * TRACK_RADIUS, 0.024, Math.sin(a) * TRACK_RADIUS);
    // Align long sleeper X-axis radially across the track
    dummy.rotation.set(0, -a, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  sleepers.computeBoundingSphere();
  group.add(sleepers);

  // Twin glossy dark-chocolate rails
  const railRadii = [TRACK_RADIUS - RAIL_GAUGE * 0.5, TRACK_RADIUS + RAIL_GAUGE * 0.5];
  for (const r of railRadii) {
    const railGeo = new THREE.TorusGeometry(r, 0.032, 8, 160);
    railGeo.rotateX(Math.PI * 0.5);
    const rail = new THREE.Mesh(railGeo, mats.chocolateDark);
    rail.position.y = 0.062;
    rail.castShadow = true;
    rail.receiveShadow = true;
    group.add(rail);
  }

  return group;
}

/**
 * Creates a spinning peppermint-swirl train wheel with brass axle cap.
 */
function createPeppermintWheel(radius: number, mats: VillageMaterials): THREE.Group {
  const wheel = new THREE.Group();

  // Disc rotated so flat swirl faces sit on +-X
  const discGeo = new THREE.CylinderGeometry(radius, radius, 0.075, 18);
  discGeo.rotateZ(Math.PI * 0.5);
  const disc = new THREE.Mesh(discGeo, mats.peppermintSwirl);
  disc.castShadow = true;
  wheel.add(disc);

  // Outer chocolate tire rim
  const rimGeo = new THREE.TorusGeometry(radius, 0.018, 7, 18);
  rimGeo.rotateY(Math.PI * 0.5);
  const rim = new THREE.Mesh(rimGeo, mats.chocolateDark);
  wheel.add(rim);

  // Brass axle hub
  const hubGeo = new THREE.CylinderGeometry(radius * 0.25, radius * 0.25, 0.095, 10);
  hubGeo.rotateZ(Math.PI * 0.5);
  const hub = new THREE.Mesh(hubGeo, mats.brassPlaque);
  wheel.add(hub);

  return wheel;
}

/**
 * Builds the Gingerbread Express Locomotive (facing +Z locally).
 */
function buildLocomotive(
  mats: VillageMaterials,
  glowTexture: THREE.CanvasTexture
): {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  stackTip: THREE.Object3D;
  headlightCone: THREE.Mesh;
  headlightHalo: THREE.Sprite;
} {
  const group = new THREE.Group();
  group.name = 'gingerbreadLocomotive';
  const wheels: THREE.Object3D[] = [];

  // Dark-chocolate chassis bed
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 1.88), mats.chocolateDark);
  chassis.position.set(0, 0.24, 0.04);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Front gingerbread & chocolate cowcatcher
  const cowGeo = new THREE.ConeGeometry(0.42, 0.36, 4);
  cowGeo.rotateX(Math.PI * 0.5);
  cowGeo.rotateZ(Math.PI * 0.25);
  const cowcatcher = new THREE.Mesh(cowGeo, mats.chocolateDark);
  cowcatcher.scale.set(1.0, 0.55, 1.0);
  cowcatcher.position.set(0, 0.18, 1.08);
  cowcatcher.castShadow = true;
  group.add(cowcatcher);

  // Rounded cranberry-lacquer boiler cylinder
  const boilerGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.08, 20);
  boilerGeo.rotateX(Math.PI * 0.5);
  const boiler = new THREE.Mesh(boilerGeo, mats.sleighRed);
  boiler.position.set(0, 0.62, 0.36);
  boiler.castShadow = true;
  boiler.receiveShadow = true;
  group.add(boiler);

  // Dark chocolate boiler front face plate
  const frontCapGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.06, 20);
  frontCapGeo.rotateX(Math.PI * 0.5);
  const frontCap = new THREE.Mesh(frontCapGeo, mats.chocolateDark);
  frontCap.position.set(0, 0.62, 0.91);
  group.add(frontCap);

  // 2 brushed-brass boiler straps
  for (const bz of [0.18, 0.66]) {
    const strapGeo = new THREE.TorusGeometry(0.326, 0.018, 8, 24);
    const strap = new THREE.Mesh(strapGeo, mats.brassPlaque);
    strap.position.set(0, 0.62, bz);
    group.add(strap);
  }

  // Brass steam dome atop boiler
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), mats.brassPlaque);
  dome.position.set(0, 0.94, 0.24);
  dome.castShadow = true;
  group.add(dome);

  // Tall dark-chocolate & brass smokestack at nose
  const stackBase = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.44, 12), mats.chocolateDark);
  stackBase.position.set(0, 1.06, 0.68);
  stackBase.castShadow = true;
  group.add(stackBase);

  const stackFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.088, 0.16, 12), mats.brassPlaque);
  stackFlare.position.set(0, 1.32, 0.68);
  stackFlare.castShadow = true;
  group.add(stackFlare);

  const stackTip = new THREE.Object3D();
  stackTip.position.set(0, 1.44, 0.68);
  group.add(stackTip);

  // Gingerbread engineer cab at rear
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.88, 0.78), mats.gingerbreadWall);
  cab.position.set(0, 0.74, -0.46);
  cab.castShadow = true;
  cab.receiveShadow = true;
  group.add(cab);

  // Cranberry lower cab trim band
  const cabTrim = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.8), mats.sleighRed);
  cabTrim.position.set(0, 0.4, -0.46);
  group.add(cabTrim);

  // Glowing golden sugar-glass cab side windows
  const sideWinGeo = new THREE.PlaneGeometry(0.42, 0.34);
  for (const dir of [-1, 1]) {
    const win = new THREE.Mesh(sideWinGeo, mats.sugarGlassWindow);
    win.position.set(dir * 0.426, 0.84, -0.46);
    win.rotation.y = dir * Math.PI * 0.5;
    group.add(win);
  }
  const backWin = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.32), mats.sugarGlassWindow);
  backWin.position.set(0, 0.84, -0.856);
  backWin.rotation.y = Math.PI;
  group.add(backWin);

  // Curved gingerbread cab roof + piped royal-icing frosting snow cap
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.09, 0.94), mats.gingerbreadDark);
  roof.position.set(0, 1.21, -0.46);
  roof.castShadow = true;
  group.add(roof);

  const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.07, 0.86), mats.royalIcing);
  roofSnow.position.set(0, 1.28, -0.46);
  group.add(roofSnow);

  const roofIcing = createIcingBeadLine(
    [
      new THREE.Vector3(-0.48, 1.22, -0.92),
      new THREE.Vector3(0.48, 1.22, -0.92),
      new THREE.Vector3(0.48, 1.22, 0.0),
      new THREE.Vector3(-0.48, 1.22, 0.0),
      new THREE.Vector3(-0.48, 1.22, -0.92)
    ],
    0.032,
    0.068,
    mats.royalIcing
  );
  group.add(roofIcing);

  // Warm glowing headlight lamp + volumetric additive cone beam sweeping forward (+Z)
  const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12), mats.brassPlaque);
  lampHousing.rotation.x = Math.PI * 0.5;
  lampHousing.position.set(0, 0.72, 0.96);
  group.add(lampHousing);

  const lampLens = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), mats.lanternGlow);
  lampLens.position.set(0, 0.72, 1.02);
  group.add(lampLens);

  const beamGeo = new THREE.ConeGeometry(0.66, 2.5, 24, 1, true);
  // Tip sits at y = +1.25, base at y = -1.25; rotate so tip is at lantern (0,0,0) and base extends +Z
  beamGeo.translate(0, -1.25, 0);
  beamGeo.rotateX(-Math.PI * 0.5);
  const beamMat = new THREE.ShaderMaterial({
    name: 'trainHeadlightBeam',
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color('#ffcf78') },
      uOpacity: { value: 0.24 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        // vUv.y = 1 at cone tip (lantern), 0 at far base
        float along = pow(clamp(vUv.y, 0.0, 1.0), 1.85);
        float tipSoft = smoothstep(1.0, 0.9, vUv.y);
        float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.35);
        float alpha = along * (0.4 + 0.6 * tipSoft) * fresnel * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });
  const headlightCone = new THREE.Mesh(beamGeo, beamMat);
  headlightCone.position.set(0, 0.72, 1.04);
  headlightCone.rotation.x = 0.14; // Tilt gently down toward the rails
  group.add(headlightCone);

  const haloMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: new THREE.Color('#ffe094'),
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const headlightHalo = new THREE.Sprite(haloMat);
  headlightHalo.position.set(0, 0.72, 1.08);
  headlightHalo.scale.setScalar(0.95);
  group.add(headlightHalo);

  // 4 spinning peppermint-swirl wheels (larger rear drivers, smaller front pilots)
  const wheelSpecs = [
    { z: -0.46, r: 0.22 },
    { z: 0.42, r: 0.17 }
  ];
  for (const ws of wheelSpecs) {
    for (const dir of [-1, 1]) {
      const w = createPeppermintWheel(ws.r, mats);
      w.position.set(dir * (RAIL_GAUGE * 0.5 + 0.04), ws.r + 0.04, ws.z);
      group.add(w);
      wheels.push(w);
    }
  }

  return { group, wheels, stackTip, headlightCone, headlightHalo };
}

/**
 * Builds the Cozy Passenger Coach coupled behind the locomotive (facing +Z locally).
 */
function buildPassengerCoach(mats: VillageMaterials): {
  group: THREE.Group;
  wheels: THREE.Object3D[];
} {
  const group = new THREE.Group();
  group.name = 'gingerbreadPassengerCoach';
  const wheels: THREE.Object3D[] = [];

  // Dark-chocolate chassis + front/rear caramel couplers
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.13, 1.72), mats.chocolateDark);
  chassis.position.set(0, 0.23, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const coupler = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.45, 8), mats.caramelGlaze);
  coupler.rotation.x = Math.PI * 0.5;
  coupler.position.set(0, 0.24, 0.98);
  group.add(coupler);

  // Gingerbread coach cabin + cranberry-lacquer lower paneling
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.78, 1.56), mats.gingerbreadWall);
  cabin.position.set(0, 0.68, 0);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  group.add(cabin);

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 1.58), mats.sleighRed);
  panel.position.set(0, 0.4, 0);
  group.add(panel);

  // 3 glowing sugar-glass passenger windows per side
  const winGeo = new THREE.PlaneGeometry(0.32, 0.34);
  for (const dir of [-1, 1]) {
    for (const wz of [-0.46, 0.0, 0.46]) {
      const win = new THREE.Mesh(winGeo, mats.sugarGlassWindow);
      win.position.set(dir * 0.416, 0.76, wz);
      win.rotation.y = dir * Math.PI * 0.5;
      group.add(win);
    }
  }

  // Rear glowing caboose tail lantern
  const tailLamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.lanternGlow);
  tailLamp.position.set(0, 0.66, -0.82);
  group.add(tailLamp);

  // Arched gingerbread roof with piped royal-icing frosting cap & scalloped eaves
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.1, 1.72), mats.gingerbreadDark);
  roof.position.set(0, 1.11, 0);
  roof.castShadow = true;
  group.add(roof);

  const clerestory = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 1.32), mats.sleighRed);
  clerestory.position.set(0, 1.21, 0);
  group.add(clerestory);

  const snowCap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.065, 1.62), mats.royalIcing);
  snowCap.position.set(0, 1.18, 0);
  group.add(snowCap);

  for (const dir of [-1, 1]) {
    const eaves = createScallopedEaves(1.66, 0.045, mats.royalIcing);
    eaves.position.set(dir * 0.47, 1.08, 0);
    eaves.rotation.y = dir * Math.PI * 0.5;
    group.add(eaves);
  }

  // 4 spinning peppermint-swirl wheels
  for (const wz of [-0.52, 0.52]) {
    for (const dir of [-1, 1]) {
      const w = createPeppermintWheel(0.18, mats);
      w.position.set(dir * (RAIL_GAUGE * 0.5 + 0.04), 0.22, wz);
      group.add(w);
      wheels.push(w);
    }
  }

  return { group, wheels };
}

/**
 * Builds the perimeter track and animated 2-car Gingerbread Express with curling sugar-steam puffs.
 */
export function buildVillageTrain(
  mats: VillageMaterials,
  glowTexture: THREE.CanvasTexture
): VillageTrainResult {
  const group = new THREE.Group();
  group.name = 'villageTrain';

  const track = buildPerimeterTrack(mats);
  group.add(track);

  const loco = buildLocomotive(mats, glowTexture);
  const coach = buildPassengerCoach(mats);
  group.add(loco.group);
  group.add(coach.group);

  // Sugar-steam puff sprite pool
  const puffTexture = createSoftPuffTexture();
  const puffPool: SteamPuff[] = [];
  const puffCount = 30;
  for (let i = 0; i < puffCount; i++) {
    const mat = new THREE.SpriteMaterial({
      map: puffTexture,
      color: new THREE.Color('#fff9f2'),
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    group.add(sprite);
    puffPool.push({
      sprite,
      velocity: new THREE.Vector3(),
      age: 0,
      maxAge: 1.6,
      startScale: 0.12,
      endScale: 0.58,
      active: false
    });
  }

  let trainAngle = 0.65; // Start in front-right quadrant visible from opening camera!
  let steamTimer = 0;
  let puffCursor = 0;
  const tempPos = new THREE.Vector3();

  const positionCarAtAngle = (car: THREE.Object3D, angle: number, bobY: number) => {
    car.position.set(
      Math.cos(angle) * TRACK_RADIUS,
      0.04 + bobY,
      Math.sin(angle) * TRACK_RADIUS
    );
    // Clockwise motion (+theta): tangent is (-sin(theta), 0, cos(theta)), local +Z aligns with rotY = -theta
    car.rotation.y = -angle;
  };

  // Set initial transforms right away so frame 0 looks crisp
  positionCarAtAngle(loco.group, trainAngle, 0);
  positionCarAtAngle(coach.group, trainAngle - COACH_ANGLE_LAG, 0);

  const update = (dt: number, elapsed: number, lampFactor: number): void => {
    const safeDt = Math.min(dt, 0.05);
    trainAngle += TRAIN_ANGULAR_SPEED * safeDt;
    if (trainAngle > Math.PI * 2) {
      trainAngle -= Math.PI * 2;
    }

    // Subtle rhythmic chug-chug bounce
    const chug = Math.abs(Math.sin(elapsed * 8.2)) * 0.014;
    const coachChug = Math.abs(Math.sin(elapsed * 8.2 - 1.2)) * 0.011;

    positionCarAtAngle(loco.group, trainAngle, chug);
    positionCarAtAngle(coach.group, trainAngle - COACH_ANGLE_LAG, coachChug);

    // Spin all peppermint wheels in forward (+X) rotation matching linear speed
    const linearDist = TRAIN_ANGULAR_SPEED * TRACK_RADIUS * safeDt;
    for (const w of loco.wheels) {
      w.rotation.x += linearDist / 0.19;
    }
    for (const w of coach.wheels) {
      w.rotation.x += linearDist / 0.18;
    }

    // Modulate headlight cone & halo smoothly with mood
    const coneMat = loco.headlightCone.material as THREE.ShaderMaterial;
    const coneOpacity = 0.02 + lampFactor * 0.28;
    coneMat.uniforms.uOpacity.value = coneOpacity;
    loco.headlightCone.visible = coneOpacity > 0.025;

    const haloMat = loco.headlightHalo.material as THREE.SpriteMaterial;
    haloMat.opacity = 0.15 + lampFactor * 0.72;

    // Emit curling sugar-steam puffs from locomotive smokestack
    steamTimer += safeDt;
    if (steamTimer >= 0.16) {
      steamTimer = 0;
      const puff = puffPool[puffCursor];
      puffCursor = (puffCursor + 1) % puffCount;

      loco.group.updateMatrixWorld(true);
      loco.stackTip.getWorldPosition(tempPos);
      // Convert world position into local train group coordinates
      group.worldToLocal(tempPos);

      puff.active = true;
      puff.age = 0;
      puff.maxAge = 1.45 + Math.random() * 0.45;
      puff.startScale = 0.14;
      puff.endScale = 0.56 + Math.random() * 0.18;
      // Trail gently behind locomotive & curl upward
      const backX = Math.sin(trainAngle) * 0.35;
      const backZ = -Math.cos(trainAngle) * 0.35;
      puff.velocity.set(
        backX + (Math.random() - 0.5) * 0.18,
        0.58 + Math.random() * 0.18,
        backZ + (Math.random() - 0.5) * 0.18
      );
      puff.sprite.position.copy(tempPos);
      puff.sprite.scale.setScalar(puff.startScale);
      puff.sprite.visible = true;
    }

    // Animate active steam puffs
    for (let i = 0; i < puffCount; i++) {
      const p = puffPool[i];
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.maxAge;
      p.sprite.position.addScaledVector(p.velocity, safeDt);
      // Soft breeze curl
      p.sprite.position.x += Math.sin(elapsed * 1.4 + i) * 0.08 * safeDt;
      const scale = THREE.MathUtils.lerp(p.startScale, p.endScale, Math.pow(t, 0.72));
      p.sprite.scale.setScalar(scale);

      const mat = p.sprite.material as THREE.SpriteMaterial;
      // Fade in quickly, linger softly, then dissolve cleanly
      const fadeIn = Math.min(1, t / 0.15);
      const fadeOut = 1 - Math.pow(t, 1.35);
      mat.opacity = 0.46 * fadeIn * fadeOut;
    }
  };

  return { group, update };
}
