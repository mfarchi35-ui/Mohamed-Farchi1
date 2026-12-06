import * as THREE from 'three';
import type { CatalogItem, EquippedSetup, SlotType } from '../types/game';
import { getCatalogItem } from '../data/catalog';
import {
  createBoxTexture,
  createMonitorScreenTexture,
  createPlaqueTexture,
  createTvDashboardTexture,
} from './textures';

function mat(
  color: string | number,
  roughness = 0.55,
  metalness = 0.15,
  emissive?: string | number,
  emissiveIntensity = 0,
): THREE.MeshStandardMaterial {
  const params: THREE.MeshStandardMaterialParameters = {
    color,
    roughness,
    metalness,
  };
  if (emissive !== undefined) {
    params.emissive = new THREE.Color(emissive);
    params.emissiveIntensity = emissiveIntensity;
  }
  return new THREE.MeshStandardMaterial(params);
}

/**
 * Creates a soft-beveled rounded box centered at (0,0,0) for cozy toy-like diorama silhouettes.
 */
function roundedBox(w: number, h: number, d: number, radius = 0.015): THREE.BufferGeometry {
  const r = Math.min(radius, w * 0.25, h * 0.25, d * 0.25);
  const innerW = Math.max(0.002, w - r * 2);
  const innerH = Math.max(0.002, h - r * 2);
  const hw = innerW / 2;
  const hh = innerH / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - r);
  shape.lineTo(hw, -hh - r);
  shape.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh);
  shape.lineTo(hw + r, hh);
  shape.quadraticCurveTo(hw + r, hh + r, hw, hh + r);
  shape.lineTo(-hw, hh + r);
  shape.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh);
  shape.lineTo(-hw - r, -hh);
  shape.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r);

  const extrudeDepth = Math.max(0.002, d - r * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: r,
    bevelThickness: r,
  });
  geo.center();
  return geo;
}

function tagSlot(group: THREE.Object3D, slot: string): void {
  group.traverse((child) => {
    child.userData.slotType = slot;
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export interface PcBuildResult {
  group: THREE.Group;
  sidePanel: THREE.Object3D;
  fans: THREE.Object3D[];
}

export function buildPcAssembly(
  equipped: EquippedSetup,
  sidePanelOpen: boolean,
  isSoftwareGl: boolean,
): PcBuildResult {
  const caseItem = getCatalogItem(equipped.case);
  const moboItem = getCatalogItem(equipped.motherboard);
  const cpuItem = getCatalogItem(equipped.cpu);
  const ramItem = getCatalogItem(equipped.ram);
  const gpuItem = getCatalogItem(equipped.gpu);
  const storageItem = getCatalogItem(equipped.storage);
  const psuItem = getCatalogItem(equipped.psu_cooling);

  const primary = caseItem?.visual.primaryColor ?? '#18181b';
  const accent = caseItem?.visual.accentColor ?? '#22d3ee';
  const scale = caseItem?.visual.sizeScale ?? 1.0;
  const hasGlass = caseItem?.visual.glassPanel ?? true;
  const hasRgb = caseItem?.visual.hasRgb ?? false;
  const variant = caseItem?.visual.variant ?? 'glass_tower';

  const group = new THREE.Group();
  const fans: THREE.Object3D[] = [];

  const isCube = variant.includes('cube');
  const isOpenBench = variant.includes('openbench');
  const w = (isCube ? 0.34 : 0.25) * scale;
  const h = (isCube ? 0.4 : 0.5) * scale;
  const d = 0.48 * scale;

  const shellMat = mat(primary, 0.36, 0.42);
  const darkInnerMat = mat('#0f172a', 0.7, 0.2);

  // 1. Rounded Base feet
  const footGeo = new THREE.CylinderGeometry(0.02, 0.024, 0.022, 12);
  const footMat = mat('#09090b', 0.75, 0.2);
  [
    [-w * 0.36, 0.011, -d * 0.38],
    [w * 0.36, 0.011, -d * 0.38],
    [-w * 0.36, 0.011, d * 0.38],
    [w * 0.36, 0.011, d * 0.38],
  ].forEach(([fx, fy, fz]) => {
    const foot = new THREE.Mesh(footGeo, footMat);
    foot.position.set(fx, fy, fz);
    group.add(foot);
  });

  // 2. Soft-beveled Chassis Frame
  const bottom = new THREE.Mesh(roundedBox(w, 0.024, d, 0.008), shellMat);
  bottom.position.set(0, 0.032, 0);
  group.add(bottom);

  const top = new THREE.Mesh(
    roundedBox(w, isOpenBench ? 0.012 : 0.026, d, 0.008),
    isOpenBench ? darkInnerMat : shellMat,
  );
  top.position.set(0, h + 0.022, 0);
  if (!isOpenBench) group.add(top);

  const back = new THREE.Mesh(roundedBox(w, h, 0.022, 0.006), shellMat);
  back.position.set(0, h / 2 + 0.022, -d / 2 + 0.011);
  if (!isOpenBench) group.add(back);

  // Solid side wall on -X (away from camera)
  const leftInnerPanel = new THREE.Mesh(roundedBox(0.02, h, d, 0.006), shellMat);
  leftInnerPanel.position.set(-w / 2 + 0.01, h / 2 + 0.022, 0);
  group.add(leftInnerPanel);

  // PSU Shroud & Unit
  const psuGroup = new THREE.Group();
  const psuShroud = new THREE.Mesh(
    roundedBox(w - 0.03, 0.095, d - 0.03, 0.008),
    mat(psuItem?.visual.primaryColor ?? '#0f172a', 0.5, 0.35),
  );
  psuShroud.position.set(0, 0.088, 0);
  const psuBadge = new THREE.Mesh(
    roundedBox(0.012, 0.042, 0.14, 0.004),
    mat(
      psuItem?.visual.accentColor ?? '#334155',
      0.3,
      0.4,
      psuItem?.visual.hasRgb ? psuItem.visual.accentColor : undefined,
      psuItem?.visual.hasRgb ? 1.4 : 0,
    ),
  );
  psuBadge.position.set((w - 0.03) / 2 + 0.004, 0.088, -0.08);
  psuGroup.add(psuShroud, psuBadge);
  tagSlot(psuGroup, 'psu_cooling');
  group.add(psuGroup);

  // Front Bezel (wood slats, dark mesh frame, or glass)
  if (variant === 'wood_luxury') {
    const bezelBase = new THREE.Mesh(roundedBox(w, h, 0.02, 0.006), darkInnerMat);
    bezelBase.position.set(0, h / 2 + 0.022, d / 2 - 0.01);
    group.add(bezelBase);
    const slatMat = mat(accent, 0.62, 0.05);
    for (let s = -3; s <= 3; s++) {
      const slat = new THREE.Mesh(roundedBox(0.013, h - 0.04, 0.014, 0.003), slatMat);
      slat.position.set(s * (w * 0.12), h / 2 + 0.022, d / 2 + 0.004);
      group.add(slat);
    }
  } else {
    const front = new THREE.Mesh(
      roundedBox(w, h, 0.02, 0.006),
      variant === 'fishbowl' || variant === 'fishbowl_xl' || hasRgb
        ? new THREE.MeshPhysicalMaterial({
            color: '#0f172a',
            transparent: true,
            opacity: isSoftwareGl ? 0.36 : 0.24,
            roughness: 0.12,
            metalness: 0.1,
            depthWrite: false,
          })
        : shellMat,
    );
    front.position.set(0, h / 2 + 0.022, d / 2 - 0.01);
    group.add(front);
  }

  // Front top power button + accent bar
  const powerBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 0.008, 12),
    mat(accent, 0.3, 0.4, hasRgb ? accent : undefined, hasRgb ? 1.6 : 0.4),
  );
  powerBtn.position.set(w * 0.25, h + 0.036, d * 0.35);
  group.add(powerBtn);

  // Front triple fans — vibrant rainbow/cyan-magenta-amber rings when RGB!
  const rgbPalette = ['#22d3ee', '#ec4899', '#f59e0b'];
  const fanCount = Math.min(3, Math.max(0, caseItem?.visual.fanCount ?? 2));
  for (let i = 0; i < fanCount; i++) {
    const fanColor = hasRgb ? rgbPalette[i % rgbPalette.length] : '#334155';
    const fanGroup = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.044 * scale, 0.0075, 10, 22),
      mat(fanColor, 0.3, 0.3, hasRgb ? fanColor : undefined, hasRgb ? 2.1 : 0),
    );
    const blades = new THREE.Mesh(
      new THREE.BoxGeometry(0.072 * scale, 0.012, 0.008),
      mat('#475569', 0.45, 0.25),
    );
    const blades2 = blades.clone();
    blades2.rotation.z = Math.PI / 2;
    fanGroup.add(ring, blades, blades2);
    fanGroup.position.set(0, 0.165 * scale + i * 0.115 * scale, d / 2 - 0.026);
    group.add(fanGroup);
    fans.push(blades, blades2);
  }

  // Motherboard mounted on -X tray facing +X
  const moboGroup = new THREE.Group();
  const moboColor = moboItem?.visual.primaryColor ?? ((cpuItem?.tier ?? 1) <= 2 ? '#166534' : '#1e293b');
  const moboAccent = moboItem?.visual.accentColor ?? '#38bdf8';
  const mobo = new THREE.Mesh(
    roundedBox(0.018, h * 0.64, d * 0.64, 0.004),
    mat(moboColor, 0.5, 0.25),
  );
  mobo.position.set(-w / 2 + 0.03, h * 0.56, -0.02);
  moboGroup.add(mobo);

  const vrmSink = new THREE.Mesh(
    roundedBox(0.026, h * 0.22, 0.036, 0.005),
    mat(moboAccent, 0.3, 0.65, moboItem?.visual.hasRgb ? moboAccent : undefined, moboItem?.visual.hasRgb ? 1.4 : 0),
  );
  vrmSink.position.set(-w / 2 + 0.042, h * 0.72, -0.11);
  moboGroup.add(vrmSink);
  tagSlot(moboGroup, 'motherboard');
  group.add(moboGroup);

  // CPU & Cooler
  const cpuGroup = new THREE.Group();
  const cpuVariant = cpuItem?.visual.variant ?? 'stock_tiny';
  const cpuColor = cpuItem?.visual.primaryColor ?? '#38bdf8';
  const cpuAccent = cpuItem?.visual.accentColor ?? '#e2e8f0';

  if (cpuVariant.includes('aio') || cpuVariant === 'custom_loop') {
    const pump = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.046, 16),
      mat('#0f172a', 0.25, 0.6),
    );
    pump.rotation.z = Math.PI / 2;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.01, 16),
      mat(cpuColor, 0.2, 0.4, cpuColor, 1.8),
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.x = 0.025;
    cpuGroup.add(pump, cap);

    const rad = new THREE.Mesh(roundedBox(0.11, 0.028, 0.24, 0.006), mat('#18181b', 0.45, 0.4));
    rad.position.set(0.04, 0.115, 0.02);
    cpuGroup.add(rad);
  } else if (cpuVariant.includes('tower')) {
    const finStack = new THREE.Mesh(roundedBox(0.085, 0.095, 0.075, 0.006), mat('#cbd5e1', 0.3, 0.8));
    finStack.position.x = 0.045;
    const fan = new THREE.Mesh(
      roundedBox(0.08, 0.085, 0.018, 0.004),
      mat(cpuColor, 0.4, 0.2, cpuVariant.includes('rgb') ? cpuColor : undefined, cpuVariant.includes('rgb') ? 1.4 : 0),
    );
    fan.position.set(0.045, 0, 0.046);
    cpuGroup.add(finStack, fan);
  } else {
    const heatsink = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.036, 14), mat('#cbd5e1', 0.4, 0.75));
    heatsink.rotation.z = Math.PI / 2;
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 14), mat(cpuAccent, 0.45, 0.2));
    fanHub.rotation.z = Math.PI / 2;
    fanHub.position.x = 0.022;
    cpuGroup.add(heatsink, fanHub);
  }
  cpuGroup.position.set(-w / 2 + 0.054, h * 0.67, -0.05);
  tagSlot(cpuGroup, 'cpu');
  group.add(cpuGroup);

  // RAM Sticks
  const ramGroup = new THREE.Group();
  const stickCount = ramItem?.stats.stickCount ?? 1;
  const ramColor = ramItem?.visual.primaryColor ?? '#22c55e';
  const ramAccent = ramItem?.visual.accentColor ?? '#facc15';
  const ramRgb = ramItem?.visual.hasRgb ?? false;
  for (let r = 0; r < stickCount; r++) {
    const stick = new THREE.Mesh(
      roundedBox(0.034, 0.105, 0.009, 0.002),
      mat(ramColor, 0.38, 0.45),
    );
    stick.position.set(0, 0, r * 0.015);
    ramGroup.add(stick);

    const topBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.105, 0.007),
      mat(ramAccent, 0.2, 0.3, ramRgb ? ramAccent : undefined, ramRgb ? 2.0 : 0),
    );
    topBar.position.set(0.018, 0, r * 0.015);
    ramGroup.add(topBar);
  }
  ramGroup.position.set(-w / 2 + 0.058, h * 0.67, 0.055);
  tagSlot(ramGroup, 'ram');
  group.add(ramGroup);

  // GPU
  const gpuGroup = new THREE.Group();
  const gpuTier = gpuItem?.tier ?? 1;
  const gpuLen = 0.16 + gpuTier * 0.026;
  const gpuThick = 0.032 + (gpuTier >= 4 ? 0.016 : 0);
  const gpuColor = gpuItem?.visual.primaryColor ?? '#334155';
  const gpuAccent = gpuItem?.visual.accentColor ?? '#22d3ee';
  const gpuRgb = gpuItem?.visual.hasRgb ?? false;

  const shroud = new THREE.Mesh(
    roundedBox(0.108, gpuThick, gpuLen, 0.006),
    mat(gpuColor, 0.35, 0.55),
  );
  gpuGroup.add(shroud);

  const backplate = new THREE.Mesh(
    roundedBox(0.106, 0.007, gpuLen, 0.002),
    mat('#64748b', 0.3, 0.72),
  );
  backplate.position.y = gpuThick / 2 + 0.003;
  gpuGroup.add(backplate);

  const gpuStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.011, gpuLen * 0.78),
    mat(gpuAccent, 0.2, 0.3, gpuRgb ? gpuAccent : undefined, gpuRgb ? 2.0 : 0.3),
  );
  gpuStrip.position.set(0.054, gpuThick * 0.15, 0);
  gpuGroup.add(gpuStrip);

  gpuGroup.position.set(-w / 2 + 0.09, h * 0.44, -0.02);
  tagSlot(gpuGroup, 'gpu');
  group.add(gpuGroup);

  // Storage
  const storageGroup = new THREE.Group();
  const stVariant = storageItem?.visual.variant ?? 'hdd_35';
  const stColor = storageItem?.visual.primaryColor ?? '#94a3b8';
  const stAccent = storageItem?.visual.accentColor ?? '#f59e0b';
  if (stVariant.includes('nvme')) {
    const m2 = new THREE.Mesh(roundedBox(0.014, 0.024, 0.078, 0.003), mat(stColor, 0.35, 0.5));
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.042), mat(stAccent, 0.3, 0.3));
    storageGroup.add(m2, badge);
    storageGroup.position.set(-w / 2 + 0.045, h * 0.54, 0.035);
  } else {
    const drive = new THREE.Mesh(roundedBox(0.076, 0.024, 0.11, 0.004), mat(stColor, 0.42, 0.62));
    const label = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.026, 0.065), mat(stAccent, 0.55, 0.1));
    storageGroup.add(drive, label);
    storageGroup.position.set(0.01, 0.148, 0.08);
  }
  tagSlot(storageGroup, 'storage');
  group.add(storageGroup);

  // Detachable Side Panel (+X facing camera)
  const sidePanel = new THREE.Group();
  sidePanel.position.set(w / 2 - 0.006, h / 2 + 0.022, -d / 2);
  const panelMesh = new THREE.Mesh(
    roundedBox(0.012, h - 0.02, d - 0.02, 0.004),
    hasGlass
      ? new THREE.MeshPhysicalMaterial({
          color: '#cbd5e1',
          transparent: true,
          opacity: isSoftwareGl ? 0.3 : 0.22,
          roughness: 0.08,
          metalness: 0.1,
          depthWrite: false,
        })
      : shellMat,
  );
  panelMesh.position.set(0, 0, d / 2);
  sidePanel.add(panelMesh);

  if (hasGlass) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.014, h - 0.01, 0.026), shellMat);
    trim.position.set(0, 0, 0.015);
    sidePanel.add(trim);
  }
  if (sidePanelOpen) {
    sidePanel.rotation.y = Math.PI * 0.62;
    sidePanel.position.x += 0.06;
    sidePanel.position.z -= 0.04;
  }
  group.add(sidePanel);

  [bottom, top, back, leftInnerPanel, powerBtn, panelMesh].forEach((m) => {
    m.userData.slotType = 'case';
    m.castShadow = true;
    m.receiveShadow = true;
  });

  if (isOpenBench) {
    sidePanel.visible = false;
  }

  return { group, sidePanel, fans };
}

export function buildMonitorModel(
  item: CatalogItem | undefined,
  isWorking: boolean,
  qualityScore: number,
): THREE.Group {
  const group = new THREE.Group();
  const primary = item?.visual.primaryColor ?? '#1e293b';
  const accent = item?.visual.accentColor ?? '#38bdf8';
  const scale = item?.visual.sizeScale ?? 1.0;
  const variant = item?.visual.variant ?? 'flat_slim';
  const hasRgb = item?.visual.hasRgb ?? false;
  const tier = item?.tier ?? 1;

  const bodyMat = mat(primary, 0.38, 0.35);
  const standMat = mat('#18181b', 0.32, 0.68);
  const screenTex = createMonitorScreenTexture(accent, isWorking, qualityScore);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: screenTex,
    emissiveIntensity: 0.72,
    roughness: 0.2,
    metalness: 0.05,
  });

  if (variant === 'crt') {
    const base = new THREE.Mesh(roundedBox(0.32, 0.04, 0.26, 0.012), bodyMat);
    base.position.y = 0.02;
    const frontBox = new THREE.Mesh(roundedBox(0.38, 0.33, 0.18, 0.018), bodyMat);
    frontBox.position.set(0, 0.205, 0.04);
    const rearCone = new THREE.Mesh(roundedBox(0.24, 0.22, 0.18, 0.016), bodyMat);
    rearCone.position.set(0, 0.205, -0.12);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.24), screenMat);
    screen.position.set(0, 0.205, 0.132);
    group.add(base, frontBox, rearCone, screen);
  } else {
    const isUltrawide = variant === 'ultrawide' || variant === 'super_ultrawide';
    const width = (isUltrawide ? 0.72 : 0.52) * scale;
    const height = (isUltrawide ? 0.31 : 0.32) * scale;

    const base = new THREE.Mesh(roundedBox(0.24, 0.016, 0.17, 0.006), standMat);
    base.position.set(0, 0.008, -0.02);
    const neck = new THREE.Mesh(roundedBox(0.045, 0.24, 0.036, 0.008), standMat);
    neck.position.set(0, 0.13, -0.06);
    group.add(base, neck);

    if (item?.visual.curved || tier >= 4) {
      // Cozy 3-segment curved / panoramic multi-display look
      const segW = width / 3;
      for (let s = -1; s <= 1; s++) {
        const seg = new THREE.Group();
        const frame = new THREE.Mesh(roundedBox(segW + 0.01, height, 0.024, 0.006), bodyMat);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(segW - 0.004, height - 0.024), screenMat);
        scr.position.z = 0.013;
        seg.add(frame, scr);
        seg.position.set(s * (segW * 0.98), 0.2 + height * 0.36, Math.abs(s) * 0.055 - 0.02);
        seg.rotation.y = -s * 0.22;
        group.add(seg);
      }
    } else {
      const bezel = new THREE.Mesh(roundedBox(width, height, 0.024, 0.008), bodyMat);
      bezel.position.set(0, 0.2 + height * 0.36, -0.03);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.024, height - 0.024), screenMat);
      scr.position.set(0, 0.2 + height * 0.36, -0.016);
      group.add(bezel, scr);
    }

    if (hasRgb) {
      const glow = new THREE.Mesh(
        roundedBox(width * 0.7, 0.016, 0.016, 0.004),
        mat(accent, 0.2, 0.2, accent, 1.9),
      );
      glow.position.set(0, 0.25, -0.055);
      group.add(glow);
    }
  }

  tagSlot(group, 'monitor');
  return group;
}

export function buildWallTvModel(
  item: CatalogItem | undefined,
  subs: number,
  totalViews: number,
): THREE.Group {
  const group = new THREE.Group();
  if (!item) return group;

  const scale = item.visual.sizeScale ?? 1.0;
  const w = 1.05 * scale;
  const h = 0.6 * scale;
  const accent = item.visual.accentColor;

  const frame = new THREE.Mesh(roundedBox(w, h, 0.038, 0.012), mat(item.visual.primaryColor, 0.3, 0.5));
  const mount = new THREE.Mesh(roundedBox(0.22, 0.14, 0.04, 0.008), mat('#09090b', 0.6, 0.4));
  mount.position.z = -0.03;

  const tvTex = createTvDashboardTexture(subs, totalViews);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.04, h - 0.04),
    new THREE.MeshStandardMaterial({
      map: tvTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: tvTex,
      emissiveIntensity: 0.6,
      roughness: 0.25,
    }),
  );
  screen.position.z = 0.02;
  group.add(mount, frame, screen);

  if (item.visual.hasRgb) {
    const ambilight = new THREE.Mesh(
      roundedBox(w + 0.03, h + 0.03, 0.01, 0.004),
      mat(accent, 0.4, 0.1, accent, 1.5),
    );
    ambilight.position.z = -0.02;
    group.add(ambilight);
  }

  tagSlot(group, 'tv');
  return group;
}

export function buildKeyboardModel(item: CatalogItem | undefined): THREE.Group {
  const group = new THREE.Group();
  const primary = item?.visual.primaryColor ?? '#1e293b';
  const accent = item?.visual.accentColor ?? '#38bdf8';
  const hasRgb = item?.visual.hasRgb ?? false;
  const compact = item?.visual.variant?.includes('compact') || item?.visual.variant?.includes('tkl');
  const w = compact ? 0.35 : 0.43;

  const base = new THREE.Mesh(roundedBox(w, 0.018, 0.145, 0.006), mat(primary, 0.38, 0.3));
  base.position.set(0, 0.014, 0);
  group.add(base);

  const rgbStripColors = ['#22d3ee', '#ec4899', '#a855f7', '#34d399'];
  for (let row = 0; row < 4; row++) {
    const rowColor = hasRgb ? rgbStripColors[row % rgbStripColors.length] : accent;
    const keyMat = mat(
      hasRgb ? '#18181b' : primary,
      0.5,
      0.1,
      hasRgb ? rowColor : undefined,
      hasRgb ? 0.85 : 0,
    );
    const keyStrip = new THREE.Mesh(roundedBox(w - 0.032, 0.01, 0.022, 0.003), keyMat);
    keyStrip.position.set(0, 0.026, -0.045 + row * 0.03);
    group.add(keyStrip);
  }

  if (hasRgb) {
    const underglow = new THREE.Mesh(
      roundedBox(w + 0.006, 0.006, 0.15, 0.002),
      mat(accent, 0.2, 0.2, accent, 1.8),
    );
    underglow.position.set(0, 0.008, 0);
    group.add(underglow);
  }

  tagSlot(group, 'keyboard');
  return group;
}

export function buildMouseModel(item: CatalogItem | undefined): THREE.Group {
  const group = new THREE.Group();
  const primary = item?.visual.primaryColor ?? '#d6cfc2';
  const accent = item?.visual.accentColor ?? '#38bdf8';
  const hasRgb = item?.visual.hasRgb ?? false;

  const body = new THREE.Mesh(roundedBox(0.062, 0.026, 0.108, 0.012), mat(primary, 0.35, 0.2));
  body.position.y = 0.016;
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.031, 12, 10), mat(primary, 0.35, 0.2));
  hump.scale.set(1, 0.55, 1.5);
  hump.position.set(0, 0.022, 0.005);
  const wheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.01, 12),
    mat(accent, 0.3, 0.4, hasRgb ? accent : undefined, hasRgb ? 1.5 : 0),
  );
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 0.028, -0.03);

  group.add(body, hump, wheel);
  tagSlot(group, 'mouse');
  return group;
}

export function buildMicModel(item: CatalogItem | undefined): THREE.Group {
  const group = new THREE.Group();
  const primary = item?.visual.primaryColor ?? '#374151';
  const accent = item?.visual.accentColor ?? '#f59e0b';
  const variant = item?.visual.variant ?? 'stick_cheap';
  const hasRgb = item?.visual.hasRgb ?? false;

  if (variant.includes('boom_arm')) {
    const clamp = new THREE.Mesh(roundedBox(0.055, 0.045, 0.055, 0.008), mat('#09090b', 0.45, 0.6));
    clamp.position.y = 0.022;
    const arm1 = new THREE.Mesh(roundedBox(0.024, 0.32, 0.024, 0.006), mat('#18181b', 0.35, 0.7));
    arm1.position.set(0.03, 0.17, 0);
    arm1.rotation.z = -0.25;
    const arm2 = new THREE.Mesh(roundedBox(0.022, 0.28, 0.022, 0.006), mat('#18181b', 0.35, 0.7));
    arm2.position.set(0.16, 0.28, 0.08);
    arm2.rotation.z = 1.05;
    arm2.rotation.y = -0.35;

    const micBody = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.135, 16), mat(primary, 0.32, 0.55));
    micBody.rotation.z = Math.PI / 2.2;
    micBody.position.set(0.28, 0.24, 0.15);

    const windscreen = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 14, 14),
      mat('#111827', 0.85, 0.05),
    );
    windscreen.position.set(0.34, 0.23, 0.15);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.044, 0.005, 10, 20),
      mat(accent, 0.3, 0.5, hasRgb ? accent : undefined, hasRgb ? 1.4 : 0),
    );
    ring.position.set(0.39, 0.23, 0.15);
    ring.rotation.y = Math.PI / 2;

    group.add(clamp, arm1, arm2, micBody, windscreen, ring);
  } else {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.018, 16), mat('#18181b', 0.45, 0.5));
    base.position.y = 0.009;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.14, 10), mat('#475569', 0.35, 0.7));
    stem.position.y = 0.08;
    const capsule = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.024, 0.105, 16),
      mat(primary, 0.35, 0.5),
    );
    capsule.position.y = 0.175;
    const grille = new THREE.Mesh(
      new THREE.SphereGeometry(0.027, 14, 14),
      mat(accent, 0.3, 0.4, hasRgb ? accent : undefined, hasRgb ? 1.5 : 0),
    );
    grille.position.y = 0.228;
    group.add(base, stem, capsule, grille);
  }

  tagSlot(group, 'mic');
  return group;
}

export function buildCameraModel(item: CatalogItem | undefined): THREE.Group {
  const group = new THREE.Group();
  const primary = item?.visual.primaryColor ?? '#18181b';
  const accent = item?.visual.accentColor ?? '#38bdf8';
  const variant = item?.visual.variant ?? 'webcam_bar';

  if (variant === 'mirrorless' || variant === 'cinema_rig') {
    const tripodPole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.22, 10), mat('#1e293b', 0.4, 0.7));
    tripodPole.position.y = 0.11;
    const tripodBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.016, 16), mat('#09090b', 0.5, 0.5));
    tripodBase.position.y = 0.008;
    const body = new THREE.Mesh(roundedBox(0.115, 0.078, 0.058, 0.01), mat(primary, 0.4, 0.4));
    body.position.set(0, 0.25, 0);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.068, 18), mat('#09090b', 0.25, 0.65));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.25, 0.055);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.006, 18),
      mat('#0284c7', 0.05, 0.9, accent, 0.5),
    );
    glass.rotation.x = Math.PI / 2;
    glass.position.set(0, 0.25, 0.09);
    group.add(tripodBase, tripodPole, body, lens, glass);
  } else {
    const clip = new THREE.Mesh(roundedBox(0.042, 0.02, 0.042, 0.005), mat('#18181b', 0.55, 0.3));
    clip.position.y = 0.01;
    const bar = new THREE.Mesh(roundedBox(0.094, 0.034, 0.034, 0.008), mat(primary, 0.35, 0.3));
    bar.position.y = 0.035;
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.013, 0.012, 16),
      mat(accent, 0.15, 0.8, accent, 0.55),
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.035, 0.019);
    group.add(clip, bar, lens);
  }

  tagSlot(group, 'camera');
  return group;
}

export function buildHeadsetModel(item: CatalogItem | undefined): THREE.Group {
  const group = new THREE.Group();
  const primary = item?.visual.primaryColor ?? '#18181b';
  const accent = item?.visual.accentColor ?? '#38bdf8';

  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.014, 16), mat('#0f172a', 0.4, 0.5));
  standBase.position.y = 0.007;
  const standPost = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 12), mat('#334155', 0.3, 0.7));
  standPost.position.y = 0.125;

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 10, 18, Math.PI), mat(primary, 0.4, 0.2));
  band.position.y = 0.18;
  const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.026, 16), mat(primary, 0.45, 0.2));
  cupL.rotation.z = Math.PI / 2;
  cupL.position.set(-0.072, 0.15, 0);
  const cupR = cupL.clone();
  cupR.position.x = 0.072;

  const ringL = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 8, 16), mat(accent, 0.3, 0.4));
  ringL.rotation.y = Math.PI / 2;
  ringL.position.set(-0.086, 0.15, 0);
  const ringR = ringL.clone();
  ringR.position.x = 0.086;

  group.add(standBase, standPost, band, cupL, cupR, ringL, ringR);
  tagSlot(group, 'headset');
  return group;
}

export function buildSpeakersModel(item: CatalogItem | undefined): THREE.Group {
  const group = new THREE.Group();
  const primary = item?.visual.primaryColor ?? '#18181b';
  const accent = item?.visual.accentColor ?? '#f8fafc';
  const scale = item?.visual.sizeScale ?? 1.0;

  const makeBox = (x: number) => {
    const spk = new THREE.Group();
    const cab = new THREE.Mesh(
      roundedBox(0.125 * scale, 0.195 * scale, 0.135 * scale, 0.014),
      mat(primary, 0.42, 0.25),
    );
    cab.position.y = 0.098 * scale;
    const woofer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038 * scale, 0.038 * scale, 0.01, 16),
      mat(accent, 0.35, 0.3),
    );
    woofer.rotation.x = Math.PI / 2;
    woofer.position.set(0, 0.068 * scale, 0.068 * scale);
    const tweeter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018 * scale, 0.018 * scale, 0.01, 14),
      mat('#334155', 0.3, 0.6),
    );
    tweeter.rotation.x = Math.PI / 2;
    tweeter.position.set(0, 0.145 * scale, 0.068 * scale);
    spk.add(cab, woofer, tweeter);
    spk.position.x = x;
    return spk;
  };

  group.add(makeBox(-0.58), makeBox(0.58));
  tagSlot(group, 'speakers');
  return group;
}

export function buildStudioLightsModel(item: CatalogItem | undefined): THREE.Group {
  const group = new THREE.Group();
  const primary = item?.visual.primaryColor ?? '#18181b';
  const accent = item?.visual.accentColor ?? '#fef3c7';
  const variant = item?.visual.variant ?? 'lamp';

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.018, 16), mat('#0f172a', 0.45, 0.5));
  base.position.y = 0.009;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.5, 12), mat('#334155', 0.35, 0.7));
  pole.position.y = 0.25;
  group.add(base, pole);

  if (variant === 'ring' || variant === 'lamp') {
    // Signature warm glowing Ring Light halo!
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.02, 12, 28),
      mat(accent, 0.15, 0.05, accent, 2.2),
    );
    ring.position.y = 0.58;
    group.add(ring);
  } else if (variant === 'keylight' || variant === 'dual_keylight' || variant === 'panel_small') {
    const panel = new THREE.Mesh(roundedBox(0.25, 0.17, 0.026, 0.01), mat(primary, 0.4, 0.4));
    panel.position.set(0, 0.55, 0);
    panel.rotation.x = 0.2;
    const diffuser = new THREE.Mesh(
      new THREE.PlaneGeometry(0.21, 0.13),
      mat('#ffffff', 0.1, 0.0, accent, 2.1),
    );
    diffuser.position.set(0, 0.55, 0.016);
    diffuser.rotation.x = 0.2;
    group.add(panel, diffuser);
  } else {
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.11, 14), mat(primary, 0.45, 0.4));
    shade.position.set(0.05, 0.48, 0.04);
    shade.rotation.z = -0.6;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.034, 12, 12),
      mat(accent, 0.1, 0, accent, 1.9),
    );
    bulb.position.set(0.08, 0.44, 0.05);
    group.add(shade, bulb);
  }

  tagSlot(group, 'lights');
  return group;
}

export function buildChairModel(item: CatalogItem | undefined): THREE.Group {
  const group = new THREE.Group();
  const primary = item?.visual.primaryColor ?? '#1e293b';
  const accent = item?.visual.accentColor ?? '#38bdf8';
  const variant = item?.visual.variant ?? 'wood';

  if (variant === 'wood') {
    // Cozy rounded studio swivel/wooden chair with soft cushion
    const woodMat = mat(primary, 0.62, 0.05);
    const cushionMat = mat('#334155', 0.78, 0.05);
    const seat = new THREE.Mesh(roundedBox(0.46, 0.055, 0.46, 0.018), woodMat);
    seat.position.y = 0.45;
    const pad = new THREE.Mesh(roundedBox(0.4, 0.035, 0.4, 0.014), cushionMat);
    pad.position.y = 0.485;
    const back = new THREE.Mesh(roundedBox(0.44, 0.44, 0.055, 0.018), woodMat);
    back.position.set(0, 0.7, 0.2);
    group.add(seat, pad, back);

    [
      [-0.18, 0.22, -0.18],
      [0.18, 0.22, -0.18],
      [-0.18, 0.22, 0.18],
      [0.18, 0.22, 0.18],
    ].forEach(([lx, ly, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.44, 10), woodMat);
      leg.position.set(lx, ly, lz);
      group.add(leg);
    });
  } else {
    // Plush contoured gaming/creator chair with cyan/accent bolsters & 5-star caster base
    const seatMat = mat(primary, 0.5, 0.14);
    const accMat = mat(accent, 0.38, 0.28);
    const metalMat = mat('#18181b', 0.3, 0.75);

    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 5;
      const spoke = new THREE.Mesh(roundedBox(0.042, 0.032, 0.28, 0.01), metalMat);
      spoke.position.set(Math.sin(angle) * 0.14, 0.05, Math.cos(angle) * 0.14);
      spoke.rotation.y = angle;
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.024, 12), metalMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(Math.sin(angle) * 0.26, 0.025, Math.cos(angle) * 0.26);
      group.add(spoke, wheel);
    }

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.36, 14), metalMat);
    stem.position.y = 0.23;
    const seat = new THREE.Mesh(roundedBox(0.52, 0.095, 0.5, 0.026), seatMat);
    seat.position.y = 0.44;

    const backrestH = variant.includes('racing') || variant.includes('ergo') ? 0.72 : 0.54;
    const back = new THREE.Mesh(roundedBox(0.46, backrestH, 0.105, 0.032), seatMat);
    back.position.set(0, 0.48 + backrestH / 2, 0.21);
    back.rotation.x = 0.08;

    // Accent racing side bolsters / stripe
    const stripe = new THREE.Mesh(roundedBox(0.22, backrestH * 0.78, 0.112, 0.024), accMat);
    stripe.position.copy(back.position);
    stripe.rotation.copy(back.rotation);

    const headrest = new THREE.Mesh(roundedBox(0.28, 0.14, 0.11, 0.03), accMat);
    headrest.position.set(0, 0.48 + backrestH - 0.04, 0.19);
    headrest.rotation.x = 0.08;

    const armL = new THREE.Mesh(roundedBox(0.055, 0.045, 0.28, 0.016), metalMat);
    armL.position.set(-0.28, 0.62, 0.02);
    const armPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 10), metalMat);
    armPostL.position.set(-0.28, 0.52, 0.02);
    const armR = armL.clone();
    armR.position.x = 0.28;
    const armPostR = armPostL.clone();
    armPostR.position.x = 0.28;

    group.add(stem, seat, back, stripe, headrest, armL, armPostL, armR, armPostR);
  }

  tagSlot(group, 'chair');
  return group;
}

export function buildDecorModel(item: CatalogItem | undefined): THREE.Group {
  const group = new THREE.Group();
  if (!item) return group;
  const variant = item.visual.variant;

  if (variant === 'plant') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.16, 14), mat('#c8683a', 0.68, 0.04));
    pot.position.y = 0.08;
    const cactus = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.14, 6, 12), mat('#2e8b47', 0.68, 0.05));
    cactus.position.y = 0.23;
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.07, 6, 10), mat('#3ca358', 0.68, 0.05));
    arm.position.set(0.06, 0.24, 0);
    arm.rotation.z = -0.6;
    group.add(pot, cactus, arm);
  } else if (variant.startsWith('plaque_')) {
    const tex = createPlaqueTexture(variant);
    const plaque = new THREE.Mesh(
      roundedBox(0.54, 0.4, 0.032, 0.01),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.22, metalness: 0.82 }),
    );
    group.add(plaque);
  } else if (variant === 'nanoleaf') {
    const hexColors = ['#06b6d4', '#ec4899', '#f59e0b', '#38bdf8', '#a855f7'];
    for (let i = 0; i < 5; i++) {
      const hex = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.025, 6),
        mat(hexColors[i], 0.2, 0.1, hexColors[i], 1.5),
      );
      hex.rotation.x = Math.PI / 2;
      hex.position.set((i % 3) * 0.24 - 0.24, Math.floor(i / 3) * 0.22, 0);
      group.add(hex);
    }
  } else if (variant === 'neon_sign') {
    const backing = new THREE.Mesh(roundedBox(0.66, 0.3, 0.02, 0.01), mat('#09090b', 0.6, 0.3));
    const tube = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.015, 10, 22),
      mat('#22d3ee', 0.1, 0, '#22d3ee', 2.0),
    );
    tube.position.z = 0.02;
    group.add(backing, tube);
  } else if (variant === 'monstera') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.2, 16), mat('#c8683a', 0.62, 0.04));
    pot.position.y = 0.1;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.22, 10), mat('#15803d', 0.65, 0.05));
    stem.position.y = 0.26;
    group.add(pot, stem);
    const leafMat = mat('#2ea04b', 0.55, 0.05);
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI * 2) / 6;
      const leaf = new THREE.Mesh(roundedBox(0.16, 0.018, 0.12, 0.008), leafMat);
      leaf.position.set(Math.cos(angle) * 0.12, 0.34 + (i % 2) * 0.08, Math.sin(angle) * 0.12);
      leaf.rotation.y = -angle;
      leaf.rotation.z = 0.38;
      group.add(leaf);
    }
  } else if (variant === 'couch') {
    const fabricMat = mat(item.visual.primaryColor || '#334155', 0.85, 0.05);
    const cushionMat = mat(item.visual.accentColor || '#64748b', 0.8, 0.05);
    const base = new THREE.Mesh(roundedBox(0.72, 0.14, 0.34, 0.025), fabricMat);
    base.position.y = 0.09;
    const back = new THREE.Mesh(roundedBox(0.72, 0.28, 0.1, 0.025), fabricMat);
    back.position.set(0, 0.24, -0.12);
    const armL = new THREE.Mesh(roundedBox(0.09, 0.2, 0.34, 0.025), fabricMat);
    armL.position.set(-0.32, 0.18, 0);
    const armR = armL.clone();
    armR.position.x = 0.32;
    const c1 = new THREE.Mesh(roundedBox(0.24, 0.06, 0.24, 0.02), cushionMat);
    c1.position.set(-0.14, 0.18, 0.02);
    const c2 = c1.clone();
    c2.position.x = 0.14;
    group.add(base, back, armL, armR, c1, c2);
  } else if (variant === 'figurines') {
    const shelf = new THREE.Mesh(roundedBox(0.56, 0.035, 0.18, 0.008), mat('#7c4a2d', 0.55, 0.1));
    const fig1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16, 12), mat(item.visual.accentColor || '#f59e0b', 0.3, 0.6));
    fig1.position.set(-0.14, 0.1, 0);
    const fig2 = new THREE.Mesh(roundedBox(0.08, 0.18, 0.07, 0.012), mat('#38bdf8', 0.35, 0.35));
    fig2.position.set(0.02, 0.11, 0);
    const fig3 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 14), mat('#ec4899', 0.35, 0.35));
    fig3.position.set(0.16, 0.09, 0);
    group.add(shelf, fig1, fig2, fig3);
  } else {
    const frame = new THREE.Mesh(roundedBox(0.55, 0.72, 0.025, 0.008), mat('#0f172a', 0.4, 0.4));
    const art = new THREE.Mesh(roundedBox(0.47, 0.64, 0.03, 0.006), mat(item.visual.primaryColor, 0.5, 0.2));
    const stripe = new THREE.Mesh(roundedBox(0.32, 0.12, 0.034, 0.004), mat(item.visual.accentColor, 0.4, 0.3));
    group.add(frame, art, stripe);
  }

  tagSlot(group, 'decor');
  return group;
}

export interface PlayerRig {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
}

/**
 * Stylized soft-rounded creator character (purple hoodie, sculpted brown hair, sneakers).
 */
export function buildPlayerCharacter(): PlayerRig {
  const root = new THREE.Group();

  const skinMat = mat('#eab899', 0.62, 0.03);
  const hoodieMat = mat('#6d28d9', 0.72, 0.04); // Cozy purple hoodie from reference
  const hoodieTrimMat = mat('#5b21b6', 0.75, 0.04);
  const pantsMat = mat('#1e293b', 0.82, 0.05);
  const shoeMat = mat('#4c1d95', 0.55, 0.1);
  const soleMat = mat('#f8fafc', 0.6, 0.05);
  const hairMat = mat('#6b3e26', 0.68, 0.04); // Warm chestnut brown hair

  const torso = new THREE.Group();
  torso.position.y = 0.9;
  const chest = new THREE.Mesh(roundedBox(0.42, 0.52, 0.24, 0.065), hoodieMat);
  const hood = new THREE.Mesh(roundedBox(0.3, 0.14, 0.22, 0.05), hoodieTrimMat);
  hood.position.set(0, 0.22, -0.06);
  hood.rotation.x = -0.25;
  torso.add(chest, hood);
  root.add(torso);

  // Sculpted rounded Head & Swept Hair
  const head = new THREE.Group();
  head.position.set(0, 1.36, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 16), skinMat);
  skull.scale.set(1, 1.06, 0.96);

  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.168, 16, 14), hairMat);
  hairCrown.scale.set(1.03, 0.72, 1.06);
  hairCrown.position.set(0, 0.075, -0.02);

  // Swept front quiff matching the character's stylized hair
  const quiff = new THREE.Mesh(roundedBox(0.18, 0.11, 0.14, 0.04), hairMat);
  quiff.position.set(0.02, 0.14, 0.06);
  quiff.rotation.x = 0.28;
  quiff.rotation.z = -0.15;

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), mat('#1c1917', 0.3, 0.1));
  eyeL.position.set(-0.055, 0.015, 0.145);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.055;

  head.add(skull, hairCrown, quiff, eyeL, eyeR);
  root.add(head);

  // Soft Capsule Arms
  const makeArm = (x: number) => {
    const arm = new THREE.Group();
    arm.position.set(x, 1.12, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.26, 6, 12), hoodieMat);
    sleeve.position.y = -0.16;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), skinMat);
    hand.position.y = -0.36;
    arm.add(sleeve, hand);
    return arm;
  };
  const leftArm = makeArm(-0.27);
  const rightArm = makeArm(0.27);
  root.add(leftArm, rightArm);

  // Soft Capsule Legs & Sneakers
  const makeLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.63, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.38, 6, 12), pantsMat);
    thigh.position.y = -0.25;
    const shoe = new THREE.Mesh(roundedBox(0.15, 0.09, 0.24, 0.035), shoeMat);
    shoe.position.set(0, -0.54, 0.03);
    const sole = new THREE.Mesh(roundedBox(0.156, 0.025, 0.246, 0.01), soleMat);
    sole.position.set(0, -0.585, 0.03);
    leg.add(thigh, shoe, sole);
    return leg;
  };
  const leftLeg = makeLeg(-0.105);
  const rightLeg = makeLeg(0.105);
  root.add(leftLeg, rightLeg);

  root.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  return { root, leftArm, rightArm, leftLeg, rightLeg, head, torso };
}

export interface DeliveryBoxRig {
  root: THREE.Group;
  leftFlap: THREE.Group;
  rightFlap: THREE.Group;
}

export function buildDeliveryBoxModel(orderId: string, maxAnisotropy: number): DeliveryBoxRig {
  const root = new THREE.Group();
  const boxTex = createBoxTexture(maxAnisotropy);
  const cardMat = new THREE.MeshStandardMaterial({ map: boxTex, roughness: 0.78, metalness: 0.04 });

  const body = new THREE.Mesh(roundedBox(0.5, 0.38, 0.5, 0.01), cardMat);
  body.position.y = 0.19;
  root.add(body);

  // Subtle white packing paper inside top
  const paper = new THREE.Mesh(
    roundedBox(0.42, 0.04, 0.42, 0.015),
    mat('#f8fafc', 0.9, 0.02),
  );
  paper.position.y = 0.37;
  root.add(paper);

  const leftFlap = new THREE.Group();
  leftFlap.position.set(-0.25, 0.38, 0);
  const flapMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.48), cardMat);
  flapMeshL.position.x = 0.12;
  leftFlap.add(flapMeshL);
  leftFlap.rotation.z = 0.42;

  const rightFlap = new THREE.Group();
  rightFlap.position.set(0.25, 0.38, 0);
  const flapMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.48), cardMat);
  flapMeshR.position.x = -0.12;
  rightFlap.add(flapMeshR);
  rightFlap.rotation.z = -0.42;

  root.add(leftFlap, rightFlap);
  root.traverse((c) => {
    c.userData.orderId = orderId;
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });

  return { root, leftFlap, rightFlap };
}

export function buildDeskModel(item: CatalogItem | undefined, studioLevel: 1 | 2 | 3): THREE.Group {
  const group = new THREE.Group();
  const variant = item?.visual.variant ?? 'wood_basic';
  // Warm mahogany/walnut wood default matching the cozy studio aesthetic
  const primary = item?.visual.primaryColor ?? (studioLevel === 1 ? '#8c4a27' : '#27272a');
  const accent = item?.visual.accentColor ?? '#3b2416';
  const hasRgb = item?.visual.hasRgb ?? false;

  const deskW = variant === 'creator_wide' || variant === 'walnut_dual' ? 2.75 : variant === 'l_shape' ? 2.68 : 2.52;
  const deskD = variant === 'creator_wide' ? 1.04 : 0.96;

  const topMat = mat(
    primary,
    variant.includes('wood') || variant.includes('walnut') ? 0.46 : 0.36,
    variant.includes('rgb') ? 0.32 : 0.08,
  );
  const pedestalMat = mat(primary, 0.5, 0.08);
  const handleMat = mat('#cbd5e1', 0.25, 0.85);
  const legMat = mat(accent, 0.42, 0.5);

  // Soft-beveled tabletop
  const top = new THREE.Mesh(roundedBox(deskW, 0.06, deskD, 0.018), topMat);
  top.position.y = 0.74;
  group.add(top);

  // Warm wooden drawer pedestal on left side (3 drawers + metallic handles)
  const leftPedestal = new THREE.Mesh(roundedBox(0.46, 0.69, deskD - 0.1, 0.015), pedestalMat);
  leftPedestal.position.set(-deskW / 2 + 0.26, 0.355, 0);
  group.add(leftPedestal);
  for (let d = 0; d < 3; d++) {
    const face = new THREE.Mesh(roundedBox(0.4, 0.17, 0.024, 0.006), pedestalMat);
    face.position.set(-deskW / 2 + 0.26, 0.16 + d * 0.2, (deskD - 0.1) / 2 + 0.008);
    const handle = new THREE.Mesh(roundedBox(0.11, 0.016, 0.018, 0.004), handleMat);
    handle.position.set(-deskW / 2 + 0.26, 0.16 + d * 0.2, (deskD - 0.1) / 2 + 0.025);
    group.add(face, handle);
  }

  // Right-side L-wing or drawer pedestal
  if (variant === 'l_shape' || variant === 'creator_wide' || variant === 'walnut_dual') {
    const wing = new THREE.Mesh(roundedBox(0.86, 0.06, 1.06, 0.018), topMat);
    wing.position.set(deskW / 2 - 0.43, 0.74, deskD / 2 + 0.48);
    group.add(wing);

    const rightPedestal = new THREE.Mesh(roundedBox(0.52, 0.69, 0.66, 0.015), pedestalMat);
    rightPedestal.position.set(deskW / 2 - 0.32, 0.355, deskD / 2 + 0.64);
    group.add(rightPedestal);

    for (let d = 0; d < 2; d++) {
      const face = new THREE.Mesh(roundedBox(0.44, 0.24, 0.024, 0.006), pedestalMat);
      face.position.set(deskW / 2 - 0.32, 0.21 + d * 0.28, deskD / 2 + 0.98);
      const handle = new THREE.Mesh(roundedBox(0.12, 0.016, 0.018, 0.004), handleMat);
      handle.position.set(deskW / 2 - 0.32, 0.21 + d * 0.28, deskD / 2 + 0.996);
      group.add(face, handle);
    }
  } else {
    const rightPedestal = new THREE.Mesh(roundedBox(0.44, 0.69, deskD - 0.1, 0.015), pedestalMat);
    rightPedestal.position.set(deskW / 2 - 0.25, 0.355, 0);
    group.add(rightPedestal);
    for (let d = 0; d < 2; d++) {
      const face = new THREE.Mesh(roundedBox(0.38, 0.24, 0.024, 0.006), pedestalMat);
      face.position.set(deskW / 2 - 0.25, 0.21 + d * 0.28, (deskD - 0.1) / 2 + 0.008);
      const handle = new THREE.Mesh(roundedBox(0.11, 0.016, 0.018, 0.004), handleMat);
      handle.position.set(deskW / 2 - 0.25, 0.21 + d * 0.28, (deskD - 0.1) / 2 + 0.025);
      group.add(face, handle);
    }
  }

  if (variant === 'walnut_dual') {
    const riser = new THREE.Mesh(roundedBox(1.15, 0.03, 0.24, 0.008), mat('#27272a', 0.4, 0.4));
    riser.position.set(-0.05, 0.82, -0.22);
    group.add(riser);
  }

  if (hasRgb) {
    const ledStrip = new THREE.Mesh(
      new THREE.BoxGeometry(deskW - 0.12, 0.02, 0.02),
      mat(accent, 0.2, 0.2, accent, 1.5),
    );
    ledStrip.position.set(0, 0.74, -deskD / 2 + 0.01);
    group.add(ledStrip);
  }

  // Rear support panel / legs
  const backModesty = new THREE.Mesh(roundedBox(deskW - 0.95, 0.42, 0.03, 0.006), legMat);
  backModesty.position.set(0, 0.5, -deskD / 2 + 0.08);
  group.add(backModesty);

  tagSlot(group, 'desk');
  return group;
}

export function buildGreenScreenModel(item: CatalogItem | undefined): THREE.Group {
  const group = new THREE.Group();
  if (!item) return group;
  const variant = item.visual.variant;
  const greenMat = mat(item.visual.primaryColor || '#16a34a', 0.85, 0.02);
  const frameMat = mat(item.visual.accentColor || '#18181b', 0.4, 0.6);

  if (variant === 'gs_disc') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 24), greenMat);
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 1.1;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.1, 8), frameMat);
    pole.position.y = 0.55;
    group.add(pole, disc);
  } else if (variant === 'gs_wall') {
    const housing = new THREE.Mesh(roundedBox(2.4, 0.1, 0.12, 0.016), frameMat);
    housing.position.y = 2.45;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.35, 0.03), greenMat);
    cloth.position.y = 1.25;
    group.add(housing, cloth);
  } else {
    const base = new THREE.Mesh(roundedBox(1.5, 0.08, 0.18, 0.014), frameMat);
    base.position.y = 0.04;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.95, 0.03), greenMat);
    screen.position.y = 1.05;
    group.add(base, screen);
  }

  tagSlot(group, 'greenscreen');
  return group;
}

export function buildAccessoryModel(item: CatalogItem | undefined, slot: SlotType): THREE.Group {
  const group = new THREE.Group();
  if (!item) return group;
  const primary = item.visual.primaryColor;
  const accent = item.visual.accentColor;
  const hasRgb = item.visual.hasRgb ?? false;

  if (slot === 'mousepad') {
    const padW = item.tier >= 5 ? 0.86 : 0.74;
    const pad = new THREE.Mesh(roundedBox(padW, 0.006, 0.36, 0.002), mat(primary, 0.88, 0.02));
    pad.position.y = 0.003;
    group.add(pad);
    if (hasRgb) {
      const trim = new THREE.Mesh(
        roundedBox(padW + 0.008, 0.004, 0.368, 0.002),
        mat(accent, 0.25, 0.2, accent, 1.4),
      );
      trim.position.y = 0.001;
      group.add(trim);
    }
  } else if (slot === 'stream_deck') {
    const body = new THREE.Mesh(roundedBox(0.13, 0.04, 0.09, 0.008), mat(primary, 0.4, 0.3));
    body.position.y = 0.025;
    body.rotation.x = 0.38;
    group.add(body);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const key = new THREE.Mesh(
          roundedBox(0.02, 0.008, 0.02, 0.002),
          mat(accent, 0.2, 0.1, accent, 1.2),
        );
        key.position.set(-0.04 + c * 0.027, 0.044 - r * 0.008, -0.015 + r * 0.028);
        key.rotation.x = 0.38;
        group.add(key);
      }
    }
  } else if (slot === 'drawing_tablet') {
    const slate = new THREE.Mesh(roundedBox(0.32, 0.016, 0.21, 0.006), mat(primary, 0.35, 0.35));
    slate.position.y = 0.01;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.26, 0.16),
      mat('#0f172a', 0.18, 0.2, accent, 0.35),
    );
    screen.rotation.x = -Math.PI / 2;
    screen.position.y = 0.019;
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.004, 0.14, 8), mat(accent, 0.4, 0.5));
    pen.rotation.z = Math.PI / 2;
    pen.position.set(0.02, 0.024, 0.09);
    group.add(slate, screen, pen);
  } else if (slot === 'capture_card') {
    const box = new THREE.Mesh(roundedBox(0.11, 0.028, 0.08, 0.006), mat(primary, 0.35, 0.55));
    box.position.y = 0.014;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.008, 0.008),
      mat(accent, 0.2, 0.2, accent, 1.5),
    );
    stripe.position.set(0, 0.02, 0.041);
    group.add(box, stripe);
  } else if (slot === 'teleprompter') {
    const hood = new THREE.Mesh(roundedBox(0.16, 0.12, 0.11, 0.008), mat(primary, 0.5, 0.2));
    hood.position.y = 0.14;
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.1),
      mat('#93c5fd', 0.1, 0.8, accent, 0.35),
    );
    glass.position.set(0, 0.14, 0.056);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.1, 8), mat('#18181b', 0.4, 0.6));
    pole.position.y = 0.05;
    group.add(pole, hood, glass);
  } else if (slot === 'ups') {
    const tower = new THREE.Mesh(roundedBox(0.14, 0.24, 0.32, 0.012), mat(primary, 0.45, 0.3));
    tower.position.y = 0.12;
    const status = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.025, 0.01),
      mat(accent, 0.2, 0.2, accent, 1.5),
    );
    status.position.set(0, 0.19, 0.162);
    group.add(tower, status);
  } else if (slot === 'router') {
    const base = new THREE.Mesh(roundedBox(0.22, 0.036, 0.14, 0.008), mat(primary, 0.4, 0.3));
    base.position.y = 0.018;
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.008, 0.008),
      mat(accent, 0.2, 0.2, accent, 1.5),
    );
    led.position.set(0, 0.022, 0.072);
    group.add(base, led);
    [-0.08, -0.03, 0.03, 0.08].forEach((ax) => {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.13, 8), mat(primary, 0.45, 0.3));
      ant.position.set(ax, 0.095, -0.05);
      ant.rotation.x = -0.15;
      group.add(ant);
    });
  }

  tagSlot(group, slot);
  return group;
}

// --- Cozy Room Diorama Props (matching the reference screenshot) ---

export function buildBookshelfModel(): THREE.Group {
  const group = new THREE.Group();
  const woodMat = mat('#7c4a2d', 0.55, 0.08);

  const back = new THREE.Mesh(roundedBox(0.95, 1.95, 0.04, 0.008), woodMat);
  back.position.set(0, 0.975, -0.16);
  const sideL = new THREE.Mesh(roundedBox(0.05, 1.95, 0.36, 0.008), woodMat);
  sideL.position.set(-0.46, 0.975, 0);
  const sideR = sideL.clone();
  sideR.position.x = 0.46;
  group.add(back, sideL, sideR);

  const bookColors = ['#ef4444', '#38bdf8', '#f59e0b', '#10b981', '#a855f7', '#eab308', '#f97316'];
  for (let s = 0; s < 5; s++) {
    const sy = 0.12 + s * 0.44;
    const shelf = new THREE.Mesh(roundedBox(0.92, 0.04, 0.35, 0.006), woodMat);
    shelf.position.set(0, sy, 0);
    group.add(shelf);

    if (s < 4) {
      for (let b = 0; b < 6; b++) {
        const bh = 0.24 + ((b * 7 + s * 3) % 5) * 0.025;
        const book = new THREE.Mesh(
          roundedBox(0.065, bh, 0.22, 0.006),
          mat(bookColors[(b + s * 2) % bookColors.length], 0.65, 0.05),
        );
        book.position.set(-0.32 + b * 0.11, sy + 0.02 + bh / 2, 0.02);
        group.add(book);
      }
    }
  }

  // Mini terracotta plant on top of bookshelf
  const topPlant = buildTerracottaPlantModel(0.65);
  topPlant.position.set(0, 1.9, 0.02);
  group.add(topPlant);

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return group;
}

export function buildBeanbagModel(): THREE.Group {
  const group = new THREE.Group();
  const bagMat = mat('#a67c58', 0.88, 0.02);
  const seamMat = mat('#8b6242', 0.9, 0.02);

  const base = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 16), bagMat);
  base.scale.set(1.1, 0.68, 1.05);
  base.position.y = 0.26;

  const backRest = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), bagMat);
  backRest.scale.set(1.0, 1.1, 0.85);
  backRest.position.set(-0.08, 0.48, -0.14);

  const indent = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), seamMat);
  indent.scale.set(1, 0.35, 1);
  indent.position.set(0.06, 0.42, 0.08);

  group.add(base, backRest, indent);
  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return group;
}

export function buildTerracottaPlantModel(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const potMat = mat('#c86b3c', 0.68, 0.04);
  const soilMat = mat('#3f2718', 0.95, 0);
  const leafMat1 = mat('#2f8e48', 0.52, 0.04);
  const leafMat2 = mat('#3fa859', 0.48, 0.04);

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.11 * scale, 0.22 * scale, 16), potMat);
  pot.position.y = 0.11 * scale;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.175 * scale, 0.165 * scale, 0.04 * scale, 16), potMat);
  rim.position.y = 0.21 * scale;
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * scale, 0.15 * scale, 0.02 * scale, 14), soilMat);
  soil.position.y = 0.22 * scale;
  group.add(pot, rim, soil);

  for (let i = 0; i < 7; i++) {
    const angle = (i * Math.PI * 2) / 7;
    const leaf = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048 * scale, 0.16 * scale, 4, 10),
      i % 2 === 0 ? leafMat1 : leafMat2,
    );
    leaf.scale.set(1.1, 1, 0.38);
    leaf.position.set(
      Math.cos(angle) * 0.08 * scale,
      (0.32 + (i % 3) * 0.05) * scale,
      Math.sin(angle) * 0.08 * scale,
    );
    leaf.rotation.y = -angle;
    leaf.rotation.z = 0.48 + (i % 2) * 0.18;
    group.add(leaf);
  }

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return group;
}

export function buildWallFigurineShelfModel(): THREE.Group {
  const group = new THREE.Group();
  const shelfWood = mat('#8c5634', 0.58, 0.06);
  const shelf = new THREE.Mesh(roundedBox(1.55, 0.05, 0.26, 0.01), shelfWood);
  group.add(shelf);

  // Cute stylized blocky pixel sword + 3 gaming figurines
  const blade = new THREE.Mesh(roundedBox(0.06, 0.32, 0.025, 0.005), mat('#38bdf8', 0.25, 0.45, '#22d3ee', 0.35));
  blade.position.set(-0.56, 0.2, 0);
  blade.rotation.z = -0.35;
  const guard = new THREE.Mesh(roundedBox(0.16, 0.035, 0.035, 0.005), mat('#475569', 0.4, 0.5));
  guard.position.set(-0.61, 0.11, 0);
  guard.rotation.z = -0.35;
  group.add(blade, guard);

  const figColors = ['#a855f7', '#2dd4bf', '#d97706'];
  figColors.forEach((col, i) => {
    const fx = -0.2 + i * 0.35;
    const body = new THREE.Mesh(roundedBox(0.11, 0.13, 0.1, 0.018), mat(col, 0.42, 0.12));
    body.position.set(fx, 0.09, 0);
    const head = new THREE.Mesh(roundedBox(0.14, 0.12, 0.12, 0.022), mat(col, 0.42, 0.12));
    head.position.set(fx, 0.21, 0);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.012), mat('#0f172a', 0.3, 0.1));
    eyeL.position.set(fx - 0.03, 0.21, 0.062);
    const eyeR = eyeL.clone();
    eyeR.position.x = fx + 0.03;
    group.add(body, head, eyeL, eyeR);
  });

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return group;
}

export function buildPreviewModel(item: CatalogItem, isSoftwareGl = false): THREE.Group {
  let obj: THREE.Group;
  switch (item.category) {
    case 'case':
      obj = buildPcAssembly(
        {
          case: item.id,
          motherboard: 'mobo_b450_ddr4',
          cpu: 'cpu_i5_2500k',
          ram: 'ram_16gb_ddr4',
          gpu: 'gpu_rtx3060',
          storage: 'storage_ssd_1tb',
          psu_cooling: 'psu_corsair_650w',
          monitor: 'mon_27_2k',
          tv: '',
          camera: 'cam_logi_c920',
          mic: 'mic_fifine_a6v',
          headset: 'head_hyperx_cloud2',
          speakers: 'spk_logi_z200',
          keyboard: 'kb_rk61_rgb',
          mouse: 'mouse_g203',
          mousepad: 'pad_steelseries',
          lights: 'light_ring_10',
          chair: 'chair_office_mesh',
          desk: 'desk_black_minimal',
          greenscreen: '',
          teleprompter: '',
          capture_card: '',
          stream_deck: '',
          drawing_tablet: '',
          ups: '',
          router: 'router_vdsl_25mbps',
          decor: 'decor_cactus',
        },
        true,
        isSoftwareGl,
      ).group;
      break;
    case 'motherboard': {
      obj = new THREE.Group();
      const board = new THREE.Mesh(
        roundedBox(0.32, 0.38, 0.02, 0.006),
        mat(item.visual.primaryColor, 0.45, 0.3),
      );
      const socket = new THREE.Mesh(roundedBox(0.09, 0.09, 0.028, 0.004), mat('#94a3b8', 0.3, 0.75));
      socket.position.set(-0.03, 0.05, 0.01);
      const heatsink = new THREE.Mesh(
        roundedBox(0.045, 0.16, 0.04, 0.006),
        mat(item.visual.accentColor, 0.3, 0.6, item.visual.hasRgb ? item.visual.accentColor : undefined, item.visual.hasRgb ? 1.2 : 0),
      );
      heatsink.position.set(-0.12, 0.07, 0.018);
      obj.add(board, socket, heatsink);
      break;
    }
    case 'cpu': {
      obj = new THREE.Group();
      const pcb = new THREE.Mesh(roundedBox(0.24, 0.24, 0.015, 0.005), mat('#15803d', 0.5, 0.2));
      const ihs = new THREE.Mesh(
        roundedBox(0.18, 0.18, 0.025, 0.006),
        mat('#cbd5e1', 0.25, 0.85),
      );
      ihs.position.z = 0.015;
      const badge = new THREE.Mesh(
        roundedBox(0.1, 0.05, 0.008, 0.002),
        mat(item.visual.primaryColor, 0.3, 0.4, item.visual.accentColor, 0.6),
      );
      badge.position.z = 0.028;
      obj.add(pcb, ihs, badge);
      break;
    }
    case 'ram': {
      obj = new THREE.Group();
      const count = item.stats.stickCount ?? 1;
      for (let i = 0; i < count; i++) {
        const stick = new THREE.Mesh(
          roundedBox(0.024, 0.22, 0.075, 0.004),
          mat(item.visual.primaryColor, 0.35, 0.45),
        );
        stick.position.x = (i - (count - 1) / 2) * 0.045;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.026, 0.222, 0.016),
          mat(item.visual.accentColor, 0.2, 0.3, item.visual.hasRgb ? item.visual.accentColor : undefined, item.visual.hasRgb ? 1.6 : 0),
        );
        bar.position.set(stick.position.x, 0, 0.042);
        obj.add(stick, bar);
      }
      break;
    }
    case 'gpu': {
      obj = new THREE.Group();
      const shroud = new THREE.Mesh(
        roundedBox(0.42, 0.1, 0.16, 0.012),
        mat(item.visual.primaryColor, 0.35, 0.55),
      );
      const fan1 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 16), mat('#0f172a', 0.4, 0.5));
      fan1.rotation.x = Math.PI / 2;
      fan1.position.set(-0.09, 0, 0.08);
      const fan2 = fan1.clone();
      fan2.position.x = 0.09;
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.018, 0.02),
        mat(item.visual.accentColor, 0.2, 0.2, item.visual.hasRgb ? item.visual.accentColor : undefined, item.visual.hasRgb ? 1.5 : 0.3),
      );
      strip.position.set(0, 0.045, 0.082);
      obj.add(shroud, fan1, fan2, strip);
      break;
    }
    case 'storage': {
      obj = new THREE.Group();
      const drive = new THREE.Mesh(roundedBox(0.24, 0.04, 0.34, 0.008), mat(item.visual.primaryColor, 0.35, 0.55));
      const label = new THREE.Mesh(roundedBox(0.18, 0.044, 0.2, 0.004), mat(item.visual.accentColor, 0.5, 0.2));
      obj.add(drive, label);
      break;
    }
    case 'psu_cooling': {
      obj = new THREE.Group();
      const psu = new THREE.Mesh(roundedBox(0.26, 0.16, 0.26, 0.012), mat(item.visual.primaryColor, 0.4, 0.45));
      const grill = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.01, 10, 22), mat(item.visual.accentColor, 0.3, 0.5));
      grill.rotation.x = Math.PI / 2;
      grill.position.y = 0.082;
      obj.add(psu, grill);
      break;
    }
    case 'monitor':
      obj = buildMonitorModel(item, true, 90);
      break;
    case 'tv':
      obj = buildWallTvModel(item, 150000, 3200000);
      break;
    case 'keyboard':
      obj = buildKeyboardModel(item);
      break;
    case 'mouse':
      obj = buildMouseModel(item);
      obj.scale.setScalar(2.4);
      break;
    case 'mic':
      obj = buildMicModel(item);
      break;
    case 'camera':
      obj = buildCameraModel(item);
      obj.scale.setScalar(1.8);
      break;
    case 'headset':
      obj = buildHeadsetModel(item);
      break;
    case 'speakers':
      obj = buildSpeakersModel(item);
      obj.scale.setScalar(0.75);
      break;
    case 'lights':
      obj = buildStudioLightsModel(item);
      break;
    case 'chair':
      obj = buildChairModel(item);
      obj.rotation.y = Math.PI;
      obj.scale.setScalar(0.7);
      break;
    case 'desk':
      obj = buildDeskModel(item, 2);
      obj.scale.setScalar(0.32);
      break;
    case 'greenscreen':
      obj = buildGreenScreenModel(item);
      obj.scale.setScalar(0.38);
      break;
    case 'decor':
      obj = buildDecorModel(item);
      break;
    default:
      obj = buildAccessoryModel(item, item.category);
      obj.scale.setScalar(1.5);
      break;
  }

  const box = new THREE.Box3().setFromObject(obj);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  const maxDim = Math.max(0.2, size.x, size.y, size.z);
  const normScale = 1.15 / maxDim;
  const wrapper = new THREE.Group();
  obj.position.sub(center);
  wrapper.add(obj);
  wrapper.scale.setScalar(normScale);
  return wrapper;
}
