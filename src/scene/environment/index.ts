import * as THREE from 'three';
import type { EnvironmentBundle } from '../../types/village';
import type { VillageMaterials } from '../materials';
import { buildAtmosphere } from './atmosphere';
import { buildCandyProps } from './candyProps';
import { createCandyDecorator } from './decorator';
import { buildPlatterTerrain } from './platterTerrain';
import { buildVillageTrain } from './villageTrain';

/**
 * Builds the complete Alpenglow Gingerbread Village environment:
 * turned walnut platter with engraved brass nameplate, sculpted powdered-sugar terrain,
 * wafer-cobblestone plaza & walkways, centerpiece frosted pine, outer forest, streetlamps,
 * market stall, marshmallow snowman duo, animated Gingerbread Express trolley,
 * 3-mood sky & lighting atmosphere, snowfall, chimney smoke, sparkle bursts, and Candy Decorator.
 */
export function buildVillageEnvironment(
  scene: THREE.Scene,
  mats: VillageMaterials
): EnvironmentBundle {
  const group = new THREE.Group();
  group.name = 'villageEnvironment';

  const platter = buildPlatterTerrain(mats);
  group.add(platter.group);

  const props = buildCandyProps(mats);
  group.add(props.group);

  const train = buildVillageTrain(mats, props.glowTexture);
  group.add(train.group);

  const atmosphere = buildAtmosphere(scene, mats);
  group.add(atmosphere.group);

  const decorator = createCandyDecorator(
    mats,
    props.obstacles,
    props.glowTexture,
    atmosphere.spawnSparkleBurst
  );
  group.add(decorator.group);

  scene.add(group);

  const update = (dt: number, elapsed: number): void => {
    atmosphere.update(dt, elapsed);
    const lampFactor = atmosphere.getLampFactor();
    props.update(elapsed, lampFactor);
    train.update(dt, elapsed, lampFactor);
    decorator.update(dt, elapsed, lampFactor);
  };

  return {
    group,
    snowSurface: platter.snowSurface,
    obstacles: props.obstacles,
    setMood: atmosphere.setMood,
    setSnowIntensity: atmosphere.setSnowIntensity,
    registerChimneys: atmosphere.registerChimneys,
    placeDecoration: decorator.placeDecoration,
    undoDecoration: decorator.undoDecoration,
    clearDecorations: decorator.clearDecorations,
    getDecorationCount: decorator.getDecorationCount,
    exportDecorations: decorator.exportDecorations,
    setPlaqueText: platter.setPlaqueText,
    spawnSparkleBurst: atmosphere.spawnSparkleBurst,
    update
  };
}
