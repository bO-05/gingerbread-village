import * as THREE from 'three';
import './ui/styles.css';
import { createVillageMaterials } from './scene/materials';
import { buildVillageEnvironment } from './scene/environment';
import { buildVillageLandmarks } from './scene/buildings';
import { createPostProcessing } from './scene/postProcessing';
import { createDeliveryGame } from './game/deliveryGame';
import { createSoundEngine } from './audio/soundEngine';
import { createCameraDirector } from './scene/cameraDirector';
import { mountVillageUI } from './ui/AppUI';
import {
  buildChallengeUrl,
  buildShareUrl,
  decodeVillageState,
  sanitizePlaqueText
} from './ui/shareState';
import {
  exportHolidayPostcard,
  renderHolidayPostcardCanvas
} from './ui/postcardExport';
import type {
  AppMode,
  DecorKind,
  DeliveryTarget,
  GameSnapshot,
  GameStatus,
  LandmarkId,
  LandmarkInfo,
  SnowIntensity,
  VillageMood
} from './types/village';

const MOOD_WINDOW_GLOW: Record<VillageMood, number> = {
  dusk: 1.15,
  night: 1.85,
  morning: 0.35
};

const LANDMARK_ACTION_TOASTS: Record<LandmarkId, string> = {
  bakery: 'Hearth ovens stoked — cardamom steam drifts over the square.',
  windmill: 'An alpine gust catches the wafer-latticed sails!',
  chapel: 'The cast-caramel steeple bell chimes across the snowdrifts.',
  apothecary: 'Spiced peppermint elixir shimmers behind the scalloped shutters.',
  toyshop: 'Clockwork marzipan toys spring to life in the bow window!',
  pond: 'Lanternlight ripples across the poured sugar-glass pond.'
};

const LANDMARK_SPARKLE_COLORS: Record<LandmarkId, number> = {
  bakery: 0xffcf70,
  windmill: 0xd8f0ff,
  chapel: 0xffd27d,
  apothecary: 0x9ef5d0,
  toyshop: 0xff8a7a,
  pond: 0xa8e8ff
};

const CLICK_DRAG_THRESHOLD_PX = 6;

async function copyTextToClipboard(text: string): Promise<void> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Fall through to legacy textarea fallback
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  } catch {
    // Never throw in restricted or headless browsers
  }
}

interface VillageDebugAPI {
  setMood: (mood: VillageMood) => void;
  setMode: (mode: AppMode) => void;
  setSnow: (intensity: SnowIntensity) => void;
  setPlaqueText: (text: string) => void;
  setZenMode: (zen: boolean) => void;
  renderPostcardDataUrl: (plaqueOverride?: string) => string;
  focusLandmark: (id: LandmarkId) => boolean;
  resetOverview: () => void;
  placeDecoration: (kind: DecorKind, x: number, z: number) => boolean;
  triggerLandmarkAction: (id: LandmarkId) => boolean;
  startGame: () => void;
  steerGame: (x: number | null, z?: number) => void;
  stepSimulation: (seconds: number) => void;
  setPaused: (paused: boolean) => void;
  getStats: () => {
    mode: AppMode;
    mood: VillageMood;
    snow: SnowIntensity;
    plaque: string;
    zenMode: boolean;
    decorCount: number;
    selectedLandmarkId: LandmarkId | null;
    landmarkIds: LandmarkId[];
    game: GameSnapshot;
    sleigh: { x: number; y: number; z: number; heading: number; speed: number };
    camera: { x: number; y: number; z: number };
    drawCalls: number;
    triangles: number;
  };
}

declare global {
  interface Window {
    __village?: VillageDebugAPI;
  }
}

function resolveLandmarkId(obj: THREE.Object3D | null): LandmarkId | null {
  let cursor: THREE.Object3D | null = obj;
  while (cursor) {
    const id = cursor.userData?.landmarkId as LandmarkId | undefined;
    if (id) return id;
    cursor = cursor.parent;
  }
  return null;
}

function bootstrapVillage(): void {
  const canvas = document.getElementById('village-canvas') as HTMLCanvasElement | null;
  const uiRoot = document.getElementById('ui-root') as HTMLElement | null;
  if (!canvas || !uiRoot) {
    throw new Error('Missing #village-canvas or #ui-root mount elements.');
  }

  // --- 1. WebGL Renderer & Scene ---
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / Math.max(window.innerHeight, 1),
    0.2,
    260
  );

  // --- 2. Build Subsystems & Post-Processing ---
  const materials = createVillageMaterials();
  const environment = buildVillageEnvironment(scene, materials);
  const landmarks = buildVillageLandmarks(materials);
  scene.add(landmarks.group);
  environment.registerChimneys(landmarks.chimneys);

  const postFX = createPostProcessing(renderer, scene, camera);

  const allObstacles = [...environment.obstacles, ...landmarks.obstacles];

  const sound = createSoundEngine();
  const cameraDirector = createCameraDirector(camera, renderer.domElement);

  // --- 3. Application State ---
  let currentMode: AppMode = 'explore';
  let currentMood: VillageMood = 'dusk';
  let currentSnow: SnowIntensity = 'flurry';
  let currentPlaque = '';
  let zenMode = false;
  let selectedDecorKind: DecorKind = 'gumdrop';
  let selectedLandmark: LandmarkInfo | null = null;
  let currentLandmarkGlow = MOOD_WINDOW_GLOW[currentMood];
  let prevGameStatus: GameStatus = 'idle';
  let audioUnlocked = false;

  landmarks.setMoodWindowGlow(currentLandmarkGlow);
  postFX.setMoodBloom(currentMood);

  const landmarkById = new Map<LandmarkId, LandmarkInfo>();
  const interactiveMeshes: THREE.Object3D[] = [];
  for (const lm of landmarks.landmarks) {
    landmarkById.set(lm.id, lm);
    for (const mesh of lm.interactiveMeshes) {
      interactiveMeshes.push(mesh);
    }
  }

  const unlockAudioOnce = (): void => {
    if (audioUnlocked) return;
    audioUnlocked = true;
    sound.unlock();
  };

  // --- 4. Cocoa Delivery Mini-Game ---
  let ui!: ReturnType<typeof mountVillageUI>;

  const deliveryGame = createDeliveryGame(scene, materials, {
    targets: landmarks.deliveryTargets,
    obstacles: allObstacles,
    platterPlayRadius: 13.0,
    onDelivery: (target: DeliveryTarget, combo: number, points: number) => {
      sound.playDeliveryChime(combo);
      landmarks.triggerLandmarkReaction(target.landmarkId);
      environment.spawnSparkleBurst(
        new THREE.Vector3(target.position.x, target.position.y + 0.9, target.position.z),
        0xffd978,
        36
      );
      const comboSuffix = combo > 1 ? ` · ${combo}x Combo!` : '';
      ui.showToast(`Delivered to ${target.name}! +${points}${comboSuffix}`);
    },
    onBoostPickup: () => {
      sound.playBoostShimmer();
      ui.showToast('Peppermint Rush! Sleigh speed boosted.');
    },
    onBump: () => {
      sound.playBumpThud();
    },
    onStateChange: (snapshot: GameSnapshot) => {
      if (prevGameStatus === 'playing' && snapshot.status === 'finished') {
        sound.playGameFinish();
      }
      prevGameStatus = snapshot.status;
      if (ui) {
        ui.updateGame(snapshot);
      }
    }
  });

  // --- 5. Mode, Mood, Plaque & Zen Orchestration ---
  const applyMood = (mood: VillageMood, playClick = false): void => {
    currentMood = mood;
    environment.setMood(mood);
    postFX.setMoodBloom(mood);
    ui.setMood(mood);
    if (playClick) sound.playUiClick();
  };

  const applySnow = (intensity: SnowIntensity, playClick = false): void => {
    currentSnow = intensity;
    environment.setSnowIntensity(intensity);
    ui.setSnow(intensity);
    if (playClick) sound.playUiClick();
  };

  const applyPlaqueText = (text: string, syncInput = true): void => {
    currentPlaque = sanitizePlaqueText(text);
    environment.setPlaqueText?.(currentPlaque);
    if (syncInput) {
      ui.setPlaqueText?.(currentPlaque);
    }
  };

  const triggerLandmarkAction = (id: LandmarkId): boolean => {
    const lm = landmarkById.get(id);
    if (!lm) return false;
    landmarks.triggerLandmarkReaction(id);
    sound.playLandmarkChime(id);
    const sparkleOrigin = lm.position.clone().add(new THREE.Vector3(0, 1.9, 0));
    environment.spawnSparkleBurst(sparkleOrigin, LANDMARK_SPARKLE_COLORS[id], 34);
    ui.showToast(LANDMARK_ACTION_TOASTS[id]);
    return true;
  };

  const focusLandmarkById = (id: LandmarkId): boolean => {
    const lm = landmarkById.get(id);
    if (!lm) return false;
    if (zenMode) {
      applyZenMode(false, false);
    }
    if (currentMode === 'game') {
      applyMode('explore');
    }
    selectedLandmark = lm;
    cameraDirector.focusLandmark(lm);
    ui.showLandmark(lm);
    return true;
  };

  const resetOverview = (): void => {
    selectedLandmark = null;
    ui.showLandmark(null);
    cameraDirector.resetOverview();
  };

  const startDeliveryRun = (): void => {
    if (zenMode) {
      zenMode = false;
      ui.setZenMode?.(false);
      cameraDirector.setZenDrift?.(false);
    }
    selectedLandmark = null;
    ui.showLandmark(null);
    ui.setHoverLabel(null);
    currentMode = 'game';
    ui.setMode('game');
    cameraDirector.setMode('game');
    deliveryGame.start();
    sound.playGameStart();
    canvas.style.cursor = 'pointer';
  };

  const applyMode = (nextMode: AppMode, playClick = false): void => {
    if (nextMode === 'game') {
      startDeliveryRun();
      return;
    }

    if (zenMode && nextMode !== 'explore') {
      zenMode = false;
      ui.setZenMode?.(false);
      cameraDirector.setZenDrift?.(false);
    }

    const wasGame = currentMode === 'game';
    currentMode = nextMode;

    if (wasGame) {
      deliveryGame.stop();
    }

    if (nextMode === 'decorate') {
      selectedLandmark = null;
      ui.showLandmark(null);
      ui.setHoverLabel(null);
      canvas.style.cursor = 'crosshair';
    } else {
      canvas.style.cursor = 'grab';
    }

    ui.setMode(nextMode);
    cameraDirector.setMode(nextMode);
    if (playClick) sound.playUiClick();
  };

  const applyZenMode = (zen: boolean, playClick = false): void => {
    const next = Boolean(zen);
    zenMode = next;

    if (next) {
      if (currentMode !== 'explore') {
        applyMode('explore', false);
      }
      selectedLandmark = null;
      ui.showLandmark(null);
      ui.setHoverLabel(null);
      cameraDirector.resetOverview();
    }

    ui.setZenMode?.(next);
    cameraDirector.setZenDrift?.(next);
    if (playClick) sound.playUiClick();
  };

  // --- 6. Mount Editorial UI ---
  ui = mountVillageUI(uiRoot, {
    onModeChange: (mode) => {
      unlockAudioOnce();
      applyMode(mode, mode !== 'game');
    },
    onMoodChange: (mood) => {
      unlockAudioOnce();
      applyMood(mood, true);
    },
    onSnowChange: (intensity) => {
      unlockAudioOnce();
      applySnow(intensity, true);
    },
    onMuteToggle: () => {
      unlockAudioOnce();
      const nextMuted = !sound.isMuted();
      sound.setMuted(nextMuted);
      ui.setMuted(nextMuted);
      if (!nextMuted) sound.playUiClick();
    },
    onSelectDecorKind: (kind) => {
      unlockAudioOnce();
      selectedDecorKind = kind;
      sound.playUiClick();
    },
    onUndoDecor: () => {
      unlockAudioOnce();
      if (environment.undoDecoration()) {
        ui.setDecorCount(environment.getDecorationCount());
        sound.playUiClick();
      }
    },
    onClearDecor: () => {
      unlockAudioOnce();
      if (environment.getDecorationCount() > 0) {
        environment.clearDecorations();
        ui.setDecorCount(0);
        sound.playUiClick();
        ui.showToast('Cleared placed treats from the snow.');
      }
    },
    onLandmarkAction: (id) => {
      unlockAudioOnce();
      triggerLandmarkAction(id);
    },
    onCloseLandmark: () => {
      unlockAudioOnce();
      resetOverview();
      sound.playUiClick();
    },
    onStartGame: () => {
      unlockAudioOnce();
      startDeliveryRun();
    },
    onExitGame: () => {
      unlockAudioOnce();
      applyMode('explore', true);
    },
    onResetCamera: () => {
      unlockAudioOnce();
      resetOverview();
      sound.playUiClick();
    },
    onPlaqueChange: (text) => {
      applyPlaqueText(text, false);
    },
    onCopyShareLink: () => {
      unlockAudioOnce();
      const shareUrl = buildShareUrl({
        mood: currentMood,
        snow: currentSnow,
        plaque: currentPlaque,
        decorations: environment.exportDecorations?.() ?? []
      });
      try {
        window.history.replaceState(null, '', shareUrl);
      } catch {
        // Ignore history restrictions in sandboxed iframes/file origins
      }
      void copyTextToClipboard(shareUrl);
      sound.playUiClick();
      ui.showToast('Village link copied! Anyone who opens it sees your village.');
    },
    onDownloadPostcard: () => {
      unlockAudioOnce();
      postFX.render();
      exportHolidayPostcard(canvas, {
        plaque: currentPlaque,
        mood: currentMood,
        decorCount: environment.getDecorationCount()
      });
      sound.playDecorPop();
      ui.showToast('Holiday postcard saved!');
    },
    onCopyChallengeLink: (score, fromName) => {
      unlockAudioOnce();
      const challengeUrl = buildChallengeUrl(score, fromName);
      void copyTextToClipboard(challengeUrl);
      sound.playUiClick();
      ui.showToast(
        `Challenge link copied! Share it to see who beats ${score.toLocaleString()} pts.`
      );
    },
    onZenChange: (zen) => {
      unlockAudioOnce();
      applyZenMode(zen, true);
    }
  });

  ui.setMode(currentMode);
  ui.setMood(currentMood);
  ui.setSnow(currentSnow);
  ui.setMuted(sound.isMuted());
  ui.setDecorCount(environment.getDecorationCount());

  // --- 6b. Hydrate Shareable URL State on Boot ---
  const hydratedState =
    decodeVillageState(window.location.href) ??
    decodeVillageState(`${window.location.search}${window.location.hash}`);

  if (hydratedState) {
    if (hydratedState.mood) {
      applyMood(hydratedState.mood, false);
    }
    if (hydratedState.snow) {
      applySnow(hydratedState.snow, false);
    }
    if (typeof hydratedState.plaque === 'string' && hydratedState.plaque.length > 0) {
      applyPlaqueText(hydratedState.plaque, true);
    }
    if (Array.isArray(hydratedState.decorations) && hydratedState.decorations.length > 0) {
      for (const item of hydratedState.decorations) {
        environment.placeDecoration(item.kind, new THREE.Vector3(item.x, 0, item.z));
      }
      ui.setDecorCount(environment.getDecorationCount());
    }
    if (hydratedState.challenge) {
      const { score, from } = hydratedState.challenge;
      deliveryGame.setChallengeTarget?.(score, from);
      ui.setChallengeBanner?.(score, from);
      ui.showToast(
        `Challenge from ${from}: Beat ${score.toLocaleString()} pts in Cocoa Delivery!`
      );
    }
  }

  // --- 7. Pointer, Raycasting & Input Wiring ---
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const snowPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const planeHit = new THREE.Vector3();

  let pointerDownActive = false;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let isGameSteering = false;

  const updatePointerNdc = (clientX: number, clientY: number): void => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(rect.width, 1);
    const h = Math.max(rect.height, 1);
    pointerNdc.x = ((clientX - rect.left) / w) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / h) * 2 + 1;
  };

  const raycastLandmark = (clientX: number, clientY: number): LandmarkInfo | null => {
    updatePointerNdc(clientX, clientY);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    for (let i = 0; i < hits.length; i++) {
      const id = resolveLandmarkId(hits[i].object);
      if (id) {
        return landmarkById.get(id) ?? null;
      }
    }
    return null;
  };

  const raycastSnowPlane = (clientX: number, clientY: number): THREE.Vector3 | null => {
    updatePointerNdc(clientX, clientY);
    raycaster.setFromCamera(pointerNdc, camera);
    return raycaster.ray.intersectPlane(snowPlane, planeHit) ? planeHit.clone() : null;
  };

  const onFirstInteraction = (): void => {
    unlockAudioOnce();
  };
  window.addEventListener('pointerdown', onFirstInteraction, { capture: true, once: true });
  window.addEventListener('keydown', onFirstInteraction, { capture: true, once: true });

  canvas.style.cursor = 'grab';

  canvas.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0) return;
    unlockAudioOnce();
    pointerDownActive = true;
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;

    if (currentMode === 'game') {
      isGameSteering = true;
      canvas.style.cursor = 'grabbing';
      const hit = raycastSnowPlane(e.clientX, e.clientY);
      deliveryGame.setPointerTarget(hit);
    }
  });

  canvas.addEventListener('pointermove', (e: PointerEvent) => {
    if (currentMode === 'game') {
      if (isGameSteering) {
        const hit = raycastSnowPlane(e.clientX, e.clientY);
        deliveryGame.setPointerTarget(hit);
        canvas.style.cursor = 'grabbing';
      } else {
        canvas.style.cursor = 'pointer';
      }
      ui.setHoverLabel(null);
      return;
    }

    if (currentMode === 'decorate') {
      canvas.style.cursor = pointerDownActive ? 'grabbing' : 'crosshair';
      ui.setHoverLabel(null);
      return;
    }

    if (zenMode) {
      canvas.style.cursor = pointerDownActive ? 'grabbing' : 'grab';
      ui.setHoverLabel(null);
      return;
    }

    // Explore mode
    if (pointerDownActive) {
      const dragDist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dragDist >= CLICK_DRAG_THRESHOLD_PX) {
        canvas.style.cursor = 'grabbing';
        ui.setHoverLabel(null);
        return;
      }
    }

    const hovered = raycastLandmark(e.clientX, e.clientY);
    if (hovered) {
      canvas.style.cursor = 'pointer';
      ui.setHoverLabel(hovered.name, e.clientX, e.clientY);
    } else {
      canvas.style.cursor = 'grab';
      ui.setHoverLabel(null);
    }
  });

  const handlePointerRelease = (e: PointerEvent): void => {
    if (isGameSteering) {
      isGameSteering = false;
      deliveryGame.setPointerTarget(null);
      if (currentMode === 'game') {
        canvas.style.cursor = 'pointer';
      }
    }

    if (!pointerDownActive) return;
    pointerDownActive = false;

    const dragDist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    if (dragDist >= CLICK_DRAG_THRESHOLD_PX || e.target !== canvas) {
      if (currentMode === 'explore') canvas.style.cursor = 'grab';
      if (currentMode === 'decorate') canvas.style.cursor = 'crosshair';
      return;
    }

    if (currentMode === 'explore' && !zenMode) {
      const hitLandmark = raycastLandmark(e.clientX, e.clientY);
      if (hitLandmark) {
        selectedLandmark = hitLandmark;
        cameraDirector.focusLandmark(hitLandmark);
        ui.showLandmark(hitLandmark);
        ui.setHoverLabel(null);
        sound.playUiClick();
      }
    } else if (currentMode === 'decorate') {
      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(environment.snowSurface, false);
      if (hits.length > 0) {
        const placed = environment.placeDecoration(selectedDecorKind, hits[0].point);
        if (placed) {
          sound.playDecorPop();
          ui.setDecorCount(environment.getDecorationCount());
        } else {
          ui.showToast('Pick an open snowy spot away from buildings, the pond, or tracks.');
        }
      } else {
        ui.showToast('Click directly on the snowy village platter to place a treat.');
      }
    }
  };

  window.addEventListener('pointerup', handlePointerRelease);
  window.addEventListener('pointercancel', handlePointerRelease);

  canvas.addEventListener('pointerleave', () => {
    ui.setHoverLabel(null);
  });

  // --- 8. Resize Handler ---
  const onResize = (): void => {
    const w = Math.max(window.innerWidth, 1);
    const h = Math.max(window.innerHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    postFX.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  // --- 9. Debug & Visual QA API ---
  window.__village = {
    setMood: (mood) => applyMood(mood, false),
    setMode: (mode) => applyMode(mode, false),
    setSnow: (intensity) => applySnow(intensity, false),
    setPlaqueText: (text) => applyPlaqueText(text, true),
    setZenMode: (zen) => applyZenMode(zen, false),
    renderPostcardDataUrl: (plaqueOverride?: string) => {
      postFX.render();
      const postcard = renderHolidayPostcardCanvas(canvas, {
        plaque: plaqueOverride !== undefined ? sanitizePlaqueText(plaqueOverride) : currentPlaque,
        mood: currentMood,
        decorCount: environment.getDecorationCount()
      });
      return postcard.toDataURL('image/png');
    },
    focusLandmark: (id) => focusLandmarkById(id),
    resetOverview: () => resetOverview(),
    placeDecoration: (kind, x, z) => {
      const placed = environment.placeDecoration(kind, new THREE.Vector3(x, 0, z));
      if (placed) {
        ui.setDecorCount(environment.getDecorationCount());
        return true;
      }
      return false;
    },
    triggerLandmarkAction: (id) => triggerLandmarkAction(id),
    startGame: () => startDeliveryRun(),
    steerGame: (x, z = 0) => {
      if (x === null) {
        deliveryGame.setPointerTarget(null);
      } else {
        deliveryGame.setPointerTarget(new THREE.Vector3(x, 0, z));
      }
    },
    stepSimulation: (seconds: number) => {
      let remaining = Math.max(0, seconds);
      while (remaining > 1e-4) {
        const step = Math.min(remaining, 0.05);
        stepFrame(step);
        remaining -= step;
      }
      postFX.render();
    },
    setPaused: (paused: boolean) => {
      loopPaused = paused;
      if (!paused) {
        clock.getDelta();
      }
    },
    getStats: () => {
      const sleigh = deliveryGame.getSleighTransform();
      return {
        mode: currentMode,
        mood: currentMood,
        snow: currentSnow,
        plaque: currentPlaque,
        zenMode,
        decorCount: environment.getDecorationCount(),
        selectedLandmarkId: selectedLandmark ? selectedLandmark.id : null,
        landmarkIds: landmarks.landmarks.map((l) => l.id),
        game: deliveryGame.getSnapshot(),
        sleigh: {
          x: Number(sleigh.position.x.toFixed(2)),
          y: Number(sleigh.position.y.toFixed(2)),
          z: Number(sleigh.position.z.toFixed(2)),
          heading: Number(sleigh.heading.toFixed(3)),
          speed: Number(sleigh.speed.toFixed(2))
        },
        camera: {
          x: Number(camera.position.x.toFixed(2)),
          y: Number(camera.position.y.toFixed(2)),
          z: Number(camera.position.z.toFixed(2))
        },
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles
      };
    }
  };

  // --- 10. Main Animation Loop ---
  const clock = new THREE.Clock();
  let elapsed = 0;
  let loopPaused = false;

  const stepFrame = (dt: number): void => {
    elapsed += dt;

    // Smoothly sync landmark point-light warmth with the sky & window glass mood
    const targetGlow = MOOD_WINDOW_GLOW[currentMood];
    const glowLerp = 1 - Math.exp(-3.0 * dt);
    currentLandmarkGlow = THREE.MathUtils.lerp(currentLandmarkGlow, targetGlow, glowLerp);
    landmarks.setMoodWindowGlow(currentLandmarkGlow);

    environment.update(dt, elapsed);
    landmarks.update(dt, elapsed, currentMood);
    deliveryGame.update(dt, elapsed, camera);

    if (currentMode === 'game') {
      const sleigh = deliveryGame.getSleighTransform();
      cameraDirector.followTarget(sleigh.position, sleigh.heading, dt);
    }
    cameraDirector.update(dt);
  };

  const animate = (): void => {
    requestAnimationFrame(animate);
    if (loopPaused) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    stepFrame(dt);
    postFX.render();
  };

  animate();
}

bootstrapVillage();
