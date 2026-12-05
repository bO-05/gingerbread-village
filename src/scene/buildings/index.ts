import * as THREE from 'three';
import type {
  ChimneyAnchor,
  DeliveryTarget,
  LandmarkId,
  LandmarkInfo,
  LandmarksBundle,
  ObstacleCircle,
  VillageMood
} from '../../types/village';
import type { VillageMaterials } from '../materials';
import { buildBakeryClocktower } from './bakeryClocktower';
import { buildCandyWindmill } from './candyWindmill';
import { buildCaramelChapel } from './caramelChapel';
import {
  buildNutcrackerToyshop,
  buildPeppermintApothecary
} from './gumdropCottages';
import { buildSugarPondAndBridge } from './sugarBridge';
import type { BuiltLandmark } from './shared';

/**
 * Builds all 6 handcrafted gingerbread village landmarks and the frozen sugar-glass pond
 * according to the shared Alpenglow Gingerbread Village spatial masterplan.
 */
export function buildVillageLandmarks(mats: VillageMaterials): LandmarksBundle {
  const group = new THREE.Group();
  group.name = 'villageLandmarks';

  const built: BuiltLandmark[] = [
    buildBakeryClocktower(mats),
    buildCandyWindmill(mats),
    buildCaramelChapel(mats),
    buildPeppermintApothecary(mats),
    buildNutcrackerToyshop(mats),
    buildSugarPondAndBridge(mats)
  ];

  const byId = new Map<LandmarkId, BuiltLandmark>();
  const landmarks: LandmarkInfo[] = [];
  const obstacles: ObstacleCircle[] = [];
  const deliveryTargets: DeliveryTarget[] = [];
  const chimneys: ChimneyAnchor[] = [];

  for (const item of built) {
    group.add(item.info.object);
    byId.set(item.info.id, item);
    landmarks.push(item.info);
    obstacles.push(...item.obstacles);
    deliveryTargets.push(item.deliveryTarget);
    if (item.chimney) {
      chimneys.push(item.chimney);
    }
  }

  const update = (dt: number, elapsed: number, mood: VillageMood): void => {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    for (let i = 0; i < built.length; i++) {
      built[i].update(safeDt, elapsed, mood);
    }
  };

  const triggerLandmarkReaction = (id: LandmarkId): void => {
    const target = byId.get(id);
    if (target) {
      target.triggerReaction();
    }
  };

  const setMoodWindowGlow = (intensity: number): void => {
    const safeIntensity = Math.max(0, intensity);
    for (let i = 0; i < built.length; i++) {
      built[i].setMoodGlow(safeIntensity);
    }
  };

  return {
    group,
    landmarks,
    obstacles,
    deliveryTargets,
    chimneys,
    update,
    triggerLandmarkReaction,
    setMoodWindowGlow
  };
}
