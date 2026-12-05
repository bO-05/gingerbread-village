import type * as THREE from 'three';

export type AppMode = 'explore' | 'decorate' | 'game';

export type VillageMood = 'dusk' | 'night' | 'morning';

export type SnowIntensity = 'calm' | 'flurry' | 'blizzard';

export type DecorKind =
  | 'gumdrop'
  | 'candy-cane'
  | 'frosted-pine'
  | 'snowman'
  | 'lantern';

export type LandmarkId =
  | 'bakery'
  | 'windmill'
  | 'chapel'
  | 'apothecary'
  | 'toyshop'
  | 'pond';

export interface SerializedDecorItem {
  kind: DecorKind;
  x: number;
  z: number;
}

export interface ShareableVillageState {
  mood: VillageMood;
  snow: SnowIntensity;
  plaque: string;
  decorations: SerializedDecorItem[];
  challenge?: {
    score: number;
    from: string;
  };
}

export interface ObstacleCircle {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface ChimneyAnchor {
  landmarkId: LandmarkId;
  position: THREE.Vector3;
  active: boolean;
}

export interface DeliveryTarget {
  landmarkId: LandmarkId;
  name: string;
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
}

export interface LandmarkInfo {
  id: LandmarkId;
  name: string;
  subtitle: string;
  actionLabel: string;
  position: THREE.Vector3;
  cameraPosition: THREE.Vector3;
  cameraTarget: THREE.Vector3;
  object: THREE.Object3D;
  interactiveMeshes: THREE.Object3D[];
  chimney?: THREE.Vector3;
}

export interface LandmarksBundle {
  group: THREE.Group;
  landmarks: LandmarkInfo[];
  obstacles: ObstacleCircle[];
  deliveryTargets: DeliveryTarget[];
  chimneys: ChimneyAnchor[];
  update: (dt: number, elapsed: number, mood: VillageMood) => void;
  triggerLandmarkReaction: (id: LandmarkId) => void;
  setMoodWindowGlow: (intensity: number) => void;
}

export interface DecorItem {
  id: string;
  kind: DecorKind;
  position: THREE.Vector3;
  object: THREE.Object3D;
}

export interface EnvironmentBundle {
  group: THREE.Group;
  snowSurface: THREE.Object3D;
  obstacles: ObstacleCircle[];
  setMood: (mood: VillageMood) => void;
  setSnowIntensity: (intensity: SnowIntensity) => void;
  registerChimneys: (chimneys: ChimneyAnchor[]) => void;
  placeDecoration: (kind: DecorKind, worldPoint: THREE.Vector3) => DecorItem | null;
  undoDecoration: () => boolean;
  clearDecorations: () => void;
  getDecorationCount: () => number;
  exportDecorations?: () => SerializedDecorItem[];
  setPlaqueText?: (text: string) => void;
  spawnSparkleBurst: (worldPoint: THREE.Vector3, colorHex?: number, count?: number) => void;
  update: (dt: number, elapsed: number) => void;
}

export type GameStatus = 'idle' | 'playing' | 'finished';

export interface GameSnapshot {
  status: GameStatus;
  score: number;
  highScore: number;
  timeLeft: number;
  maxTime: number;
  deliveries: number;
  combo: number;
  maxCombo: number;
  activeTargetName: string;
  activeTargetId: LandmarkId | null;
  boostRemaining: number;
  isNewHighScore: boolean;
  challengeScore?: number | null;
  challengerName?: string | null;
  challengeBeaten?: boolean;
  targetScreenPos: {
    x: number;
    y: number;
    inFront: boolean;
    onScreen: boolean;
  } | null;
}

export interface DeliveryGameConfig {
  targets: DeliveryTarget[];
  obstacles: ObstacleCircle[];
  platterPlayRadius: number;
  onDelivery: (target: DeliveryTarget, combo: number, points: number) => void;
  onBoostPickup: () => void;
  onBump: () => void;
  onStateChange: (snapshot: GameSnapshot) => void;
}

export interface DeliveryGameController {
  start: () => void;
  stop: () => void;
  update: (dt: number, elapsed: number, camera: THREE.PerspectiveCamera) => void;
  getSleighTransform: () => {
    position: THREE.Vector3;
    heading: number;
    speed: number;
  };
  getSnapshot: () => GameSnapshot;
  setPointerTarget: (worldPoint: THREE.Vector3 | null) => void;
  setChallengeTarget?: (score: number | null, challenger?: string | null) => void;
  dispose: () => void;
}

export interface SoundAPI {
  isMuted: () => boolean;
  setMuted: (muted: boolean) => void;
  unlock: () => void;
  playDeliveryChime: (combo: number) => void;
  playDecorPop: () => void;
  playChapelBell: () => void;
  playLandmarkChime: (id: LandmarkId) => void;
  playBoostShimmer: () => void;
  playBumpThud: () => void;
  playUiClick: () => void;
  playGameStart: () => void;
  playGameFinish: () => void;
  dispose: () => void;
}

export interface CameraDirector {
  setMode: (mode: AppMode) => void;
  focusLandmark: (landmark: LandmarkInfo) => void;
  resetOverview: () => void;
  followTarget: (pos: THREE.Vector3, heading: number, dt: number) => void;
  setZenDrift?: (enabled: boolean) => void;
  update: (dt: number) => void;
  setControlsEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

export interface UICallbacks {
  onModeChange: (mode: AppMode) => void;
  onMoodChange: (mood: VillageMood) => void;
  onSnowChange: (intensity: SnowIntensity) => void;
  onMuteToggle: () => void;
  onSelectDecorKind: (kind: DecorKind) => void;
  onUndoDecor: () => void;
  onClearDecor: () => void;
  onLandmarkAction: (id: LandmarkId) => void;
  onCloseLandmark: () => void;
  onStartGame: () => void;
  onExitGame: () => void;
  onResetCamera: () => void;
  onPlaqueChange?: (text: string) => void;
  onCopyShareLink?: () => void;
  onDownloadPostcard?: () => void;
  onCopyChallengeLink?: (score: number, fromName: string) => void;
  onZenChange?: (zen: boolean) => void;
}

export interface VillageUIController {
  setMode: (mode: AppMode) => void;
  setMood: (mood: VillageMood) => void;
  setSnow: (intensity: SnowIntensity) => void;
  setMuted: (muted: boolean) => void;
  setDecorCount: (count: number) => void;
  showLandmark: (landmark: LandmarkInfo | null) => void;
  setHoverLabel: (label: string | null, x?: number, y?: number) => void;
  updateGame: (snapshot: GameSnapshot) => void;
  showToast: (text: string) => void;
  setPlaqueText?: (text: string) => void;
  setZenMode?: (zen: boolean) => void;
  setChallengeBanner?: (score: number | null, challenger?: string | null) => void;
}
