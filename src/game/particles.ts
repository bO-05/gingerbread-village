import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  age: number;
  maxAge: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
  gravity: number;
  drag: number;
  spin: number;
  rotY: number;
  rotX: number;
  color: THREE.Color;
}

export interface DeliveryParticles {
  emitSnowSpray: (
    pos: THREE.Vector3,
    sleighVel: THREE.Vector3,
    intensity: number,
    boosted: boolean
  ) => void;
  emitDeliveryBurst: (pos: THREE.Vector3, combo: number) => void;
  emitBoostBurst: (pos: THREE.Vector3) => void;
  emitBumpPuff: (pos: THREE.Vector3) => void;
  update: (dt: number) => void;
  clear: () => void;
  dispose: () => void;
}

function createPool(count: number): ParticleSlot[] {
  const pool: ParticleSlot[] = [];
  for (let i = 0; i < count; i++) {
    pool.push({
      active: false,
      age: 0,
      maxAge: 1,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      baseScale: 0.06,
      gravity: 0,
      drag: 1.5,
      spin: 0,
      rotY: 0,
      rotX: 0,
      color: new THREE.Color(0xffffff)
    });
  }
  return pool;
}

/**
 * Pooled GPU-instanced particle system for runner snow spray, Candy-Rush golden-red trails,
 * celebratory delivery cocoa-star bursts, and pillowy collision puffs.
 */
export function createDeliveryParticles(scene: THREE.Scene): DeliveryParticles {
  const SNOW_MAX = 200;
  const SPARKLE_MAX = 240;

  const snowPool = createPool(SNOW_MAX);
  const sparklePool = createPool(SPARKLE_MAX);
  let snowCursor = 0;
  let sparkleCursor = 0;

  const snowGeo = new THREE.IcosahedronGeometry(1, 1);
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.0,
    emissive: new THREE.Color(0xfff5e8),
    emissiveIntensity: 0.16
  });
  const snowMesh = new THREE.InstancedMesh(snowGeo, snowMat, SNOW_MAX);
  snowMesh.name = 'sleighSnowTrailParticles';
  snowMesh.frustumCulled = false;
  snowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const sparkleGeo = new THREE.OctahedronGeometry(1, 0);
  const sparkleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false
  });
  const sparkleMesh = new THREE.InstancedMesh(sparkleGeo, sparkleMat, SPARKLE_MAX);
  sparkleMesh.name = 'deliverySparkleParticles';
  sparkleMesh.frustumCulled = false;
  sparkleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const group = new THREE.Group();
  group.name = 'deliveryParticlesGroup';
  group.add(snowMesh);
  group.add(sparkleMesh);
  scene.add(group);

  const dummy = new THREE.Object3D();
  const hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

  const initHidden = (mesh: THREE.InstancedMesh, count: number): void => {
    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, hiddenMatrix);
      mesh.setColorAt(i, white);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  initHidden(snowMesh, SNOW_MAX);
  initHidden(sparkleMesh, SPARKLE_MAX);

  const nextSnowSlot = (): ParticleSlot => {
    const slot = snowPool[snowCursor];
    snowCursor = (snowCursor + 1) % SNOW_MAX;
    return slot;
  };

  const nextSparkleSlot = (): ParticleSlot => {
    const slot = sparklePool[sparkleCursor];
    sparkleCursor = (sparkleCursor + 1) % SPARKLE_MAX;
    return slot;
  };

  const snowColors = [0xfefaf2, 0xf2f6fb, 0xfff5e4];
  const boostSparkleColors = [0xffcf5c, 0xff5a5f, 0xfff6e5, 0xff9f38];
  const deliveryColors = [0xffd260, 0xffae38, 0xfff7dc, 0xff7052, 0xffe49a];

  const emitSnowSpray = (
    pos: THREE.Vector3,
    sleighVel: THREE.Vector3,
    intensity: number,
    boosted: boolean
  ): void => {
    const count = boosted ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const p = nextSnowSlot();
      p.active = true;
      p.age = 0;
      p.maxAge = 0.42 + Math.random() * 0.28;
      p.x = pos.x + (Math.random() - 0.5) * 0.14;
      p.y = Math.max(0.04, pos.y + Math.random() * 0.06);
      p.z = pos.z + (Math.random() - 0.5) * 0.14;
      p.vx = -sleighVel.x * 0.14 + (Math.random() - 0.5) * (0.75 + intensity * 0.4);
      p.vy = 0.55 + Math.random() * 0.85 * Math.min(1.3, intensity);
      p.vz = -sleighVel.z * 0.14 + (Math.random() - 0.5) * (0.75 + intensity * 0.4);
      p.baseScale = 0.048 + Math.random() * 0.046 * Math.min(1.2, intensity);
      p.gravity = 2.6;
      p.drag = 2.4;
      p.spin = (Math.random() - 0.5) * 4;
      p.rotY = Math.random() * Math.PI * 2;
      p.rotX = Math.random() * Math.PI * 2;
      p.color.setHex(snowColors[Math.floor(Math.random() * snowColors.length)]);
    }

    if (boosted) {
      const s = nextSparkleSlot();
      s.active = true;
      s.age = 0;
      s.maxAge = 0.45 + Math.random() * 0.3;
      s.x = pos.x + (Math.random() - 0.5) * 0.2;
      s.y = Math.max(0.08, pos.y + 0.08 + Math.random() * 0.14);
      s.z = pos.z + (Math.random() - 0.5) * 0.2;
      s.vx = -sleighVel.x * 0.18 + (Math.random() - 0.5) * 1.4;
      s.vy = 0.9 + Math.random() * 1.2;
      s.vz = -sleighVel.z * 0.18 + (Math.random() - 0.5) * 1.4;
      s.baseScale = 0.055 + Math.random() * 0.045;
      s.gravity = 1.9;
      s.drag = 1.8;
      s.spin = (Math.random() - 0.5) * 9;
      s.rotY = Math.random() * Math.PI * 2;
      s.rotX = Math.random() * Math.PI;
      s.color.setHex(boostSparkleColors[Math.floor(Math.random() * boostSparkleColors.length)]);
    }
  };

  const emitDeliveryBurst = (pos: THREE.Vector3, combo: number): void => {
    const sparkleCount = Math.min(64, 28 + combo * 7);
    for (let i = 0; i < sparkleCount; i++) {
      const s = nextSparkleSlot();
      const ang = (i / sparkleCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const horiz = 1.4 + Math.random() * (2.6 + combo * 0.25);
      s.active = true;
      s.age = 0;
      s.maxAge = 0.78 + Math.random() * 0.52;
      s.x = pos.x + Math.cos(ang) * (0.25 + Math.random() * 0.35);
      s.y = pos.y + 0.35 + Math.random() * 0.6;
      s.z = pos.z + Math.sin(ang) * (0.25 + Math.random() * 0.35);
      s.vx = Math.cos(ang) * horiz;
      s.vy = 2.8 + Math.random() * 3.1;
      s.vz = Math.sin(ang) * horiz;
      s.baseScale = 0.075 + Math.random() * 0.075;
      s.gravity = 5.4;
      s.drag = 1.45;
      s.spin = (Math.random() - 0.5) * 10;
      s.rotY = Math.random() * Math.PI * 2;
      s.rotX = Math.random() * Math.PI;
      s.color.setHex(deliveryColors[i % deliveryColors.length]);
    }

    // Warm sugar-dust halo puffs around porch
    for (let i = 0; i < 14; i++) {
      const p = nextSnowSlot();
      const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.25;
      p.active = true;
      p.age = 0;
      p.maxAge = 0.65 + Math.random() * 0.35;
      p.x = pos.x + Math.cos(ang) * 0.5;
      p.y = pos.y + 0.16;
      p.z = pos.z + Math.sin(ang) * 0.5;
      p.vx = Math.cos(ang) * (1.4 + Math.random() * 1.1);
      p.vy = 1.2 + Math.random() * 1.1;
      p.vz = Math.sin(ang) * (1.4 + Math.random() * 1.1);
      p.baseScale = 0.08 + Math.random() * 0.06;
      p.gravity = 2.8;
      p.drag = 2.2;
      p.spin = (Math.random() - 0.5) * 4;
      p.rotY = Math.random() * Math.PI * 2;
      p.rotX = 0;
      p.color.setHex(0xfff1d0);
    }
  };

  const emitBoostBurst = (pos: THREE.Vector3): void => {
    const count = 26;
    for (let i = 0; i < count; i++) {
      const s = nextSparkleSlot();
      const ang = (i / count) * Math.PI * 2;
      const spd = 1.8 + Math.random() * 2.1;
      s.active = true;
      s.age = 0;
      s.maxAge = 0.58 + Math.random() * 0.34;
      s.x = pos.x;
      s.y = pos.y + 0.55;
      s.z = pos.z;
      s.vx = Math.cos(ang) * spd;
      s.vy = 1.6 + Math.random() * 2.0;
      s.vz = Math.sin(ang) * spd;
      s.baseScale = 0.07 + Math.random() * 0.055;
      s.gravity = 4.2;
      s.drag = 1.8;
      s.spin = (Math.random() - 0.5) * 11;
      s.rotY = Math.random() * Math.PI * 2;
      s.rotX = Math.random() * Math.PI;
      s.color.setHex(boostSparkleColors[i % boostSparkleColors.length]);
    }
  };

  const emitBumpPuff = (pos: THREE.Vector3): void => {
    const count = 12;
    for (let i = 0; i < count; i++) {
      const p = nextSnowSlot();
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.9 + Math.random() * 1.5;
      p.active = true;
      p.age = 0;
      p.maxAge = 0.45 + Math.random() * 0.25;
      p.x = pos.x + (Math.random() - 0.5) * 0.25;
      p.y = Math.max(0.1, pos.y + 0.2);
      p.z = pos.z + (Math.random() - 0.5) * 0.25;
      p.vx = Math.cos(ang) * spd;
      p.vy = 1.0 + Math.random() * 1.3;
      p.vz = Math.sin(ang) * spd;
      p.baseScale = 0.075 + Math.random() * 0.055;
      p.gravity = 3.6;
      p.drag = 2.6;
      p.spin = (Math.random() - 0.5) * 5;
      p.rotY = Math.random() * Math.PI * 2;
      p.rotX = Math.random() * Math.PI;
      p.color.setHex(snowColors[i % snowColors.length]);
    }
  };

  const stepPool = (
    pool: ParticleSlot[],
    mesh: THREE.InstancedMesh,
    dt: number,
    isStar: boolean
  ): void => {
    let dirty = false;

    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        mesh.setMatrixAt(i, hiddenMatrix);
        continue;
      }

      const dragFactor = Math.exp(-p.drag * dt);
      p.vx *= dragFactor;
      p.vz *= dragFactor;
      p.vy -= p.gravity * dt;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.03) {
        p.y = 0.03;
        p.vy = Math.abs(p.vy) * 0.22;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }

      p.rotY += p.spin * dt;
      p.rotX += p.spin * 0.65 * dt;

      const t = p.age / p.maxAge;
      const env = t < 0.18 ? t / 0.18 : 1 - (t - 0.18) / 0.82;
      const sc = Math.max(0.001, p.baseScale * env);

      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rotX, p.rotY, 0);
      if (isStar) {
        // Twinkling elongated diamond-star silhouette
        const twinkle = 0.82 + 0.28 * Math.sin(p.age * 24 + i);
        dummy.scale.set(sc * 0.82 * twinkle, sc * 1.45 * twinkle, sc * 0.82 * twinkle);
      } else {
        dummy.scale.setScalar(sc);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, p.color);
    }

    if (dirty) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };

  const update = (dt: number): void => {
    const safeDt = Math.min(dt, 0.05);
    stepPool(snowPool, snowMesh, safeDt, false);
    stepPool(sparklePool, sparkleMesh, safeDt, true);
  };

  const clear = (): void => {
    for (let i = 0; i < SNOW_MAX; i++) {
      snowPool[i].active = false;
      snowMesh.setMatrixAt(i, hiddenMatrix);
    }
    for (let i = 0; i < SPARKLE_MAX; i++) {
      sparklePool[i].active = false;
      sparkleMesh.setMatrixAt(i, hiddenMatrix);
    }
    snowMesh.instanceMatrix.needsUpdate = true;
    sparkleMesh.instanceMatrix.needsUpdate = true;
  };

  const dispose = (): void => {
    scene.remove(group);
    snowGeo.dispose();
    snowMat.dispose();
    sparkleGeo.dispose();
    sparkleMat.dispose();
  };

  return {
    emitSnowSpray,
    emitDeliveryBurst,
    emitBoostBurst,
    emitBumpPuff,
    update,
    clear,
    dispose
  };
}
