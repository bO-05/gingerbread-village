import * as THREE from 'three';
import type {
  DecorItem,
  DecorKind,
  ObstacleCircle,
  SerializedDecorItem
} from '../../types/village';
import type { VillageMaterials } from '../materials';
import {
  createCandyCane,
  createContactShadowDecal,
  createFrostedPineTree,
  createGumdrop
} from '../geometryHelpers';
import { buildMarshmallowSnowman } from './candyProps';
import { getTerrainHeight, isInsidePondEllipse, isOnPlazaCobble } from './platterTerrain';

export interface DecoratorResult {
  group: THREE.Group;
  placeDecoration: (kind: DecorKind, worldPoint: THREE.Vector3) => DecorItem | null;
  undoDecoration: () => boolean;
  clearDecorations: () => void;
  getDecorationCount: () => number;
  exportDecorations: () => SerializedDecorItem[];
  update: (dt: number, elapsed: number, lampFactor: number) => void;
}

interface ActiveDecorEntry {
  item: DecorItem;
  age: number;
  animDuration: number;
  settled: boolean;
  haloSprite?: THREE.Sprite;
  phase: number;
}

// Shared landmark collision footprints from Spatial Masterplan so decorations never clip into buildings
const LANDMARK_OBSTACLES: ObstacleCircle[] = [
  { id: 'bakery', x: 0, z: -8.8, radius: 3.2 },
  { id: 'windmill', x: -9.2, z: -3.8, radius: 2.5 },
  { id: 'chapel', x: 9.2, z: -3.8, radius: 2.6 },
  { id: 'apothecary', x: -8.8, z: 5.2, radius: 2.4 },
  { id: 'toyshop', x: 8.8, z: 5.2, radius: 2.4 },
  { id: 'pond-left', x: -2.2, z: 8.6, radius: 1.9 },
  { id: 'pond-center', x: 0, z: 8.6, radius: 2.1 },
  { id: 'pond-right', x: 2.2, z: 8.6, radius: 1.9 }
];

const SPARKLE_COLORS: Record<DecorKind, number> = {
  gumdrop: 0xff7096,
  'candy-cane': 0xff5a6a,
  'frosted-pine': 0x8ef0b8,
  snowman: 0xd8f0ff,
  lantern: 0xffd878
};

/**
 * Elastic pop-in easing curve that overshoots smoothly to ~1.18 before settling crisply at 1.0.
 */
function elasticPopScale(t: number): number {
  if (t <= 0) return 0.001;
  if (t >= 1) return 1.0;
  if (t < 0.48) {
    // Fast juicy rise from 0 -> 1.18
    const u = t / 0.48;
    const easeOut = 1 - Math.pow(1 - u, 3);
    return easeOut * 1.18;
  }
  if (t < 0.76) {
    // Gentle rebound 1.18 -> 0.95
    const u = (t - 0.48) / 0.28;
    const s = u * u * (3 - 2 * u);
    return THREE.MathUtils.lerp(1.18, 0.95, s);
  }
  // Final crisp settle 0.95 -> 1.0
  const u = (t - 0.76) / 0.24;
  const s = u * u * (3 - 2 * u);
  return THREE.MathUtils.lerp(0.95, 1.0, s);
}

/**
 * Builds a fluted royal-icing rosette base cushion for placed gumdrops.
 */
function buildIcingDollop(mats: VillageMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.royalIcing
  );
  base.scale.set(1.0, 0.36, 1.0);
  base.receiveShadow = true;
  base.castShadow = true;
  g.add(base);

  // 8 piped scalloped icing puffs encircling the base
  const puffGeo = new THREE.SphereGeometry(0.088, 9, 7);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const puff = new THREE.Mesh(puffGeo, mats.royalIcing);
    puff.scale.set(1.05, 0.72, 1.05);
    puff.position.set(Math.cos(a) * 0.24, 0.045, Math.sin(a) * 0.24);
    puff.castShadow = true;
    g.add(puff);
  }
  return g;
}

/**
 * Builds a charming miniature candy-cane lantern post for the Decorator palette.
 */
function buildMiniLanternPost(
  mats: VillageMaterials,
  glowTexture: THREE.CanvasTexture
): { group: THREE.Group; haloSprite: THREE.Sprite } {
  const group = new THREE.Group();
  group.name = 'decorMiniLantern';

  const snowMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mats.powderedSnow
  );
  snowMound.scale.set(1, 0.45, 1);
  snowMound.receiveShadow = true;
  group.add(snowMound);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.12, 10), mats.chocolateDark);
  collar.position.y = 0.06;
  collar.castShadow = true;
  group.add(collar);

  const caneH = 1.42;
  const caneR = 0.042;
  const cane = createCandyCane(caneH, caneR, mats.peppermintStripe);
  group.add(cane);

  const hookR = Math.max(caneR * 2.1, caneH * 0.18);
  const straightTop = caneH - hookR - caneR;
  const tipAngle = Math.PI - 1.12 * Math.PI;
  const tipX = hookR + Math.cos(tipAngle) * hookR;
  const tipY = straightTop + Math.sin(tipAngle) * hookR;

  const lamp = new THREE.Group();
  lamp.position.set(tipX, tipY - 0.18, 0);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.1, 6), mats.caramelGlaze);
  cap.position.y = 0.1;
  cap.castShadow = true;
  lamp.add(cap);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.18, 6), mats.lanternGlow);
  glass.position.y = -0.015;
  lamp.add(glass);

  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.055, 0.045, 6), mats.caramelGlaze);
  saucer.position.y = -0.12;
  lamp.add(saucer);

  group.add(lamp);

  const haloMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: new THREE.Color('#ffd98c'),
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.position.set(tipX, tipY - 0.2, 0);
  haloSprite.scale.setScalar(0.95);
  group.add(haloSprite);

  return { group, haloSprite };
}

/**
 * Disposes only locally created geometries & sprite materials belonging to a removed DecorItem
 * (never disposing shared VillageMaterials or shared glow textures!).
 */
function disposeDecorObject(root: THREE.Object3D, sharedMats: Set<THREE.Material>): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const m = obj.material;
      if (Array.isArray(m)) {
        for (const mat of m) {
          if (!sharedMats.has(mat)) mat.dispose();
        }
      } else if (!sharedMats.has(m)) {
        m.dispose();
      }
    } else if (obj instanceof THREE.Sprite) {
      obj.material.dispose();
    }
  });
}

/**
 * Creates the interactive Candy Decorator subsystem supporting placement validation,
 * 5 handcrafted edible treats, elastic pop-in bounce, sparkle bursts, undo, and clear.
 */
export function createCandyDecorator(
  mats: VillageMaterials,
  envObstacles: ObstacleCircle[],
  glowTexture: THREE.CanvasTexture,
  spawnSparkleBurst: (worldPoint: THREE.Vector3, colorHex?: number, count?: number) => void
): DecoratorResult {
  const group = new THREE.Group();
  group.name = 'candyDecorator';

  const allObstacles: ObstacleCircle[] = [...LANDMARK_OBSTACLES, ...envObstacles];
  const entries: ActiveDecorEntry[] = [];

  const gumdropPalette = [
    mats.gumdropRuby,
    mats.gumdropEmerald,
    mats.gumdropAmber,
    mats.gumdropPlum,
    mats.gumdropSky
  ];
  const gumdropSparkleHex = [0xff5478, 0x45d68a, 0xffbe48, 0xc775e8, 0x62c4ff];

  // Track shared material instances so undo/clear never disposes shared VillageMaterials
  const sharedMaterialSet = new Set<THREE.Material>([
    mats.gingerbreadWall,
    mats.gingerbreadDark,
    mats.gingerbreadRoof,
    mats.waferCobble,
    mats.royalIcing,
    mats.powderedSnow,
    mats.sugarGlassWindow,
    mats.stainedRoseGlass,
    mats.peppermintStripe,
    mats.peppermintSwirl,
    mats.gumdropRuby,
    mats.gumdropEmerald,
    mats.gumdropAmber,
    mats.gumdropPlum,
    mats.gumdropSky,
    mats.chocolateDark,
    mats.caramelGlaze,
    mats.pretzelWood,
    mats.frostedPine,
    mats.sugarPondIce,
    mats.walnutPlatter,
    mats.brassPlaque,
    mats.lanternGlow,
    mats.sleighRed
  ]);

  let nextId = 1;
  let gumdropCycle = 0;
  let snowmanCycle = 0;

  const isPlacementValid = (x: number, z: number): boolean => {
    const r = Math.hypot(x, z);
    // Must stay within snow platter bounds
    if (r > 17.2) return false;
    // Must stay outside the Sugar-Glass Pond ellipse
    if (isInsidePondEllipse(x, z, 0.35)) return false;
    // Keep clear of the moving Gingerbread Express track at r = 14.3
    if (Math.abs(r - 14.3) < 0.62) return false;

    // Must not overlap any building or static environment obstacle footprint
    const decorFootprintPad = 0.34;
    for (let i = 0; i < allObstacles.length; i++) {
      const ob = allObstacles[i];
      const dx = x - ob.x;
      const dz = z - ob.z;
      const minDist = ob.radius + decorFootprintPad;
      if (dx * dx + dz * dz < minDist * minDist) {
        return false;
      }
    }

    // Prevent stacking directly on top of another placed decoration
    const minDecorSpacing = 0.55;
    for (let i = 0; i < entries.length; i++) {
      const pos = entries[i].item.position;
      const dx = x - pos.x;
      const dz = z - pos.z;
      if (dx * dx + dz * dz < minDecorSpacing * minDecorSpacing) {
        return false;
      }
    }

    return true;
  };

  const placeDecoration = (kind: DecorKind, worldPoint: THREE.Vector3): DecorItem | null => {
    const x = worldPoint.x;
    const z = worldPoint.z;

    if (!isPlacementValid(x, z)) {
      return null;
    }

    const groundY = getTerrainHeight(x, z) + (isOnPlazaCobble(x, z) ? 0.018 : 0);
    const placedPos = new THREE.Vector3(x, groundY, z);

    const wrapper = new THREE.Group();
    wrapper.name = `decor_${kind}_${nextId}`;
    wrapper.position.copy(placedPos);
    // Natural varied rotation facing roughly inward or organic angle
    wrapper.rotation.y = Math.atan2(-x, -z) + (Math.random() - 0.5) * 0.7;

    let haloSprite: THREE.Sprite | undefined;
    let sparkleHex = SPARKLE_COLORS[kind];

    switch (kind) {
      case 'gumdrop': {
        const idx = gumdropCycle % gumdropPalette.length;
        gumdropCycle++;
        sparkleHex = gumdropSparkleHex[idx];

        wrapper.add(createContactShadowDecal(0.42, 0.42, 0.28));

        const dollop = buildIcingDollop(mats);
        wrapper.add(dollop);

        const drop = createGumdrop(0.27, 0.36, gumdropPalette[idx]);
        drop.position.y = 0.07;
        wrapper.add(drop);
        break;
      }

      case 'candy-cane': {
        wrapper.add(createContactShadowDecal(0.36, 0.36, 0.26));

        const mound = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
          mats.powderedSnow
        );
        mound.scale.set(1.05, 0.45, 1.05);
        mound.receiveShadow = true;
        wrapper.add(mound);

        const cane = createCandyCane(1.18, 0.056, mats.peppermintStripe);
        cane.rotation.z = (Math.random() - 0.5) * 0.14;
        wrapper.add(cane);

        // Cute cranberry candy ribbon bow tied around the candy cane shaft
        const bowRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 6, 12), mats.sleighRed);
        bowRing.rotation.x = Math.PI * 0.5;
        bowRing.position.y = 0.54;
        wrapper.add(bowRing);

        const loopGeo = new THREE.TorusGeometry(0.062, 0.016, 6, 12);
        for (const dir of [-1, 1]) {
          const loop = new THREE.Mesh(loopGeo, mats.sleighRed);
          loop.position.set(dir * 0.065, 0.56, 0.05);
          loop.rotation.y = dir * 0.3;
          wrapper.add(loop);
        }
        break;
      }

      case 'frosted-pine': {
        wrapper.add(createContactShadowDecal(0.64, 0.64, 0.32));

        const pine = createFrostedPineTree(1.48, 0.54, mats, true, nextId * 97 + 13);
        wrapper.add(pine);
        break;
      }

      case 'snowman': {
        wrapper.add(createContactShadowDecal(0.5, 0.5, 0.3));

        const wearTopHat = snowmanCycle % 2 === 0;
        snowmanCycle++;
        const miniSnowman = buildMarshmallowSnowman(mats, 0.68, wearTopHat);
        wrapper.add(miniSnowman);
        break;
      }

      case 'lantern': {
        wrapper.add(createContactShadowDecal(0.38, 0.38, 0.26));

        const built = buildMiniLanternPost(mats, glowTexture);
        wrapper.add(built.group);
        haloSprite = built.haloSprite;
        break;
      }
    }

    // Start tiny for juicy elastic pop-in animation
    wrapper.scale.setScalar(0.001);
    group.add(wrapper);

    const item: DecorItem = {
      id: `decor-${nextId++}`,
      kind,
      position: placedPos,
      object: wrapper
    };

    entries.push({
      item,
      age: 0,
      animDuration: 0.48,
      settled: false,
      haloSprite,
      phase: nextId * 1.37
    });

    spawnSparkleBurst(placedPos, sparkleHex, 26);
    return item;
  };

  const undoDecoration = (): boolean => {
    const entry = entries.pop();
    if (!entry) return false;
    group.remove(entry.item.object);
    disposeDecorObject(entry.item.object, sharedMaterialSet);
    return true;
  };

  const clearDecorations = (): void => {
    while (entries.length > 0) {
      const entry = entries.pop();
      if (!entry) break;
      group.remove(entry.item.object);
      disposeDecorObject(entry.item.object, sharedMaterialSet);
    }
  };

  const getDecorationCount = (): number => entries.length;

  const exportDecorations = (): SerializedDecorItem[] =>
    entries.map((entry) => ({
      kind: entry.item.kind,
      x: Number(entry.item.position.x.toFixed(2)),
      z: Number(entry.item.position.z.toFixed(2))
    }));

  const update = (dt: number, elapsed: number, lampFactor: number): void => {
    const safeDt = Math.min(dt, 0.05);
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];

      if (!e.settled) {
        e.age += safeDt;
        const t = Math.min(1, e.age / e.animDuration);
        const s = elasticPopScale(t);
        e.item.object.scale.setScalar(s);
        if (t >= 1) {
          e.settled = true;
          e.item.object.scale.setScalar(1.0);
        }
      }

      if (e.haloSprite) {
        const shimmer = 0.94 + Math.sin(elapsed * 3.1 + e.phase) * 0.06;
        const mat = e.haloSprite.material as THREE.SpriteMaterial;
        mat.opacity = 0.78 * lampFactor * shimmer;
        e.haloSprite.scale.setScalar(0.95 * (0.85 + lampFactor * 0.25) * shimmer);
        e.haloSprite.visible = mat.opacity > 0.02;
      }
    }
  };

  return {
    group,
    placeDecoration,
    undoDecoration,
    clearDecorations,
    getDecorationCount,
    exportDecorations,
    update
  };
}
