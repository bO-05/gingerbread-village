import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { AppMode, CameraDirector, LandmarkInfo } from '../types/village';

const HERO_POSITION = new THREE.Vector3(0, 20.4, 30.2);
const HERO_TARGET = new THREE.Vector3(0, 0.45, 0.6);

const TRANSITION_DURATION = 0.85;
const MAX_PAN_RADIUS = 14.0;
const MIN_TARGET_Y = 0.0;
const MAX_TARGET_Y = 5.5;

const FOLLOW_OFFSET_Y = 12.5;
const FOLLOW_OFFSET_Z = 11.5;
const FOLLOW_LOOK_AHEAD = 1.65;
const FOLLOW_SWAY_X = 1.15;
const FOLLOW_SWAY_Z = 0.85;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

interface CameraTransition {
  active: boolean;
  elapsed: number;
  duration: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
}

export function createCameraDirector(
  camera: THREE.PerspectiveCamera,
  domElement: HTMLElement
): CameraDirector {
  camera.position.copy(HERO_POSITION);
  camera.lookAt(HERO_TARGET);

  const controls = new OrbitControls(camera, domElement);
  controls.target.copy(HERO_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 7.5;
  controls.maxDistance = 48;
  controls.maxPolarAngle = Math.PI * 0.44;
  controls.minPolarAngle = 0.22;
  controls.panSpeed = 0.6;
  controls.rotateSpeed = 0.72;
  controls.zoomSpeed = 0.85;
  controls.screenSpacePanning = false;
  controls.update();

  let currentMode: AppMode = 'explore';
  let externalControlsEnabled = true;

  const transition: CameraTransition = {
    active: false,
    elapsed: 0,
    duration: TRANSITION_DURATION,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3()
  };

  // Scratch vectors to avoid per-frame GC allocations
  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  const followLook = new THREE.Vector3().copy(HERO_TARGET);
  let followInitialized = false;

  const clampTarget = (): void => {
    const target = controls.target;
    let clampedY = target.y;
    if (clampedY < MIN_TARGET_Y) clampedY = MIN_TARGET_Y;
    if (clampedY > MAX_TARGET_Y) clampedY = MAX_TARGET_Y;
    if (clampedY !== target.y) {
      const dy = clampedY - target.y;
      target.y = clampedY;
      camera.position.y += dy;
    }

    const horizDist = Math.hypot(target.x, target.z);
    if (horizDist > MAX_PAN_RADIUS) {
      const scale = MAX_PAN_RADIUS / horizDist;
      const newX = target.x * scale;
      const newZ = target.z * scale;
      camera.position.x += newX - target.x;
      camera.position.z += newZ - target.z;
      target.x = newX;
      target.z = newZ;
    }
  };

  const startTransition = (
    targetPos: THREE.Vector3,
    targetLook: THREE.Vector3,
    duration = TRANSITION_DURATION
  ): void => {
    transition.active = true;
    transition.elapsed = 0;
    transition.duration = Math.max(0.05, duration);
    transition.startPos.copy(camera.position);
    transition.endPos.copy(targetPos);
    transition.startTarget.copy(controls.target);
    transition.endTarget.copy(targetLook);
  };

  const syncControlsEnabled = (): void => {
    controls.enabled = currentMode !== 'game' && externalControlsEnabled;
  };

  const onControlStart = (): void => {
    if (transition.active) {
      transition.active = false;
    }
  };

  controls.addEventListener('start', onControlStart);

  const setMode = (mode: AppMode): void => {
    const previousMode = currentMode;
    currentMode = mode;

    if (mode === 'game') {
      transition.active = false;
      followLook.copy(controls.target);
      followInitialized = false;
      syncControlsEnabled();
      return;
    }

    syncControlsEnabled();
    if (previousMode === 'game') {
      startTransition(HERO_POSITION, HERO_TARGET, TRANSITION_DURATION);
    }
  };

  const focusLandmark = (landmark: LandmarkInfo): void => {
    if (currentMode === 'game') return;
    startTransition(landmark.cameraPosition, landmark.cameraTarget, TRANSITION_DURATION);
  };

  const resetOverview = (): void => {
    if (currentMode === 'game') return;
    startTransition(HERO_POSITION, HERO_TARGET, TRANSITION_DURATION);
  };

  const followTarget = (pos: THREE.Vector3, heading: number, dt: number): void => {
    if (currentMode !== 'game') return;

    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const forwardX = Math.sin(heading);
    const forwardZ = Math.cos(heading);

    // Gently keep the southern elevated diorama vantage while leaning subtly with the sleigh
    desiredPos.set(
      pos.x * 0.88 - forwardX * FOLLOW_SWAY_X,
      pos.y + FOLLOW_OFFSET_Y,
      pos.z * 0.88 + FOLLOW_OFFSET_Z - forwardZ * FOLLOW_SWAY_Z
    );

    desiredLook.set(
      pos.x + forwardX * FOLLOW_LOOK_AHEAD,
      pos.y + 0.65,
      pos.z + forwardZ * FOLLOW_LOOK_AHEAD
    );

    if (!followInitialized) {
      followLook.copy(controls.target);
      followInitialized = true;
    }

    const posAlpha = 1 - Math.exp(-5.0 * safeDt);
    const lookAlpha = 1 - Math.exp(-7.2 * safeDt);

    camera.position.lerp(desiredPos, posAlpha);
    followLook.lerp(desiredLook, lookAlpha);
    controls.target.copy(followLook);
    camera.lookAt(followLook);
  };

  const update = (dt: number): void => {
    if (currentMode === 'game') return;

    const safeDt = Math.min(Math.max(dt, 0), 0.1);

    if (transition.active) {
      transition.elapsed += safeDt;
      const rawT = Math.min(transition.elapsed / transition.duration, 1);
      const eased = easeInOutCubic(rawT);

      camera.position.lerpVectors(transition.startPos, transition.endPos, eased);
      controls.target.lerpVectors(transition.startTarget, transition.endTarget, eased);
      camera.lookAt(controls.target);

      if (rawT >= 1) {
        transition.active = false;
        clampTarget();
        controls.update();
      }
      return;
    }

    controls.update();
    clampTarget();
  };

  const setControlsEnabled = (enabled: boolean): void => {
    externalControlsEnabled = enabled;
    syncControlsEnabled();
  };

  const dispose = (): void => {
    controls.removeEventListener('start', onControlStart);
    controls.dispose();
  };

  return {
    setMode,
    focusLandmark,
    resetOverview,
    followTarget,
    update,
    setControlsEnabled,
    dispose
  };
}
