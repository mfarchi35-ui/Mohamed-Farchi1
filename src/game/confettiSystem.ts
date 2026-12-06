import * as THREE from 'three';

export type ConfettiPreset = 'upload' | 'million';

export interface ConfettiSimState {
  maxCount: number;
  activeCount: number;
  active: Uint8Array;
  posX: Float32Array;
  posY: Float32Array;
  posZ: Float32Array;
  velX: Float32Array;
  velY: Float32Array;
  velZ: Float32Array;
  rotX: Float32Array;
  rotY: Float32Array;
  rotZ: Float32Array;
  spinX: Float32Array;
  spinY: Float32Array;
  spinZ: Float32Array;
  swayPhase: Float32Array;
  life: Float32Array;
  maxLife: Float32Array;
  baseScale: Float32Array;
  colorIndex: Uint8Array;
}

export const UPLOAD_CONFETTI_COLORS = [
  '#ef4444', // YouTube crimson
  '#f59e0b', // Amber gold
  '#38bdf8', // Cyan
  '#10b981', // Emerald
  '#a855f7', // Violet
  '#f472b6', // Pink
] as const;

export const MILLION_CONFETTI_COLORS = [
  '#facc15', // Pure gold
  '#fbbf24', // Warm gold
  '#fef08a', // Bright gold highlight
  '#ef4444', // Red play button
  '#ffffff', // Silver/diamond shimmer
  '#38bdf8', // Electric cyan
] as const;

export function createConfettiSimState(maxCount = 180): ConfettiSimState {
  return {
    maxCount,
    activeCount: 0,
    active: new Uint8Array(maxCount),
    posX: new Float32Array(maxCount),
    posY: new Float32Array(maxCount),
    posZ: new Float32Array(maxCount),
    velX: new Float32Array(maxCount),
    velY: new Float32Array(maxCount),
    velZ: new Float32Array(maxCount),
    rotX: new Float32Array(maxCount),
    rotY: new Float32Array(maxCount),
    rotZ: new Float32Array(maxCount),
    spinX: new Float32Array(maxCount),
    spinY: new Float32Array(maxCount),
    spinZ: new Float32Array(maxCount),
    swayPhase: new Float32Array(maxCount),
    life: new Float32Array(maxCount),
    maxLife: new Float32Array(maxCount),
    baseScale: new Float32Array(maxCount),
    colorIndex: new Uint8Array(maxCount),
  };
}

export function spawnConfettiBurst(
  sim: ConfettiSimState,
  preset: ConfettiPreset,
  rng: () => number = Math.random,
): number {
  const isMillion = preset === 'million';
  const countToSpawn = isMillion ? sim.maxCount : Math.min(96, sim.maxCount);
  const spreadX = isMillion ? 5.2 : 3.0;
  const spreadZ = isMillion ? 3.8 : 2.2;
  const centerZ = isMillion ? -0.35 : -0.9;
  const baseHeight = isMillion ? 2.8 : 2.35;
  const paletteLength = isMillion ? MILLION_CONFETTI_COLORS.length : UPLOAD_CONFETTI_COLORS.length;

  let spawned = 0;
  for (let i = 0; i < sim.maxCount && spawned < countToSpawn; i++) {
    sim.active[i] = 1;
    sim.posX[i] = (rng() - 0.5) * spreadX;
    sim.posY[i] = baseHeight + rng() * (isMillion ? 1.5 : 1.0);
    sim.posZ[i] = centerZ + (rng() - 0.5) * spreadZ;

    // Upward pop + radial scatter
    sim.velX[i] = (rng() - 0.5) * (isMillion ? 2.4 : 1.7);
    sim.velY[i] = (isMillion ? 1.8 : 1.2) + rng() * 1.9;
    sim.velZ[i] = (rng() - 0.5) * (isMillion ? 2.2 : 1.5);

    sim.rotX[i] = rng() * Math.PI * 2;
    sim.rotY[i] = rng() * Math.PI * 2;
    sim.rotZ[i] = rng() * Math.PI * 2;

    sim.spinX[i] = (rng() - 0.5) * 9.5;
    sim.spinY[i] = (rng() - 0.5) * 8.5;
    sim.spinZ[i] = (rng() - 0.5) * 9.5;

    sim.swayPhase[i] = rng() * Math.PI * 2;
    sim.life[i] = 0;
    sim.maxLife[i] = (isMillion ? 7.2 : 5.4) + rng() * 1.8;
    sim.baseScale[i] = 0.9 + rng() * 0.6;
    sim.colorIndex[i] = Math.floor(rng() * paletteLength);
    spawned++;
  }

  let activeCount = 0;
  for (let i = 0; i < sim.maxCount; i++) {
    if (sim.active[i]) activeCount++;
  }
  sim.activeCount = activeCount;
  return spawned;
}

export function stepConfettiSim(sim: ConfettiSimState, dt: number): number {
  if (sim.activeCount === 0 || dt <= 0) return sim.activeCount;

  const gravity = 3.2;
  const terminalFall = -1.65;
  const airDrag = Math.exp(-2.4 * dt);
  let activeCount = 0;

  for (let i = 0; i < sim.maxCount; i++) {
    if (!sim.active[i]) continue;

    sim.life[i] += dt;
    const t = sim.life[i];
    const maxL = sim.maxLife[i];
    if (t >= maxL) {
      sim.active[i] = 0;
      continue;
    }

    // Air drag on horizontal burst + terminal velocity for paper flutter
    sim.velX[i] *= airDrag;
    sim.velZ[i] *= airDrag;
    sim.velY[i] = Math.max(terminalFall, sim.velY[i] - gravity * dt);

    // Sinusoidal flutter drift
    const sway = Math.sin(t * 5.2 + sim.swayPhase[i]) * 0.65;
    const flutterZ = Math.cos(t * 4.4 + sim.swayPhase[i]) * 0.45;

    sim.posX[i] += (sim.velX[i] + sway) * dt;
    sim.posY[i] += sim.velY[i] * dt;
    sim.posZ[i] += (sim.velZ[i] + flutterZ) * dt;

    // Gentle floor settle
    if (sim.posY[i] <= 0.04) {
      sim.posY[i] = 0.04;
      sim.velY[i] = 0;
      sim.velX[i] *= 0.7;
      sim.velZ[i] *= 0.7;
      sim.spinX[i] *= 0.85;
      sim.spinZ[i] *= 0.85;
    } else {
      sim.rotX[i] += sim.spinX[i] * dt;
      sim.rotY[i] += sim.spinY[i] * dt;
      sim.rotZ[i] += sim.spinZ[i] * dt;
    }

    activeCount++;
  }

  sim.activeCount = activeCount;
  return activeCount;
}

// Reusable scratch math objects (zero per-frame allocations)
const _pos = new THREE.Vector3();
const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

export interface ConfettiSystem3D {
  mesh: THREE.InstancedMesh;
  trigger: (preset: ConfettiPreset) => void;
  update: (dt: number) => boolean;
  isActive: () => boolean;
  dispose: () => void;
}

export function createConfettiSystem3D(maxCount = 180): ConfettiSystem3D {
  const sim = createConfettiSimState(maxCount);
  const geometry = new THREE.PlaneGeometry(0.085, 0.046);
  const material = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.35,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.InstancedMesh(geometry, material, maxCount);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;

  // Initialize instanceColor buffer
  for (let i = 0; i < maxCount; i++) {
    _color.set(UPLOAD_CONFETTI_COLORS[i % UPLOAD_CONFETTI_COLORS.length]);
    mesh.setColorAt(i, _color);
    _mat4.makeScale(0, 0, 0);
    mesh.setMatrixAt(i, _mat4);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const syncMatrices = () => {
    for (let i = 0; i < sim.maxCount; i++) {
      if (!sim.active[i]) {
        _mat4.makeScale(0, 0, 0);
        mesh.setMatrixAt(i, _mat4);
        continue;
      }
      const lifeRatio = sim.life[i] / sim.maxLife[i];
      const fadeOut = lifeRatio > 0.78 ? Math.max(0, 1 - (lifeRatio - 0.78) / 0.22) : 1;
      const s = sim.baseScale[i] * fadeOut;

      _pos.set(sim.posX[i], sim.posY[i], sim.posZ[i]);
      _euler.set(sim.rotX[i], sim.rotY[i], sim.rotZ[i]);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, s);
      _mat4.compose(_pos, _quat, _scale);
      mesh.setMatrixAt(i, _mat4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  return {
    mesh,
    trigger(preset: ConfettiPreset) {
      const palette = preset === 'million' ? MILLION_CONFETTI_COLORS : UPLOAD_CONFETTI_COLORS;
      material.metalness = preset === 'million' ? 0.55 : 0.2;
      material.roughness = preset === 'million' ? 0.24 : 0.36;

      spawnConfettiBurst(sim, preset);
      for (let i = 0; i < sim.maxCount; i++) {
        _color.set(palette[sim.colorIndex[i] % palette.length]);
        mesh.setColorAt(i, _color);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.visible = sim.activeCount > 0;
      syncMatrices();
    },
    update(dt: number) {
      if (sim.activeCount === 0) {
        if (mesh.visible) mesh.visible = false;
        return false;
      }
      stepConfettiSim(sim, dt);
      mesh.visible = sim.activeCount > 0;
      syncMatrices();
      return sim.activeCount > 0;
    },
    isActive() {
      return sim.activeCount > 0;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
