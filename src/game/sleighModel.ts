import * as THREE from 'three';
import type { VillageMaterials } from '../scene/materials';
import { createIcingBeadLine } from '../scene/geometryHelpers';

export interface SleighAnimationState {
  speed: number;
  maxSpeed: number;
  turnRate: number;
  isBoosted: boolean;
  bumpBounce: number;
}

export interface SleighModel {
  root: THREE.Group;
  lanternLight: THREE.PointLight;
  updateAnimation: (dt: number, elapsed: number, state: SleighAnimationState) => void;
  getRunnerWorldPositions: (outLeft: THREE.Vector3, outRight: THREE.Vector3) => void;
  setPopScale: (scale: number) => void;
  dispose: () => void;
}

interface SteamPuff {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  phase: number;
  speed: number;
}

/**
 * Builds a single curled striped peppermint candy-cane runner positioned at local x = offsetX.
 * Runs flat along the snow from rear (-Z) to front (+Z), then sweeps up into a festive spiral scroll.
 */
function buildPeppermintRunner(
  offsetX: number,
  mats: VillageMaterials,
  geometries: THREE.BufferGeometry[]
): THREE.Group {
  const group = new THREE.Group();
  const r = 0.036;

  const pts: THREE.Vector3[] = [
    new THREE.Vector3(offsetX, r + 0.04, -0.68),
    new THREE.Vector3(offsetX, r + 0.004, -0.56),
    new THREE.Vector3(offsetX, r, -0.25),
    new THREE.Vector3(offsetX, r, 0.18),
    new THREE.Vector3(offsetX, r + 0.015, 0.44),
    new THREE.Vector3(offsetX, r + 0.1, 0.62),
    new THREE.Vector3(offsetX, r + 0.25, 0.73),
    new THREE.Vector3(offsetX, r + 0.37, 0.71),
    new THREE.Vector3(offsetX, r + 0.4, 0.6),
    new THREE.Vector3(offsetX, r + 0.32, 0.54),
    new THREE.Vector3(offsetX, r + 0.27, 0.59)
  ];

  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.45);
  const tubeGeo = new THREE.TubeGeometry(curve, 52, r, 12, false);
  const uv = tubeGeo.attributes.uv;
  const repeatU = Math.max(2.2, curve.getLength() / (r * 13));
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, uv.getX(i) * repeatU);
  }
  uv.needsUpdate = true;
  geometries.push(tubeGeo);

  const runnerMesh = new THREE.Mesh(tubeGeo, mats.peppermintStripe);
  runnerMesh.castShadow = true;
  runnerMesh.receiveShadow = true;
  group.add(runnerMesh);

  // Watertight rounded candy end caps
  const capGeo = new THREE.SphereGeometry(r * 0.99, 10, 8);
  geometries.push(capGeo);

  const startCap = new THREE.Mesh(capGeo, mats.peppermintStripe);
  startCap.position.copy(curve.getPoint(0));
  startCap.castShadow = true;
  group.add(startCap);

  const endCap = new THREE.Mesh(capGeo, mats.peppermintStripe);
  endCap.position.copy(curve.getPoint(1));
  endCap.castShadow = true;
  group.add(endCap);

  // Brass support struts rising from runner to hull
  const strutGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.2, 8);
  geometries.push(strutGeo);

  const frontStrut = new THREE.Mesh(strutGeo, mats.brassPlaque);
  frontStrut.position.set(offsetX, 0.13, 0.26);
  frontStrut.rotation.x = 0.16;
  frontStrut.castShadow = true;
  group.add(frontStrut);

  const rearStrut = new THREE.Mesh(strutGeo, mats.brassPlaque);
  rearStrut.position.set(offsetX, 0.13, -0.34);
  rearStrut.rotation.x = -0.14;
  rearStrut.castShadow = true;
  group.add(rearStrut);

  return group;
}

/**
 * Builds one sculpted side cheek of the sleigh in the YZ plane (extruded along X).
 * Local Z+ is forward prow, Z- is high scrolled backrest.
 */
function createSleighSideGeometry(): THREE.BufferGeometry {
  // Shape coordinates: x -> local Z (length), y -> local Y (height above chassis base)
  const shape = new THREE.Shape();
  shape.moveTo(-0.56, 0.0);
  shape.lineTo(0.46, 0.0);
  // Sweeping prow nose upward
  shape.bezierCurveTo(0.6, 0.04, 0.68, 0.22, 0.62, 0.42);
  shape.bezierCurveTo(0.58, 0.5, 0.48, 0.5, 0.43, 0.42);
  // Dip gracefully into cockpit rail
  shape.bezierCurveTo(0.32, 0.26, 0.06, 0.24, -0.16, 0.27);
  // Rise gracefully up into scrolled backrest
  shape.bezierCurveTo(-0.34, 0.31, -0.46, 0.54, -0.58, 0.58);
  shape.bezierCurveTo(-0.67, 0.6, -0.7, 0.49, -0.64, 0.42);
  // Outer back curve back down to chassis floor
  shape.bezierCurveTo(-0.62, 0.28, -0.62, 0.1, -0.56, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 22
  });

  // Rotate so shape's +X aligns with +Z (forward) and extrusion depth aligns with X
  geo.rotateY(-Math.PI * 0.5);
  geo.translate(0.0275, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds one handcrafted hot-cocoa mug with handle, glossy chocolate fill, and plump marshmallow domes.
 */
function buildCocoaMug(
  mats: VillageMaterials,
  geometries: THREE.BufferGeometry[],
  isRedMug: boolean
): THREE.Group {
  const mug = new THREE.Group();

  const bodyGeo = new THREE.CylinderGeometry(0.088, 0.078, 0.16, 16);
  geometries.push(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, isRedMug ? mats.sleighRed : mats.gingerbreadWall);
  body.position.y = 0.08;
  body.castShadow = true;
  body.receiveShadow = true;
  mug.add(body);

  // Piped royal-icing rim collar
  const rimGeo = new THREE.TorusGeometry(0.086, 0.014, 8, 18);
  rimGeo.rotateX(Math.PI * 0.5);
  geometries.push(rimGeo);
  const rim = new THREE.Mesh(rimGeo, mats.royalIcing);
  rim.position.y = 0.158;
  mug.add(rim);

  // Curved C-handle
  const handleGeo = new THREE.TorusGeometry(0.048, 0.013, 8, 14, Math.PI * 1.15);
  geometries.push(handleGeo);
  const handle = new THREE.Mesh(handleGeo, isRedMug ? mats.royalIcing : mats.sleighRed);
  handle.rotation.z = -Math.PI * 0.55;
  handle.position.set(0.088, 0.082, 0);
  handle.castShadow = true;
  mug.add(handle);

  // Rich hot cocoa surface
  const cocoaGeo = new THREE.CircleGeometry(0.078, 16);
  cocoaGeo.rotateX(-Math.PI * 0.5);
  geometries.push(cocoaGeo);
  const cocoa = new THREE.Mesh(cocoaGeo, mats.chocolateDark);
  cocoa.position.y = 0.152;
  mug.add(cocoa);

  // 3 tiny plump marshmallow domes floating on top
  const marshGeo = new THREE.CylinderGeometry(0.022, 0.023, 0.024, 10);
  geometries.push(marshGeo);
  const offsets: Array<[number, number, number]> = [
    [-0.024, 0.162, 0.018],
    [0.026, 0.164, 0.014],
    [0.002, 0.161, -0.026]
  ];
  for (let i = 0; i < offsets.length; i++) {
    const [mx, my, mz] = offsets[i];
    const m = new THREE.Mesh(marshGeo, mats.royalIcing);
    m.position.set(mx, my, mz);
    m.rotation.set(0.14 * (i - 1), i * 1.1, 0.12 * (1 - i));
    mug.add(m);
  }

  return mug;
}

/**
 * Creates a soft radial contact shadow texture shaped to the sleigh's runner & hull footprint.
 */
function createSleighContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    // Broad soft ambient occlusion under sleigh hull
    const outerGrad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.06,
      size * 0.5,
      size * 0.5,
      size * 0.48
    );
    outerGrad.addColorStop(0.0, 'rgba(20, 26, 46, 0.54)');
    outerGrad.addColorStop(0.42, 'rgba(22, 28, 50, 0.34)');
    outerGrad.addColorStop(0.75, 'rgba(24, 32, 56, 0.12)');
    outerGrad.addColorStop(1.0, 'rgba(24, 32, 56, 0.0)');
    ctx.fillStyle = outerGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle darker contact strips right beneath left & right peppermint runners
    for (const rx of [size * 0.24, size * 0.76]) {
      ctx.save();
      ctx.translate(rx, size * 0.5);
      ctx.scale(0.32, 1.0);
      const runnerGrad = ctx.createRadialGradient(0, 0, size * 0.02, 0, 0, size * 0.42);
      runnerGrad.addColorStop(0.0, 'rgba(14, 18, 34, 0.36)');
      runnerGrad.addColorStop(0.6, 'rgba(18, 24, 42, 0.14)');
      runnerGrad.addColorStop(1.0, 'rgba(18, 24, 42, 0.0)');
      ctx.fillStyle = runnerGrad;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Handcrafted gingerbread delivery sleigh (~1.35 long, ~0.85 wide) with peppermint runners,
 * royal icing rail piping, glowing brass nose-lantern, iced courier baker with fluttering scarf,
 * and 3 steaming hot cocoa mugs in the rear cargo rack.
 * Local +Z is forward.
 */
export function createSleighModel(mats: VillageMaterials): SleighModel {
  const geometries: THREE.BufferGeometry[] = [];
  const localMaterials: THREE.Material[] = [];
  const localTextures: THREE.Texture[] = [];

  const root = new THREE.Group();
  root.name = 'gingerbreadDeliverySleigh';

  const popGroup = new THREE.Group();
  root.add(popGroup);

  // Soft radial contact shadow anchored to ground beneath runners so sleigh feels weighted in snow
  const contactShadowTex = createSleighContactShadowTexture();
  localTextures.push(contactShadowTex);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  localMaterials.push(contactShadowMat);
  const contactShadowGeo = new THREE.PlaneGeometry(1.36, 1.76);
  contactShadowGeo.rotateX(-Math.PI * 0.5);
  geometries.push(contactShadowGeo);
  const contactShadowMesh = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadowMesh.name = 'sleighContactShadow';
  // Seated cleanly above snow (0.0) & wafer plaza bevel (0.026) while tucked under runner tubes (y = 0.036)
  contactShadowMesh.position.set(0, 0.03, 0.02);
  contactShadowMesh.renderOrder = 2;
  popGroup.add(contactShadowMesh);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.0;
  popGroup.add(bodyPivot);

  // --- 1. Curled Peppermint Candy-Cane Runners & Undercarriage ---
  const runnerSpacingX = 0.34;
  bodyPivot.add(buildPeppermintRunner(-runnerSpacingX, mats, geometries));
  bodyPivot.add(buildPeppermintRunner(runnerSpacingX, mats, geometries));

  // Transverse brass under-braces connecting the two runners
  const braceGeo = new THREE.CylinderGeometry(0.018, 0.018, runnerSpacingX * 2, 8);
  braceGeo.rotateZ(Math.PI * 0.5);
  geometries.push(braceGeo);

  const frontBrace = new THREE.Mesh(braceGeo, mats.brassPlaque);
  frontBrace.position.set(0, 0.14, 0.26);
  bodyPivot.add(frontBrace);

  const rearBrace = new THREE.Mesh(braceGeo, mats.brassPlaque);
  rearBrace.position.set(0, 0.14, -0.34);
  bodyPivot.add(rearBrace);

  // Runner trail anchor points at rear tips
  const leftRunnerTip = new THREE.Object3D();
  leftRunnerTip.position.set(-runnerSpacingX, 0.06, -0.66);
  bodyPivot.add(leftRunnerTip);

  const rightRunnerTip = new THREE.Object3D();
  rightRunnerTip.position.set(runnerSpacingX, 0.06, -0.66);
  bodyPivot.add(rightRunnerTip);

  // --- 2. Curved Gingerbread & Glazed Cranberry-Red Sleigh Hull ---
  const chassisY = 0.19;
  const sideOffsetX = 0.38;

  // Gingerbread floorboard deck
  const floorGeo = new THREE.BoxGeometry(0.76, 0.07, 1.08);
  geometries.push(floorGeo);
  const floor = new THREE.Mesh(floorGeo, mats.gingerbreadDark);
  floor.position.set(0, chassisY + 0.03, -0.04);
  floor.castShadow = true;
  floor.receiveShadow = true;
  bodyPivot.add(floor);

  // Sculpted cranberry-red sleigh side cheeks
  const sideGeo = createSleighSideGeometry();
  geometries.push(sideGeo);

  const leftSide = new THREE.Mesh(sideGeo, mats.sleighRed);
  leftSide.position.set(-sideOffsetX, chassisY, 0);
  leftSide.castShadow = true;
  leftSide.receiveShadow = true;
  bodyPivot.add(leftSide);

  const rightSide = new THREE.Mesh(sideGeo, mats.sleighRed);
  rightSide.position.set(sideOffsetX, chassisY, 0);
  rightSide.castShadow = true;
  rightSide.receiveShadow = true;
  bodyPivot.add(rightSide);

  // Warm gingerbread decorative inlay panels along outer sides
  const inlayGeo = new THREE.BoxGeometry(0.03, 0.16, 0.66);
  geometries.push(inlayGeo);
  for (const sign of [-1, 1]) {
    const inlay = new THREE.Mesh(inlayGeo, mats.gingerbreadWall);
    inlay.position.set(sign * (sideOffsetX + 0.032), chassisY + 0.15, -0.02);
    inlay.castShadow = true;
    bodyPivot.add(inlay);

    // Jewel gumdrop studs flanking the gingerbread inlay
    const studGeo = new THREE.SphereGeometry(0.032, 10, 8);
    geometries.push(studGeo);
    const studMats = [mats.gumdropEmerald, mats.gumdropAmber, mats.gumdropEmerald];
    for (let k = 0; k < 3; k++) {
      const stud = new THREE.Mesh(studGeo, studMats[k]);
      stud.scale.set(0.65, 1, 1);
      stud.position.set(sign * (sideOffsetX + 0.048), chassisY + 0.15, -0.22 + k * 0.22);
      bodyPivot.add(stud);
    }
  }

  // Curved front dashboard cowl
  const dashGeo = new THREE.BoxGeometry(0.76, 0.32, 0.08);
  geometries.push(dashGeo);
  const dash = new THREE.Mesh(dashGeo, mats.sleighRed);
  dash.position.set(0, chassisY + 0.24, 0.49);
  dash.rotation.x = 0.28;
  dash.castShadow = true;
  dash.receiveShadow = true;
  bodyPivot.add(dash);

  // Gingerbread prow crest lip
  const prowLipGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.82, 12);
  prowLipGeo.rotateZ(Math.PI * 0.5);
  geometries.push(prowLipGeo);
  const prowLip = new THREE.Mesh(prowLipGeo, mats.gingerbreadDark);
  prowLip.position.set(0, chassisY + 0.42, 0.55);
  prowLip.castShadow = true;
  bodyPivot.add(prowLip);

  // High scrolled gingerbread backrest behind courier
  const backrestGeo = new THREE.BoxGeometry(0.76, 0.42, 0.075);
  geometries.push(backrestGeo);
  const backrest = new THREE.Mesh(backrestGeo, mats.gingerbreadWall);
  backrest.position.set(0, chassisY + 0.34, -0.54);
  backrest.rotation.x = -0.22;
  backrest.castShadow = true;
  backrest.receiveShadow = true;
  bodyPivot.add(backrest);

  // Backrest top scroll bolster in cranberry red
  const bolsterGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.84, 14);
  bolsterGeo.rotateZ(Math.PI * 0.5);
  geometries.push(bolsterGeo);
  const bolster = new THREE.Mesh(bolsterGeo, mats.sleighRed);
  bolster.position.set(0, chassisY + 0.54, -0.6);
  bolster.castShadow = true;
  bodyPivot.add(bolster);

  // Cozy bench seat for courier
  const seatGeo = new THREE.BoxGeometry(0.68, 0.14, 0.36);
  geometries.push(seatGeo);
  const seat = new THREE.Mesh(seatGeo, mats.gingerbreadWall);
  seat.position.set(0, chassisY + 0.12, 0.03);
  seat.castShadow = true;
  seat.receiveShadow = true;
  bodyPivot.add(seat);

  const cushionGeo = new THREE.BoxGeometry(0.64, 0.06, 0.32);
  geometries.push(cushionGeo);
  const cushion = new THREE.Mesh(cushionGeo, mats.chocolateDark);
  cushion.position.set(0, chassisY + 0.21, 0.03);
  bodyPivot.add(cushion);

  // Royal icing bead piping tracing both sculpted side rails and crest lines
  for (const sign of [-1, 1]) {
    const railX = sign * (sideOffsetX + 0.005);
    const railPts = [
      new THREE.Vector3(railX, chassisY + 0.54, -0.58),
      new THREE.Vector3(railX, chassisY + 0.39, -0.36),
      new THREE.Vector3(railX, chassisY + 0.28, -0.14),
      new THREE.Vector3(railX, chassisY + 0.26, 0.12),
      new THREE.Vector3(railX, chassisY + 0.34, 0.34),
      new THREE.Vector3(railX, chassisY + 0.45, 0.52)
    ];
    const railIcing = createIcingBeadLine(railPts, 0.026, 0.044, mats.royalIcing);
    geometries.push(railIcing.geometry);
    bodyPivot.add(railIcing);
  }

  // Piped royal-icing beads across prow crest & backrest scroll
  const prowIcing = createIcingBeadLine(
    [
      new THREE.Vector3(-0.37, chassisY + 0.45, 0.56),
      new THREE.Vector3(0, chassisY + 0.48, 0.58),
      new THREE.Vector3(0.37, chassisY + 0.45, 0.56)
    ],
    0.026,
    0.045,
    mats.royalIcing
  );
  geometries.push(prowIcing.geometry);
  bodyPivot.add(prowIcing);

  const backIcing = createIcingBeadLine(
    [
      new THREE.Vector3(-0.39, chassisY + 0.58, -0.6),
      new THREE.Vector3(0, chassisY + 0.61, -0.61),
      new THREE.Vector3(0.39, chassisY + 0.58, -0.6)
    ],
    0.027,
    0.046,
    mats.royalIcing
  );
  geometries.push(backIcing.geometry);
  bodyPivot.add(backIcing);

  // --- 3. Warm Glowing Brass Nose-Lantern on the Prow ---
  const lanternBracketCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, chassisY + 0.38, 0.54),
    new THREE.Vector3(0, chassisY + 0.49, 0.66),
    new THREE.Vector3(0, chassisY + 0.45, 0.77)
  ]);
  const bracketGeo = new THREE.TubeGeometry(lanternBracketCurve, 14, 0.016, 8, false);
  geometries.push(bracketGeo);
  const bracketMesh = new THREE.Mesh(bracketGeo, mats.brassPlaque);
  bracketMesh.castShadow = true;
  bodyPivot.add(bracketMesh);

  const lanternSwingPivot = new THREE.Group();
  lanternSwingPivot.position.set(0, chassisY + 0.45, 0.77);
  bodyPivot.add(lanternSwingPivot);

  const lanternCapGeo = new THREE.ConeGeometry(0.078, 0.06, 8);
  geometries.push(lanternCapGeo);
  const lanternCap = new THREE.Mesh(lanternCapGeo, mats.brassPlaque);
  lanternCap.position.y = -0.04;
  lanternSwingPivot.add(lanternCap);

  const lanternCoreGeo = new THREE.CylinderGeometry(0.056, 0.046, 0.11, 8);
  geometries.push(lanternCoreGeo);
  const lanternCore = new THREE.Mesh(lanternCoreGeo, mats.lanternGlow);
  lanternCore.position.y = -0.115;
  lanternSwingPivot.add(lanternCore);

  const lanternBaseGeo = new THREE.CylinderGeometry(0.062, 0.044, 0.032, 8);
  geometries.push(lanternBaseGeo);
  const lanternBase = new THREE.Mesh(lanternBaseGeo, mats.brassPlaque);
  lanternBase.position.y = -0.18;
  lanternSwingPivot.add(lanternBase);

  // Subtle brass vertical ribs framing the glowing lantern pane
  const ribGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.12, 6);
  geometries.push(ribGeo);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const rib = new THREE.Mesh(ribGeo, mats.brassPlaque);
    rib.position.set(Math.cos(ang) * 0.058, -0.115, Math.sin(ang) * 0.058);
    lanternSwingPivot.add(rib);
  }

  const lanternLight = new THREE.PointLight(0xffbd66, 2.2, 7, 2);
  lanternLight.position.set(0, -0.11, 0.06);
  lanternSwingPivot.add(lanternLight);

  // --- 4. Cute Iced Gingerbread Courier Baker ---
  const courier = new THREE.Group();
  courier.position.set(0, chassisY + 0.24, 0.06);
  bodyPivot.add(courier);

  // Rounded gingerbread torso
  const torsoGeo = new THREE.CapsuleGeometry(0.14, 0.14, 8, 14);
  geometries.push(torsoGeo);
  const torso = new THREE.Mesh(torsoGeo, mats.gingerbreadWall);
  torso.position.y = 0.18;
  torso.scale.set(1.06, 1.0, 0.78);
  torso.castShadow = true;
  torso.receiveShadow = true;
  courier.add(torso);

  // Piped royal-icing apron trim & two cheerful buttons on chest
  const btnGeo = new THREE.SphereGeometry(0.022, 8, 6);
  geometries.push(btnGeo);
  for (let b = 0; b < 2; b++) {
    const btn = new THREE.Mesh(btnGeo, b === 0 ? mats.gumdropEmerald : mats.royalIcing);
    btn.position.set(0, 0.16 + b * 0.075, 0.112);
    btn.scale.set(1, 1, 0.6);
    courier.add(btn);
  }

  // Arms reaching forward to hold the pretzel-wood reins bar
  const armGeo = new THREE.CapsuleGeometry(0.044, 0.15, 6, 10);
  geometries.push(armGeo);
  const cuffGeo = new THREE.TorusGeometry(0.045, 0.012, 6, 12);
  geometries.push(cuffGeo);
  const mittenGeo = new THREE.SphereGeometry(0.046, 10, 8);
  geometries.push(mittenGeo);

  for (const sign of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, mats.gingerbreadWall);
    arm.position.set(sign * 0.155, 0.22, 0.09);
    arm.rotation.set(1.12, 0, sign * -0.25);
    arm.castShadow = true;
    courier.add(arm);

    const cuff = new THREE.Mesh(cuffGeo, mats.royalIcing);
    cuff.position.set(sign * 0.165, 0.19, 0.175);
    cuff.rotation.x = Math.PI * 0.4;
    courier.add(cuff);

    const mitten = new THREE.Mesh(mittenGeo, mats.sleighRed);
    mitten.position.set(sign * 0.155, 0.185, 0.215);
    mitten.castShadow = true;
    courier.add(mitten);
  }

  // Caramelized pretzel steering/reins bar across the mittens
  const reinsBarGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8);
  reinsBarGeo.rotateZ(Math.PI * 0.5);
  geometries.push(reinsBarGeo);
  const reinsBar = new THREE.Mesh(reinsBarGeo, mats.pretzelWood);
  reinsBar.position.set(0, 0.185, 0.235);
  courier.add(reinsBar);

  // Gingerbread head (plump cookie disc/sphere)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.43, 0.01);
  courier.add(headGroup);

  const headGeo = new THREE.SphereGeometry(0.145, 18, 14);
  geometries.push(headGeo);
  const head = new THREE.Mesh(headGeo, mats.gingerbreadWall);
  head.scale.set(1.04, 0.96, 0.82);
  head.castShadow = true;
  head.receiveShadow = true;
  headGroup.add(head);

  // Chocolate-chip eyes + tiny royal icing sparkle dots + rosy cheeks
  const eyeGeo = new THREE.SphereGeometry(0.02, 8, 6);
  const glintGeo = new THREE.SphereGeometry(0.007, 6, 4);
  const cheekGeo = new THREE.SphereGeometry(0.024, 8, 6);
  geometries.push(eyeGeo, glintGeo, cheekGeo);

  for (const sign of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, mats.chocolateDark);
    eye.position.set(sign * 0.052, 0.025, 0.114);
    eye.scale.set(1, 1.05, 0.65);
    headGroup.add(eye);

    const glint = new THREE.Mesh(glintGeo, mats.royalIcing);
    glint.position.set(sign * 0.046, 0.032, 0.127);
    headGroup.add(glint);

    const cheek = new THREE.Mesh(cheekGeo, mats.sleighRed);
    cheek.position.set(sign * 0.088, -0.012, 0.095);
    cheek.scale.set(1.1, 0.72, 0.45);
    headGroup.add(cheek);
  }

  // Piped royal-icing cheerful smile arc
  const smilePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const ang = Math.PI * 1.15 + t * Math.PI * 0.7;
    smilePts.push(
      new THREE.Vector3(
        Math.cos(ang) * 0.056,
        -0.018 + Math.sin(ang) * 0.038,
        0.118 + Math.sin(t * Math.PI) * 0.01
      )
    );
  }
  const smileIcing = createIcingBeadLine(smilePts, 0.011, 0.016, mats.royalIcing);
  geometries.push(smileIcing.geometry);
  headGroup.add(smileIcing);

  // Tiny chef / winter baker's hat tilted playfully
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.11, -0.01);
  hatGroup.rotation.set(-0.14, 0, -0.1);
  headGroup.add(hatGroup);

  const hatBandGeo = new THREE.CylinderGeometry(0.118, 0.112, 0.068, 16);
  geometries.push(hatBandGeo);
  const hatBand = new THREE.Mesh(hatBandGeo, mats.royalIcing);
  hatBand.position.y = 0.03;
  hatBand.castShadow = true;
  hatGroup.add(hatBand);

  const hatRibbonGeo = new THREE.CylinderGeometry(0.121, 0.121, 0.02, 16);
  geometries.push(hatRibbonGeo);
  const hatRibbon = new THREE.Mesh(hatRibbonGeo, mats.sleighRed);
  hatRibbon.position.y = 0.014;
  hatGroup.add(hatRibbon);

  // Puffy chef toque crown (3 overlapping royal-icing puffs for handmade silhouette)
  const crownGeo = new THREE.SphereGeometry(0.11, 14, 12);
  geometries.push(crownGeo);
  const crownCenter = new THREE.Mesh(crownGeo, mats.royalIcing);
  crownCenter.position.set(0, 0.12, 0);
  crownCenter.scale.set(1.12, 0.82, 1.04);
  crownCenter.castShadow = true;
  hatGroup.add(crownCenter);

  const puffGeo = new THREE.SphereGeometry(0.068, 10, 8);
  geometries.push(puffGeo);
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    const puff = new THREE.Mesh(puffGeo, mats.royalIcing);
    puff.position.set(Math.cos(a) * 0.068, 0.105, Math.sin(a) * 0.062);
    hatGroup.add(puff);
  }

  // Flowing cranberry scarf around neck + 3-segment fluttering tail
  const scarfCollarGeo = new THREE.TorusGeometry(0.118, 0.036, 10, 18);
  scarfCollarGeo.rotateX(Math.PI * 0.5);
  geometries.push(scarfCollarGeo);
  const scarfCollar = new THREE.Mesh(scarfCollarGeo, mats.sleighRed);
  scarfCollar.position.set(0, 0.305, 0.01);
  scarfCollar.castShadow = true;
  courier.add(scarfCollar);

  const scarfSegments: THREE.Group[] = [];
  const segLengths = [0.15, 0.15, 0.14];
  let parentObj: THREE.Object3D = courier;
  for (let s = 0; s < segLengths.length; s++) {
    const segPivot = new THREE.Group();
    if (s === 0) {
      segPivot.position.set(0.085, 0.295, -0.08);
    } else {
      segPivot.position.set(0, 0, -segLengths[s - 1]);
    }
    const len = segLengths[s];
    const segGeo = new THREE.BoxGeometry(0.074 - s * 0.008, 0.024, len);
    geometries.push(segGeo);
    const segMesh = new THREE.Mesh(segGeo, mats.sleighRed);
    segMesh.position.set(0, 0, -len * 0.5);
    segMesh.castShadow = true;
    segPivot.add(segMesh);

    // Royal-icing fringe stripe at the scarf tip
    if (s === segLengths.length - 1) {
      const stripeGeo = new THREE.BoxGeometry(0.064, 0.028, 0.025);
      geometries.push(stripeGeo);
      const stripe = new THREE.Mesh(stripeGeo, mats.royalIcing);
      stripe.position.set(0, 0, -len + 0.02);
      segPivot.add(stripe);
    }

    parentObj.add(segPivot);
    scarfSegments.push(segPivot);
    parentObj = segPivot;
  }

  // --- 5. Rear Cargo Rack with 3 Steaming Hot Cocoa Mugs ---
  const cargoGroup = new THREE.Group();
  cargoGroup.position.set(0, chassisY + 0.11, -0.32);
  bodyPivot.add(cargoGroup);

  const trayGeo = new THREE.BoxGeometry(0.64, 0.05, 0.28);
  geometries.push(trayGeo);
  const tray = new THREE.Mesh(trayGeo, mats.pretzelWood);
  tray.castShadow = true;
  tray.receiveShadow = true;
  cargoGroup.add(tray);

  // Brass retainer rail around the cocoa mugs
  const railHGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.64, 8);
  railHGeo.rotateZ(Math.PI * 0.5);
  geometries.push(railHGeo);
  const railFront = new THREE.Mesh(railHGeo, mats.brassPlaque);
  railFront.position.set(0, 0.085, 0.13);
  cargoGroup.add(railFront);
  const railBack = new THREE.Mesh(railHGeo, mats.brassPlaque);
  railBack.position.set(0, 0.085, -0.13);
  cargoGroup.add(railBack);

  const postGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.1, 6);
  geometries.push(postGeo);
  for (const sx of [-0.31, 0.31]) {
    for (const sz of [-0.13, 0.13]) {
      const post = new THREE.Mesh(postGeo, mats.brassPlaque);
      post.position.set(sx, 0.05, sz);
      cargoGroup.add(post);
    }
  }

  // 3 handcrafted hot cocoa mugs + gentle rising steam wisps
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xfff8ee,
    transparent: true,
    opacity: 0.42,
    depthWrite: false
  });
  localMaterials.push(steamMat);

  const steamGeo = new THREE.SphereGeometry(0.032, 8, 6);
  geometries.push(steamGeo);
  const steamPuffs: SteamPuff[] = [];

  const mugConfigs: Array<{ x: number; z: number; rotY: number; red: boolean }> = [
    { x: -0.2, z: -0.01, rotY: 0.55, red: true },
    { x: 0.0, z: 0.02, rotY: -0.35, red: false },
    { x: 0.2, z: -0.01, rotY: 2.35, red: true }
  ];

  for (let i = 0; i < mugConfigs.length; i++) {
    const cfg = mugConfigs[i];
    const mug = buildCocoaMug(mats, geometries, cfg.red);
    mug.position.set(cfg.x, 0.025, cfg.z);
    mug.rotation.y = cfg.rotY;
    cargoGroup.add(mug);

    // 2 soft miniature steam puffs rising from each mug
    for (let k = 0; k < 2; k++) {
      const pMesh = new THREE.Mesh(steamGeo, steamMat);
      const basePos = new THREE.Vector3(cfg.x, 0.22, cfg.z);
      pMesh.position.copy(basePos);
      cargoGroup.add(pMesh);
      steamPuffs.push({
        mesh: pMesh,
        basePos,
        phase: i * 0.37 + k * 0.5,
        speed: 0.72 + i * 0.08
      });
    }
  }

  // --- Animation state ---
  let smoothBank = 0;
  let smoothPitch = 0;
  let smoothLanternSwing = 0;
  let smoothHeadTurn = 0;

  const updateAnimation = (
    dt: number,
    elapsed: number,
    state: SleighAnimationState
  ): void => {
    const speedRatio = Math.min(1.5, state.speed / Math.max(0.001, state.maxSpeed));
    const lerpFactor = 1 - Math.exp(-10 * dt);

    // Joyful banking into turns (lean inward into turn direction)
    const targetBank = THREE.MathUtils.clamp(-state.turnRate * 0.14 * Math.min(1, speedRatio + 0.15), -0.34, 0.34);
    smoothBank += (targetBank - smoothBank) * lerpFactor;

    // Subtle pitch nose-lift under boost/speed + bouncy snow ripple + collision bounce
    const snowWave = Math.sin(elapsed * (6.5 + speedRatio * 7.0)) * 0.016 * Math.min(1, speedRatio * 1.4);
    const boostLift = state.isBoosted ? -0.055 : 0;
    const targetPitch = boostLift + snowWave * 1.4 - state.bumpBounce * 0.14;
    smoothPitch += (targetPitch - smoothPitch) * lerpFactor;

    bodyPivot.rotation.z = smoothBank;
    bodyPivot.rotation.x = smoothPitch;
    const liftY =
      Math.max(0, snowWave * 0.85) +
      Math.abs(smoothBank) * 0.06 +
      state.bumpBounce * 0.11;
    bodyPivot.position.y = liftY;

    // Grounded contact shadow subtly softens & widens when sleigh hops over snow bumps
    const liftFade = THREE.MathUtils.clamp(1.0 - liftY * 1.6, 0.55, 1.0);
    contactShadowMat.opacity = 0.88 * liftFade;
    const shadowSpread = 1.0 + liftY * 0.45;
    contactShadowMesh.scale.set(shadowSpread, 1, shadowSpread);

    // Courier leans cheerfully into the turn
    const targetHead = THREE.MathUtils.clamp(state.turnRate * 0.14, -0.38, 0.38);
    smoothHeadTurn += (targetHead - smoothHeadTurn) * lerpFactor;
    headGroup.rotation.y = smoothHeadTurn;
    headGroup.rotation.z = -smoothBank * 0.35;

    // Flowing cranberry scarf flutter
    const flutterAmp = 0.08 + speedRatio * 0.24 + (state.isBoosted ? 0.12 : 0);
    const flutterFreq = 4.2 + speedRatio * 10.5 + (state.isBoosted ? 4.0 : 0);
    for (let s = 0; s < scarfSegments.length; s++) {
      const seg = scarfSegments[s];
      const waveY = Math.sin(elapsed * flutterFreq - s * 1.15) * flutterAmp * (0.7 + s * 0.35);
      const waveX = Math.cos(elapsed * (flutterFreq * 0.75) - s * 0.9) * flutterAmp * 0.45;
      seg.rotation.y = waveY - smoothBank * 0.6;
      seg.rotation.x = 0.12 * (1 - Math.min(1, speedRatio)) + waveX;
    }

    // Gentle brass nose-lantern swing & cozy warm pulse
    const targetSwing = THREE.MathUtils.clamp(-smoothBank * 1.15, -0.45, 0.45);
    smoothLanternSwing += (targetSwing - smoothLanternSwing) * (1 - Math.exp(-7 * dt));
    lanternSwingPivot.rotation.z = smoothLanternSwing + Math.sin(elapsed * 3.8) * 0.04;
    lanternSwingPivot.rotation.x = Math.min(0.28, speedRatio * 0.16);

    const pulse = 1 + Math.sin(elapsed * 5.2) * 0.06;
    lanternLight.intensity = (state.isBoosted ? 3.1 : 2.2) * pulse;

    // Animate miniature cocoa steam curls drifting gently backward as sleigh glides
    for (let i = 0; i < steamPuffs.length; i++) {
      const puff = steamPuffs[i];
      const t = (elapsed * puff.speed + puff.phase) % 1;
      puff.mesh.position.set(
        puff.basePos.x + Math.sin(elapsed * 3.2 + i) * 0.025 * t,
        puff.basePos.y + t * 0.28,
        puff.basePos.z - t * (0.04 + speedRatio * 0.24)
      );
      const scale = Math.sin(t * Math.PI) * (0.65 + t * 0.85);
      puff.mesh.scale.setScalar(Math.max(0.001, scale));
    }
  };

  const getRunnerWorldPositions = (outLeft: THREE.Vector3, outRight: THREE.Vector3): void => {
    leftRunnerTip.getWorldPosition(outLeft);
    rightRunnerTip.getWorldPosition(outRight);
  };

  const setPopScale = (scale: number): void => {
    const s = Math.max(0.001, scale);
    popGroup.scale.setScalar(s);
  };

  const dispose = (): void => {
    for (const g of geometries) {
      g.dispose();
    }
    for (const m of localMaterials) {
      m.dispose();
    }
    for (const t of localTextures) {
      t.dispose();
    }
  };

  return {
    root,
    lanternLight,
    updateAnimation,
    getRunnerWorldPositions,
    setPopScale,
    dispose
  };
}
