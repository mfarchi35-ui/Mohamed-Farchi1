import * as THREE from 'three';
import type { CatalogItem } from '../types/game';
import { buildPreviewModel } from './models3d';

const THUMB_W = 192;
const THUMB_H = 144;
const BATCH_BUDGET_MS = 12;
const MAX_PER_TICK = 6;

const thumbCache = new Map<string, string>();

interface QueueJob {
  item: CatalogItem;
  signal?: AbortSignal;
  resolve: (url: string | null) => void;
}

const renderQueue: QueueJob[] = [];
let draining = false;
let webglUnavailable = false;

interface RendererCtx {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
}

let sharedCtx: RendererCtx | null = null;

function getRendererContext(): RendererCtx | null {
  if (webglUnavailable) return null;
  if (sharedCtx) return sharedCtx;

  try {
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
    renderer.setPixelRatio(1);
    renderer.setSize(THUMB_W, THUMB_H, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, THUMB_W / THUMB_H, 0.1, 20);
    camera.position.set(1.32, 0.74, 1.68);
    camera.lookAt(0, 0, 0);

    const hemi = new THREE.HemisphereLight('#f8fafc', '#1e293b', 1.45);
    const key = new THREE.DirectionalLight('#ffffff', 2.05);
    key.position.set(2.8, 4.4, 3.6);
    const rim = new THREE.DirectionalLight('#38bdf8', 1.05);
    rim.position.set(-3.0, 2.2, -2.4);
    const fill = new THREE.DirectionalLight('#fbbf24', 0.45);
    fill.position.set(1.6, -1.2, 2.6);

    scene.add(hemi, key, rim, fill);
    sharedCtx = { renderer, scene, camera };
    return sharedCtx;
  } catch {
    webglUnavailable = true;
    return null;
  }
}

function disposeObject3D(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const m of mats) {
      if (!m || disposedMats.has(m)) continue;
      disposedMats.add(m);
      const std = m as THREE.MeshStandardMaterial;
      if (std.map && !disposedTextures.has(std.map)) {
        disposedTextures.add(std.map);
        std.map.dispose();
      }
      if (std.emissiveMap && !disposedTextures.has(std.emissiveMap)) {
        disposedTextures.add(std.emissiveMap);
        std.emissiveMap.dispose();
      }
      m.dispose();
    }
  });
}

function renderItemSnapshot(item: CatalogItem): string | null {
  const ctx = getRendererContext();
  if (!ctx) return null;

  let model: THREE.Group | null = null;
  try {
    model = buildPreviewModel(item, true);
    ctx.scene.add(model);
    ctx.renderer.render(ctx.scene, ctx.camera);
    return ctx.renderer.domElement.toDataURL('image/png');
  } catch {
    return null;
  } finally {
    if (model) {
      ctx.scene.remove(model);
      disposeObject3D(model);
    }
  }
}

function drainQueue(): void {
  if (draining) return;
  draining = true;

  const step = () => {
    const start = performance.now();
    let count = 0;

    while (renderQueue.length > 0 && count < MAX_PER_TICK && performance.now() - start < BATCH_BUDGET_MS) {
      const job = renderQueue.shift()!;
      if (job.signal?.aborted) {
        job.resolve(null);
        continue;
      }

      const cached = thumbCache.get(job.item.id);
      if (cached) {
        job.resolve(cached);
        continue;
      }

      const url = renderItemSnapshot(job.item);
      if (url) {
        thumbCache.set(job.item.id, url);
      }
      job.resolve(url);
      count += 1;
    }

    if (renderQueue.length > 0) {
      window.setTimeout(step, 0);
    } else {
      draining = false;
    }
  };

  window.setTimeout(step, 0);
}

export function getCachedItemThumbnail(itemId: string): string | undefined {
  return thumbCache.get(itemId);
}

export function requestItemThumbnail(item: CatalogItem, signal?: AbortSignal): Promise<string | null> {
  if (signal?.aborted) return Promise.resolve(null);

  const existing = thumbCache.get(item.id);
  if (existing) return Promise.resolve(existing);

  return new Promise<string | null>((resolve) => {
    // Prune any aborted jobs at the head and prioritize active mounts
    renderQueue.push({ item, signal, resolve });
    drainQueue();
  });
}
