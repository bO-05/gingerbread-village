import * as THREE from 'three';
import { createVillageMaterials } from './scene/materials';
import {
  createCandyCane,
  createFrostedPineTree,
  createGumdrop,
  createIcingBeadLine,
  createPipedWindow,
  createScallopedEaves
} from './scene/geometryHelpers';
import type { AppMode, SnowIntensity, VillageMood } from './types/village';

interface BootstrapState {
  mode: AppMode;
  mood: VillageMood;
  snow: SnowIntensity;
}

function bootstrapScaffoldPreview(): void {
  const canvas = document.getElementById('village-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;

  const state: BootstrapState = {
    mode: 'explore',
    mood: 'dusk',
    snow: 'flurry'
  };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1c120d');

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 4.2, 8.2);
  camera.lookAt(0, 1.2, 0);

  const hemi = new THREE.HemisphereLight('#ffd8b0', '#2a1d2e', 0.85);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#ffdfba', 1.8);
  keyLight.position.set(6, 10, 7);
  keyLight.castShadow = true;
  scene.add(keyLight);

  const mats = createVillageMaterials();
  mats.setWindowGlow(state.mood === 'morning' ? 0.5 : 1.35);

  const stage = new THREE.Group();
  scene.add(stage);

  // Miniature walnut + snow platter swatch demonstrating scaffold PBR materials & helpers
  const platter = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.35, 48), mats.walnutPlatter);
  platter.position.y = -0.18;
  platter.receiveShadow = true;
  stage.add(platter);

  const snowDisc = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.2, 0.08, 48), mats.powderedSnow);
  snowDisc.position.y = 0.02;
  snowDisc.receiveShadow = true;
  stage.add(snowDisc);

  // Sample gingerbread facade + roof + scalloped eaves + piped arched window
  const wall = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 1.5), mats.gingerbreadWall);
  wall.position.set(0, 0.78, -0.3);
  wall.castShadow = true;
  wall.receiveShadow = true;
  stage.add(wall);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.1, 4), mats.gingerbreadRoof);
  roof.rotation.y = Math.PI * 0.25;
  roof.position.set(0, 2.05, -0.3);
  roof.castShadow = true;
  stage.add(roof);

  const eaves = createScallopedEaves(2.05, 0.09, mats.royalIcing);
  eaves.position.set(0, 1.53, 0.48);
  stage.add(eaves);

  const win = createPipedWindow(0.65, 0.82, mats, true);
  win.position.set(0, 0.84, 0.45);
  stage.add(win);

  const ridgeIcing = createIcingBeadLine(
    [new THREE.Vector3(-0.96, 1.54, 0.46), new THREE.Vector3(0.96, 1.54, 0.46)],
    0.045,
    0.075,
    mats.royalIcing
  );
  stage.add(ridgeIcing);

  const pine = createFrostedPineTree(2.2, 0.75, mats, true);
  pine.position.set(-1.65, 0.05, 0.25);
  stage.add(pine);

  const cane = createCandyCane(1.15, 0.06, mats.peppermintStripe);
  cane.position.set(1.45, 0.05, 0.6);
  stage.add(cane);

  const drop = createGumdrop(0.24, 0.28, mats.gumdropRuby);
  drop.position.set(1.1, 0.05, 1.15);
  stage.add(drop);

  const onResize = (): void => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  const clock = new THREE.Clock();
  const tick = (): void => {
    requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    stage.rotation.y += dt * 0.22;
    renderer.render(scene, camera);
  };
  tick();
}

bootstrapScaffoldPreview();
