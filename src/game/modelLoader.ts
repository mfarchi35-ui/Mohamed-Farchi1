import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

class ExternalModelLoader {
  private loader = new GLTFLoader();
  private cache = new Map<string, THREE.Group>();

  /**
   * Attempts to load a GLB/GLTF from a URL with a tight timeout and returns a normalized
   * clone, or falls back immediately to the provided procedural builder so the game never breaks.
   */
  public async loadWithFallback(
    url: string | undefined,
    fallbackBuilder: () => THREE.Group,
    targetHeight = 0.5,
  ): Promise<THREE.Group> {
    if (!url) {
      return fallbackBuilder();
    }

    const cached = this.cache.get(url);
    if (cached) {
      return cached.clone(true);
    }

    try {
      const gltf = await Promise.race([
        this.loader.loadAsync(url),
        new Promise<never>((_, reject) =>
          window.setTimeout(() => reject(new Error('Model load timeout')), 3000),
        ),
      ]);

      const root = gltf.scene;
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const scale = targetHeight / Math.max(0.01, size.y);
      root.scale.setScalar(scale);
      root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

      root.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });

      const wrapper = new THREE.Group();
      wrapper.add(root);
      this.cache.set(url, wrapper);
      return wrapper.clone(true);
    } catch {
      return fallbackBuilder();
    }
  }
}

export const externalModelLoader = new ExternalModelLoader();
