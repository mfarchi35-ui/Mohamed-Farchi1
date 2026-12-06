import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { DeliveryOrder, GameState, SlotType } from '../types/game';
import { getCatalogItem, getStudioLevelInfo } from '../data/catalog';
import { computeSetupMetrics } from './economy';
import { createNeonWallSignTexture, createWoodFloorTexture } from './textures';
import {
  buildAccessoryModel,
  buildBeanbagModel,
  buildBookshelfModel,
  buildCameraModel,
  buildChairModel,
  buildDecorModel,
  buildDeliveryBoxModel,
  buildDeskModel,
  buildGreenScreenModel,
  buildHeadsetModel,
  buildKeyboardModel,
  buildMicModel,
  buildMonitorModel,
  buildMouseModel,
  buildPcAssembly,
  buildPlayerCharacter,
  buildSpeakersModel,
  buildStudioLightsModel,
  buildTerracottaPlantModel,
  buildWallFigurineShelfModel,
  buildWallTvModel,
  type DeliveryBoxRig,
  type PcBuildResult,
  type PlayerRig,
} from './models3d';
import { createConfettiSystem3D, type ConfettiPreset } from './confettiSystem';

export interface StudioSceneCallbacks {
  onSelectSlot: (slot: SlotType) => void;
  onUnboxOrder: (orderId: string) => void;
  onNearbyBoxChange: (orderId: string | null) => void;
  onNearDeskChange: (nearDesk: boolean) => void;
  onHoverHintChange: (hint: { labelAr: string; slot?: SlotType; orderId?: string } | null) => void;
}

export interface StudioSceneController {
  syncState: (state: GameState) => void;
  setMode: (mode: 'title' | 'playing' | 'paused') => void;
  setWorkingAtDesk: (working: boolean) => void;
  setJoystickInput: (dx: number, dz: number) => void;
  focusCameraOnPc: (focus: boolean) => void;
  triggerUnboxAnimation: (orderId: string) => void;
  triggerConfetti: (preset?: ConfettiPreset) => void;
  moveToPositionAndAction: (targetX: number, targetZ: number) => void;
  dispose: () => void;
}

const _vec3 = new THREE.Vector3();
const _targetVec = new THREE.Vector3();
const _mouse = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function createStudioScene(
  container: HTMLElement,
  callbacks: StudioSceneCallbacks,
): StudioSceneController {
  const isSoftwareGl = detectSoftwareGl();

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // Soft deep twilight architectural slate backdrop matching the cozy diorama reference
  scene.background = new THREE.Color('#232735');
  scene.fog = new THREE.FogExp2('#232735', 0.022);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const isPortrait = width / height < 0.8;
  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 65);
  // Three-quarter elevated isometric angle: -Z wall on back-left, +X window on back-right, +Z door on front-right
  const defaultCamPos = new THREE.Vector3(
    isPortrait ? -6.4 : -5.1,
    isPortrait ? 7.2 : 5.45,
    isPortrait ? 7.4 : 5.85,
  );
  const defaultCamTarget = new THREE.Vector3(0.15, 0.78, -0.15);
  camera.position.copy(defaultCamPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.07;
  controls.target.copy(defaultCamTarget);
  controls.minPolarAngle = 0.42;
  controls.maxPolarAngle = 1.16;
  controls.minDistance = 4.2;
  controls.maxDistance = 13.5;
  controls.enablePan = false;

  // --- Warm/Cool Stylized Diorama Lighting Rig ---
  const hemiLight = new THREE.HemisphereLight('#c7dcff', '#4b382e', 0.9);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#ffedd5', 1.55);
  keyLight.position.set(-4.5, 9.2, 5.5);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -6;
  keyLight.shadow.camera.right = 6;
  keyLight.shadow.camera.top = 6;
  keyLight.shadow.camera.bottom = -6;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 24;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  // Window sky bounce fill from back-right (+X)
  const windowFillLight = new THREE.DirectionalLight('#7dd3fc', 0.52);
  windowFillLight.position.set(6, 4.5, -1);
  scene.add(windowFillLight);

  // Cyan neon wall spill & warm desk accent
  const neonGlowLight = new THREE.PointLight('#22d3ee', 1.1, 6.5, 2);
  neonGlowLight.position.set(-1.5, 1.95, -1.85);
  scene.add(neonGlowLight);

  const deskAccentLight = new THREE.PointLight('#fbbf24', 0.75, 5.5, 2);
  deskAccentLight.position.set(0.55, 1.65, -1.2);
  scene.add(deskAccentLight);

  // --- Scene Groups ---
  const roomGroup = new THREE.Group();
  const deskGroup = new THREE.Group();
  const slotsRoot = new THREE.Group();
  const boxesRoot = new THREE.Group();
  const confetti = createConfettiSystem3D(180);
  scene.add(roomGroup, deskGroup, slotsRoot, boxesRoot, confetti.mesh);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const woodTex = createWoodFloorTexture(maxAniso);

  let windowSkyMat: THREE.MeshBasicMaterial | null = null;
  let neonSignChannelName = '';
  let currentStudioLevel = 0;

  function rebuildRoom(studioLevel: 1 | 2 | 3, channelName: string) {
    if (currentStudioLevel === studioLevel && neonSignChannelName === channelName) return;
    currentStudioLevel = studioLevel;
    neonSignChannelName = channelName;
    roomGroup.clear();
    deskGroup.clear();

    const info = getStudioLevelInfo(studioLevel);
    const rw = info.roomWidth;
    const rd = info.roomDepth;
    const wallH = 3.15;
    const wallThick = 0.18;

    // 1. Exterior Architectural Apartment Building Block beneath & framing the cutaway room
    const extSlateMat = new THREE.MeshStandardMaterial({ color: '#454959', roughness: 0.85, metalness: 0.05 });
    const extLedgeMat = new THREE.MeshStandardMaterial({ color: '#585d70', roughness: 0.78, metalness: 0.06 });

    const buildingPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(rw + 2.2, 1.35, rd + 2.2),
      extSlateMat,
    );
    buildingPlinth.position.set(0.25, -0.7, 0.25);
    buildingPlinth.receiveShadow = true;
    roomGroup.add(buildingPlinth);

    const ledgeTrim = new THREE.Mesh(
      new THREE.BoxGeometry(rw + 2.38, 0.14, rd + 2.38),
      extLedgeMat,
    );
    ledgeTrim.position.set(0.25, -0.075, 0.25);
    ledgeTrim.receiveShadow = true;
    roomGroup.add(ledgeTrim);

    // Subtle exterior apartment facade wings & lower facade window for diorama framing
    const outerRearSlab = new THREE.Mesh(new THREE.BoxGeometry(rw + 2.2, wallH + 0.35, 0.45), extSlateMat);
    outerRearSlab.position.set(0.25, (wallH + 0.35) / 2 - 0.1, -rd / 2 - 0.4);
    outerRearSlab.receiveShadow = true;
    const outerRightSlab = new THREE.Mesh(new THREE.BoxGeometry(0.45, wallH + 0.35, rd + 2.2), extSlateMat);
    outerRightSlab.position.set(rw / 2 + 0.4, (wallH + 0.35) / 2 - 0.1, 0.25);
    outerRightSlab.receiveShadow = true;
    roomGroup.add(outerRearSlab, outerRightSlab);

    // Lower exterior building window detail on front-right plinth
    const extWinFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.85), extLedgeMat);
    extWinFrame.position.set(rw / 2 + 1.12, -0.58, 0.9);
    const extWinGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.56),
      new THREE.MeshBasicMaterial({ color: '#2b3245' }),
    );
    extWinGlass.rotation.y = Math.PI / 2;
    extWinGlass.position.set(rw / 2 + 1.155, -0.58, 0.9);
    roomGroup.add(extWinFrame, extWinGlass);

    // 2. Warm Honey-Walnut Hardwood Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(rw, rd),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: woodTex.map,
        bumpMap: woodTex.bumpMap,
        bumpScale: 0.016,
        roughness: 0.56,
        metalness: 0.06,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    roomGroup.add(floor);

    // 3. Plaster Cutaway Walls + Crisp Light-Grey Architectural Wall Caps & Baseboard
    const wallColor = studioLevel === 1 ? '#70778e' : studioLevel === 2 ? '#606880' : '#525b73';
    const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.82, metalness: 0.04 });
    const wallCapMat = new THREE.MeshStandardMaterial({ color: '#d8dde8', roughness: 0.55, metalness: 0.05 });
    const baseboardMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.6 });

    // Back-Left Wall (-Z)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(rw + wallThick, wallH, wallThick), wallMat);
    backWall.position.set(0, wallH / 2, -rd / 2 - wallThick / 2);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    const backCap = new THREE.Mesh(new THREE.BoxGeometry(rw + wallThick + 0.02, 0.06, wallThick + 0.02), wallCapMat);
    backCap.position.set(0, wallH + 0.03, -rd / 2 - wallThick / 2);
    const backBaseboard = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.11, 0.03), baseboardMat);
    backBaseboard.position.set(0, 0.055, -rd / 2 + 0.015);
    roomGroup.add(backWall, backCap, backBaseboard);

    // Back-Right Wall (+X)
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, rd + wallThick), wallMat);
    rightWall.position.set(rw / 2 + wallThick / 2, wallH / 2, 0);
    rightWall.receiveShadow = true;
    rightWall.castShadow = true;
    const rightCap = new THREE.Mesh(new THREE.BoxGeometry(wallThick + 0.02, 0.06, rd + wallThick + 0.02), wallCapMat);
    rightCap.position.set(rw / 2 + wallThick / 2, wallH + 0.03, 0);
    const rightBaseboard = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, rd), baseboardMat);
    rightBaseboard.position.set(rw / 2 - 0.015, 0.055, 0);
    roomGroup.add(rightWall, rightCap, rightBaseboard);

    // Front-Right Cutaway Door Wall (+Z right segment)
    const frontWallLen = rw * 0.44;
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(frontWallLen, wallH * 0.88, wallThick), wallMat);
    frontWall.position.set(rw / 2 - frontWallLen / 2 + wallThick * 0.5, (wallH * 0.88) / 2, rd / 2 + wallThick / 2);
    frontWall.receiveShadow = true;
    frontWall.castShadow = true;
    const frontCap = new THREE.Mesh(new THREE.BoxGeometry(frontWallLen + 0.02, 0.06, wallThick + 0.02), wallCapMat);
    frontCap.position.set(rw / 2 - frontWallLen / 2 + wallThick * 0.5, wallH * 0.88 + 0.03, rd / 2 + wallThick / 2);
    roomGroup.add(frontWall, frontCap);

    // White Paneled Interior Door on Front-Right Wall
    const doorX = rw / 2 - frontWallLen * 0.48;
    const doorZ = rd / 2 - 0.01;
    const whiteDoorMat = new THREE.MeshStandardMaterial({ color: '#eef2f7', roughness: 0.5, metalness: 0.05 });
    const whiteTrimMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.22, 0.08), whiteTrimMat);
    doorFrame.position.set(doorX, 1.11, doorZ);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.1, 0.045), whiteDoorMat);
    doorLeaf.position.set(doorX, 1.05, doorZ - 0.01);
    const upperPanel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.72, 0.025), whiteTrimMat);
    upperPanel.position.set(doorX, 1.54, doorZ - 0.03);
    const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.76, 0.025), whiteTrimMat);
    lowerPanel.position.set(doorX, 0.64, doorZ - 0.03);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.2 }),
    );
    knob.position.set(doorX - 0.34, 1.04, doorZ - 0.055);
    roomGroup.add(doorFrame, doorLeaf, upperPanel, lowerPanel, knob);

    // 4. White-Framed Sky Window with 3D Clouds on Back-Right Wall (+X)
    const winZ = -0.18;
    const winY = 1.88;
    const winX = rw / 2 - 0.02;
    const winFrameOuter = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.38, 1.68), whiteTrimMat);
    winFrameOuter.position.set(winX, winY, winZ);
    const winMullion = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.3, 0.06), whiteTrimMat);
    winMullion.position.set(winX, winY, winZ);
    roomGroup.add(winFrameOuter, winMullion);

    windowSkyMat = new THREE.MeshBasicMaterial({ color: '#7cc6fe' });
    const winSkyPane = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.2), windowSkyMat);
    winSkyPane.rotation.y = -Math.PI / 2;
    winSkyPane.position.set(winX - 0.04, winY, winZ);
    roomGroup.add(winSkyPane);

    // Cute puffy white clouds inside the window
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    [
      [winZ - 0.36, winY - 0.08, 0.14],
      [winZ - 0.25, winY - 0.02, 0.17],
      [winZ - 0.15, winY - 0.09, 0.12],
      [winZ + 0.28, winY + 0.08, 0.13],
      [winZ + 0.38, winY + 0.12, 0.16],
      [winZ + 0.48, winY + 0.06, 0.12],
    ].forEach(([cz, cy, cr]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(cr, 10, 10), cloudMat);
      puff.scale.set(0.35, 0.85, 1.1);
      puff.position.set(winX - 0.055, cy, cz);
      roomGroup.add(puff);
    });

    // 5. Glowing Cyan Script Neon Sign on Back-Left Wall (-Z, left of monitors)
    const neonTex = createNeonWallSignTexture(channelName || 'Studio');
    const neonPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 0.52),
      new THREE.MeshBasicMaterial({
        map: neonTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    neonPlane.position.set(-rw * 0.29, 2.08, -rd / 2 + 0.03);
    roomGroup.add(neonPlane);

    // 6. Floating Wooden Figurine & Pixel Sword Shelf above the Monitors
    const wallShelf = buildWallFigurineShelfModel();
    wallShelf.position.set(0.05, 1.72, -rd / 2 + 0.14);
    roomGroup.add(wallShelf);

    // 7. Cozy Corner Props: Bookshelf, Tan Beanbag, Potted Terracotta Plants
    const bookshelf = buildBookshelfModel();
    bookshelf.position.set(rw / 2 - 0.56, 0, -rd / 2 + 0.24);
    roomGroup.add(bookshelf);

    const beanbag = buildBeanbagModel();
    beanbag.position.set(rw / 2 - 0.62, 0, -0.58);
    beanbag.rotation.y = -0.8;
    roomGroup.add(beanbag);

    const plantCorner = buildTerracottaPlantModel(0.95);
    plantCorner.position.set(rw / 2 - 0.42, 0, 0.48);
    roomGroup.add(plantCorner);

    const plantDoor = buildTerracottaPlantModel(0.8);
    plantDoor.position.set(doorX - 0.72, 0, rd / 2 - 0.34);
    roomGroup.add(plantDoor);

    // Level 2+: Acoustic panels + Second Editing Desk at Level 3
    if (studioLevel >= 2) {
      const foamMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.92 });
      for (let i = 0; i < 4; i++) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.04), foamMat);
        panel.position.set(-rw * 0.36 + (i % 2) * 0.42, 1.05 + Math.floor(i / 2) * 0.42, -rd / 2 + 0.025);
        roomGroup.add(panel);
      }
    }

    if (info.hasSecondDesk) {
      const secondDesk = buildDeskModel(undefined, studioLevel);
      secondDesk.scale.set(0.62, 1, 0.78);
      secondDesk.position.set(-rw / 2 + 0.65, 0, 1.05);
      secondDesk.rotation.y = Math.PI / 2;
      deskGroup.add(secondDesk);

      const secMon = buildMonitorModel(getCatalogItem('mon_27_2k'), true, 88);
      secMon.position.set(-rw / 2 + 0.55, 0.77, 1.05);
      secMon.rotation.y = Math.PI / 2;
      deskGroup.add(secMon);
    }
  }

  // --- Player Character ---
  const playerRig: PlayerRig = buildPlayerCharacter();
  playerRig.root.position.set(-0.08, -0.12, -0.52);
  playerRig.root.rotation.y = Math.PI;
  scene.add(playerRig.root);

  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.34, 18),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.32, depthWrite: false }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(-0.08, 0.015, -0.52);
  scene.add(contactShadow);

  // --- Slot Management ---
  const slotGroups = new Map<SlotType, THREE.Group>();
  const swapPopTimers = new Map<SlotType, number>();
  let pcBuild: PcBuildResult | null = null;
  let lastEquippedSignature = '';
  let lastSidePanelOpen = false;
  let lastWorking = false;

  function syncDeskSlots(state: GameState) {
    const info = getStudioLevelInfo(state.studioLevel);
    const rd = info.roomDepth;
    const metrics = computeSetupMetrics(state.equipped, state.brokenSlots, state.studioLevel);
    const sig =
      JSON.stringify(state.equipped) +
      '|' +
      state.studioLevel +
      '|' +
      state.subscribers +
      '|' +
      state.channelName;

    if (sig === lastEquippedSignature && lastSidePanelOpen === state.pcSidePanelOpen && lastWorking === isWorkingAtDesk) {
      return;
    }

    if (lastEquippedSignature) {
      const prevEquipped = JSON.parse(lastEquippedSignature.split('|')[0]) as Record<SlotType, string>;
      (Object.keys(state.equipped) as SlotType[]).forEach((slot) => {
        if (prevEquipped[slot] !== state.equipped[slot]) {
          swapPopTimers.set(slot, 1.0);
        }
      });
    }

    lastEquippedSignature = sig;
    lastSidePanelOpen = state.pcSidePanelOpen;
    lastWorking = isWorkingAtDesk;

    slotsRoot.clear();
    slotGroups.clear();

    const addSlotGroup = (slot: SlotType, obj: THREE.Group, x: number, y: number, z: number, rotY = 0) => {
      obj.position.set(x, y, z);
      obj.rotation.y = rotY;
      slotsRoot.add(obj);
      slotGroups.set(slot, obj);
    };

    const deskZ = -rd / 2 + 0.85;
    const deskX = -0.25;

    // 0. Main Desk (along back-left wall)
    const mainDesk = buildDeskModel(getCatalogItem(state.equipped.desk), state.studioLevel);
    addSlotGroup('desk', mainDesk, deskX, 0, deskZ);

    // 1. PC Assembly on left end of desk, angled so both front RGB fans & side glass face camera!
    pcBuild = buildPcAssembly(state.equipped, state.pcSidePanelOpen, isSoftwareGl);
    addSlotGroup('case', pcBuild.group, deskX - 1.02, 0.77, deskZ + 0.04, -1.15);

    // 2. Monitor
    const monItem = getCatalogItem(state.equipped.monitor);
    const monGroup = buildMonitorModel(monItem, isWorkingAtDesk, metrics.videoQualityScore);
    addSlotGroup('monitor', monGroup, deskX - 0.02, 0.77, deskZ - 0.22);

    // 3. Wall TV (if equipped)
    const tvItem = getCatalogItem(state.equipped.tv);
    if (tvItem) {
      const tvGroup = buildWallTvModel(tvItem, state.subscribers, state.totalViews);
      addSlotGroup('tv', tvGroup, 0.95, 2.02, -rd / 2 + 0.06);
    }

    // 4. Mousepad + Keyboard + Mouse
    const padGroup = buildAccessoryModel(getCatalogItem(state.equipped.mousepad), 'mousepad');
    addSlotGroup('mousepad', padGroup, deskX + 0.05, 0.77, deskZ + 0.22);

    const kbGroup = buildKeyboardModel(getCatalogItem(state.equipped.keyboard));
    addSlotGroup('keyboard', kbGroup, deskX - 0.04, 0.776, deskZ + 0.22);

    const mouseGroup = buildMouseModel(getCatalogItem(state.equipped.mouse));
    addSlotGroup('mouse', mouseGroup, deskX + 0.3, 0.776, deskZ + 0.22);

    // 6. Mic
    const micGroup = buildMicModel(getCatalogItem(state.equipped.mic));
    addSlotGroup('mic', micGroup, deskX + 0.56, 0.77, deskZ + 0.05, -0.35);

    // 7. Camera
    const camItem = getCatalogItem(state.equipped.camera);
    const camGroup = buildCameraModel(camItem);
    const isTripodCam = camItem?.visual.variant === 'mirrorless' || camItem?.visual.variant === 'cinema_rig';
    if (isTripodCam) {
      addSlotGroup('camera', camGroup, deskX + 0.42, 0.77, deskZ - 0.18, -0.18);
    } else {
      addSlotGroup('camera', camGroup, deskX - 0.02, 1.22, deskZ - 0.23);
    }

    // 8. Headset
    const headGroup = buildHeadsetModel(getCatalogItem(state.equipped.headset));
    addSlotGroup('headset', headGroup, deskX - 0.68, 0.77, deskZ + 0.24, 0.35);

    // 9. Speakers
    const spkGroup = buildSpeakersModel(getCatalogItem(state.equipped.speakers));
    addSlotGroup('speakers', spkGroup, deskX - 0.02, 0.77, deskZ - 0.18);

    // 10. Studio Lights (glowing ring light / keylight behind right monitor)
    const lightsItem = getCatalogItem(state.equipped.lights);
    const lightGroup = buildStudioLightsModel(lightsItem);
    addSlotGroup('lights', lightGroup, deskX + 0.62, 0.77, deskZ - 0.24, -0.38);
    if (lightsItem?.visual.variant === 'dual_keylight') {
      const lightLeft = buildStudioLightsModel(lightsItem);
      lightLeft.position.set(deskX - 0.66, 0.77, deskZ - 0.24);
      lightLeft.rotation.y = 0.38;
      slotsRoot.add(lightLeft);
    }

    // 11. Chair
    const chairGroup = buildChairModel(getCatalogItem(state.equipped.chair));
    addSlotGroup('chair', chairGroup, deskX - 0.02, 0.01, deskZ + 0.8);

    // 12. Decor
    const decorItem = getCatalogItem(state.equipped.decor);
    if (decorItem) {
      const decorGroup = buildDecorModel(decorItem);
      if (decorItem.visual.variant === 'plant') {
        addSlotGroup('decor', decorGroup, deskX - 0.72, 0.77, deskZ - 0.22);
      } else {
        addSlotGroup('decor', decorGroup, deskX + 0.95, 1.85, -rd / 2 + 0.05);
      }
    }

    // 13. Green Screen & Pro Creator Accessories
    const gsItem = getCatalogItem(state.equipped.greenscreen);
    if (gsItem) {
      addSlotGroup('greenscreen', buildGreenScreenModel(gsItem), -info.roomWidth / 2 + 0.45, 0.01, 0.8, Math.PI / 2.4);
    }

    const sdItem = getCatalogItem(state.equipped.stream_deck);
    if (sdItem) {
      addSlotGroup('stream_deck', buildAccessoryModel(sdItem, 'stream_deck'), deskX - 0.42, 0.77, deskZ + 0.28);
    }

    const tabItem = getCatalogItem(state.equipped.drawing_tablet);
    if (tabItem) {
      addSlotGroup('drawing_tablet', buildAccessoryModel(tabItem, 'drawing_tablet'), deskX + 0.95, 0.77, deskZ + 0.48, -Math.PI / 2);
    }

    const capItem = getCatalogItem(state.equipped.capture_card);
    if (capItem) {
      addSlotGroup('capture_card', buildAccessoryModel(capItem, 'capture_card'), deskX - 0.72, 0.77, deskZ - 0.02);
    }

    const tpItem = getCatalogItem(state.equipped.teleprompter);
    if (tpItem) {
      addSlotGroup('teleprompter', buildAccessoryModel(tpItem, 'teleprompter'), deskX + 0.42, 0.77, deskZ - 0.05, -0.18);
    }

    const upsItem = getCatalogItem(state.equipped.ups);
    if (upsItem) {
      addSlotGroup('ups', buildAccessoryModel(upsItem, 'ups'), deskX - 0.62, 0.01, deskZ + 0.15);
    }

    const routerItem = getCatalogItem(state.equipped.router);
    if (routerItem) {
      addSlotGroup('router', buildAccessoryModel(routerItem, 'router'), deskX + 0.76, 1.74, -rd / 2 + 0.14);
    }
  }

  // --- Delivery Boxes ---
  const boxRigs = new Map<string, { rig: DeliveryBoxRig; order: DeliveryOrder; unboxTimer: number; spawnScale: number }>();

  function syncDeliveryBoxes(orders: DeliveryOrder[]) {
    const delivered = orders.filter((o) => o.status === 'delivered');
    const deliveredIds = new Set(delivered.map((o) => o.id));

    for (const [id, entry] of boxRigs.entries()) {
      if (!deliveredIds.has(id) && entry.unboxTimer <= 0) {
        boxesRoot.remove(entry.rig.root);
        boxRigs.delete(id);
      }
    }

    const info = getStudioLevelInfo((currentStudioLevel || 1) as 1 | 2 | 3);
    delivered.forEach((order, idx) => {
      if (!boxRigs.has(order.id)) {
        const rig = buildDeliveryBoxModel(order.id, maxAniso);
        // Place neatly beside the white door on the front-right wood floor
        const bx = Math.min(info.roomWidth / 2 - 0.65, 1.15 - (idx % 2) * 0.65);
        const bz = Math.min(info.roomDepth / 2 - 0.58, info.roomDepth / 2 - 0.62 - Math.floor(idx / 2) * 0.62);
        rig.root.position.set(bx, 0, bz);
        rig.root.rotation.y = -0.35;
        boxesRoot.add(rig.root);
        boxRigs.set(order.id, { rig, order, unboxTimer: 0, spawnScale: 0.1 });
      }
    });
  }

  // --- Input & Movement ---
  const keysPressed = new Set<string>();
  let joyX = 0;
  let joyZ = 0;
  let isWorkingAtDesk = false;
  let sceneMode: 'title' | 'playing' | 'paused' = 'title';
  let currentState: GameState | null = null;
  let pcFocusMode = false;
  let lastNearbyBoxId: string | null = null;
  let lastNearDesk = false;
  let moveTarget: { x: number; z: number } | null = null;

  const onKeyDown = (e: KeyboardEvent) => {
    if (
      document.activeElement &&
      (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')
    ) {
      return;
    }
    keysPressed.add(e.code);
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      moveTarget = null;
      if (isWorkingAtDesk) {
        isWorkingAtDesk = false;
      }
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keysPressed.delete(e.code);
  };
  const onBlur = () => {
    keysPressed.clear();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  // --- Raycasting ---
  const raycaster = new THREE.Raycaster();
  let pointerDownPos = { x: 0, y: 0 };

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e: PointerEvent) => {
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (dist > 8 || sceneMode !== 'playing') return;

    const rect = renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(_mouse, camera);
    const hits = raycaster.intersectObjects([boxesRoot, slotsRoot], true);
    if (hits.length > 0) {
      const hitObj = hits[0].object;
      if (hitObj.userData.orderId) {
        callbacks.onUnboxOrder(String(hitObj.userData.orderId));
        return;
      }
      if (hitObj.userData.slotType) {
        callbacks.onSelectSlot(hitObj.userData.slotType as SlotType);
        return;
      }
    }
  };

  let lastHoverCheck = 0;
  const onPointerMove = (e: PointerEvent) => {
    if (sceneMode !== 'playing') return;
    const now = performance.now();
    if (now - lastHoverCheck < 70) return;
    lastHoverCheck = now;

    const rect = renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(_mouse, camera);

    const hits = raycaster.intersectObjects([boxesRoot, slotsRoot], true);
    if (hits.length > 0) {
      const obj = hits[0].object;
      if (obj.userData.orderId) {
        renderer.domElement.style.cursor = 'pointer';
        callbacks.onHoverHintChange({ labelAr: 'طرد جاهز للفتح', orderId: String(obj.userData.orderId) });
        return;
      }
      if (obj.userData.slotType) {
        renderer.domElement.style.cursor = 'pointer';
        callbacks.onHoverHintChange({ labelAr: obj.userData.slotType, slot: obj.userData.slotType as SlotType });
        return;
      }
    }
    renderer.domElement.style.cursor = 'grab';
    callbacks.onHoverHintChange(null);
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointermove', onPointerMove);

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  // --- Animation Loop ---
  let frameId = 0;
  let disposed = false;
  let lastTime = performance.now();
  let elapsed = 0;
  let walkPhase = 0;

  function afterDraw(cb: () => void) {
    if (disposed) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 6);
  }

  function updateDayNightLighting(timeOfDay: number) {
    const daylight = Math.max(0.2, Math.sin(timeOfDay * Math.PI));
    keyLight.intensity = 0.75 + daylight * 0.9;
    hemiLight.intensity = 0.55 + daylight * 0.4;
    if (windowSkyMat) {
      if (daylight > 0.55) windowSkyMat.color.set('#7cc6fe');
      else if (daylight > 0.25) windowSkyMat.color.set('#fDBA74');
      else windowSkyMat.color.set('#1e1b4b');
    }
  }

  function tick() {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    if (pcBuild) {
      for (const fan of pcBuild.fans) {
        fan.rotation.z += dt * 11;
      }
    }

    for (const [slot, t] of swapPopTimers.entries()) {
      const grp = slotGroups.get(slot);
      if (grp) {
        const nextT = Math.max(0, t - dt * 3.5);
        const bounce = 1 + Math.sin(nextT * Math.PI) * 0.22;
        grp.scale.setScalar(bounce);
        if (nextT <= 0) {
          grp.scale.setScalar(1);
          swapPopTimers.delete(slot);
        } else {
          swapPopTimers.set(slot, nextT);
        }
      }
    }

    for (const [id, entry] of boxRigs.entries()) {
      if (entry.spawnScale < 1) {
        entry.spawnScale = THREE.MathUtils.damp(entry.spawnScale, 1, 10, dt);
        entry.rig.root.scale.setScalar(entry.spawnScale);
      }
      if (entry.unboxTimer > 0) {
        entry.unboxTimer -= dt;
        const progress = 1 - Math.max(0, entry.unboxTimer) / 0.55;
        entry.rig.leftFlap.rotation.z = progress * 2.1;
        entry.rig.rightFlap.rotation.z = -progress * 2.1;
        entry.rig.root.position.y = Math.sin(progress * Math.PI) * 0.25;
        entry.rig.root.scale.setScalar(1 - progress * 0.45);
        if (entry.unboxTimer <= 0) {
          boxesRoot.remove(entry.rig.root);
          boxRigs.delete(id);
        }
      }
    }

    confetti.update(dt);

    const timeOfDay = currentState ? (currentState.timeOfDay + elapsed * 0.004) % 1 : 0.42;
    updateDayNightLighting(timeOfDay);

    const info = getStudioLevelInfo(currentState?.studioLevel ?? 1);
    const deskZ = -info.roomDepth / 2 + 0.85;
    const seatX = -0.27;
    const seatZ = deskZ + 0.78;

    if (sceneMode === 'playing') {
      const halfW = info.roomWidth / 2 - 0.52;
      const halfD = info.roomDepth / 2 - 0.52;

      const anyMoveKey =
        keysPressed.has('KeyA') ||
        keysPressed.has('ArrowLeft') ||
        keysPressed.has('KeyD') ||
        keysPressed.has('ArrowRight') ||
        keysPressed.has('KeyW') ||
        keysPressed.has('ArrowUp') ||
        keysPressed.has('KeyS') ||
        keysPressed.has('ArrowDown');

      if (isWorkingAtDesk || (!anyMoveKey && Math.abs(joyX) < 0.05 && Math.abs(joyZ) < 0.05 && !moveTarget && Math.hypot(playerRig.root.position.x - seatX, playerRig.root.position.z - seatZ) < 0.28)) {
        // Seated cozily at the gaming chair facing the triple monitor desk
        playerRig.root.position.x = THREE.MathUtils.damp(playerRig.root.position.x, seatX, 8, dt);
        playerRig.root.position.z = THREE.MathUtils.damp(playerRig.root.position.z, seatZ, 8, dt);
        playerRig.root.position.y = THREE.MathUtils.damp(playerRig.root.position.y, -0.14, 8, dt);
        playerRig.root.rotation.y = Math.PI;
        playerRig.leftLeg.rotation.x = -1.25;
        playerRig.rightLeg.rotation.x = -1.25;
        const typeAmp = isWorkingAtDesk ? 0.11 : 0.03;
        const typeFreq = isWorkingAtDesk ? 14 : 4;
        playerRig.leftArm.rotation.x = -0.95 + Math.sin(elapsed * typeFreq) * typeAmp;
        playerRig.rightArm.rotation.x = -0.95 + Math.cos(elapsed * typeFreq) * typeAmp;
        playerRig.head.rotation.x = 0.08;
      } else {
        playerRig.root.position.y = THREE.MathUtils.damp(playerRig.root.position.y, 0, 10, dt);

        let vx = joyX;
        let vz = joyZ;
        if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) vx -= 1;
        if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) vx += 1;
        if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) vz -= 1;
        if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) vz += 1;

        if (moveTarget && vx === 0 && vz === 0) {
          const dx = moveTarget.x - playerRig.root.position.x;
          const dz = moveTarget.z - playerRig.root.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.18) {
            vx = dx / dist;
            vz = dz / dist;
          } else {
            moveTarget = null;
          }
        }

        const mag = Math.hypot(vx, vz);
        if (mag > 0.05) {
          const nx = vx / Math.max(1, mag);
          const nz = vz / Math.max(1, mag);
          const speed = 2.75;
          let nextX = THREE.MathUtils.clamp(playerRig.root.position.x + nx * speed * dt, -halfW, halfW);
          let nextZ = THREE.MathUtils.clamp(playerRig.root.position.z + nz * speed * dt, -halfD, halfD);

          if (nextX > -1.65 && nextX < 1.2 && nextZ < deskZ + 0.65 && nextZ > deskZ - 0.65) {
            if (Math.abs(playerRig.root.position.z - (deskZ + 0.65)) < 0.25) {
              nextZ = deskZ + 0.65;
            } else {
              nextX = playerRig.root.position.x;
            }
          }

          playerRig.root.position.x = nextX;
          playerRig.root.position.z = nextZ;
          playerRig.root.rotation.y = Math.atan2(nx, nz);

          walkPhase += dt * 11;
          playerRig.leftLeg.rotation.x = Math.sin(walkPhase) * 0.55;
          playerRig.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.55;
          playerRig.leftArm.rotation.x = -Math.sin(walkPhase) * 0.45;
          playerRig.rightArm.rotation.x = Math.sin(walkPhase) * 0.45;
          playerRig.head.rotation.x = 0;
        } else {
          playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(playerRig.leftLeg.rotation.x, 0, 10, dt);
          playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(playerRig.rightLeg.rotation.x, 0, 10, dt);
          playerRig.leftArm.rotation.x = THREE.MathUtils.damp(playerRig.leftArm.rotation.x, 0, 10, dt);
          playerRig.rightArm.rotation.x = THREE.MathUtils.damp(playerRig.rightArm.rotation.x, 0, 10, dt);
        }
      }

      contactShadow.position.set(playerRig.root.position.x, 0.015, playerRig.root.position.z);

      let nearestBox: string | null = null;
      let minBoxDist = 1.45;
      for (const [id, entry] of boxRigs.entries()) {
        if (entry.unboxTimer > 0) continue;
        const d = Math.hypot(
          playerRig.root.position.x - entry.rig.root.position.x,
          playerRig.root.position.z - entry.rig.root.position.z,
        );
        if (d < minBoxDist) {
          minBoxDist = d;
          nearestBox = id;
        }
      }
      if (nearestBox !== lastNearbyBoxId) {
        lastNearbyBoxId = nearestBox;
        callbacks.onNearbyBoxChange(nearestBox);
      }

      const distToDesk = Math.hypot(playerRig.root.position.x - seatX, playerRig.root.position.z - seatZ);
      const nearDesk = distToDesk < 1.45;
      if (nearDesk !== lastNearDesk) {
        lastNearDesk = nearDesk;
        callbacks.onNearDeskChange(nearDesk);
      }
    }

    if (sceneMode === 'title') {
      _vec3.set(
        Math.sin(elapsed * 0.25) * 0.9 + defaultCamPos.x,
        defaultCamPos.y,
        Math.cos(elapsed * 0.25) * 0.7 + defaultCamPos.z,
      );
      camera.position.lerp(_vec3, 0.04);
      camera.lookAt(defaultCamTarget);
    } else if (pcFocusMode) {
      _vec3.set(-0.55, 1.48, deskZ + 1.25);
      _targetVec.set(-1.27, 1.0, deskZ + 0.04);
      camera.position.lerp(_vec3, 1 - Math.exp(-9 * dt));
      controls.target.lerp(_targetVec, 1 - Math.exp(-9 * dt));
      controls.update();
    } else {
      controls.target.lerp(defaultCamTarget, 1 - Math.exp(-5 * dt));
      controls.update();
    }

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }
  tick();

  return {
    syncState(state: GameState) {
      currentState = state;
      rebuildRoom(state.studioLevel, state.channelName);
      syncDeskSlots(state);
      syncDeliveryBoxes(state.orders);
    },
    setMode(mode: 'title' | 'playing' | 'paused') {
      sceneMode = mode;
      if (mode === 'playing') {
        controls.enabled = true;
        camera.position.copy(defaultCamPos);
        controls.target.copy(defaultCamTarget);
        controls.update();
      } else {
        controls.enabled = false;
      }
    },
    setWorkingAtDesk(working: boolean) {
      isWorkingAtDesk = working;
      if (currentState) syncDeskSlots(currentState);
      if (!pcFocusMode) {
        const info = getStudioLevelInfo(currentState?.studioLevel ?? 1);
        const deskZ = -info.roomDepth / 2 + 0.85;
        if (working) {
          controls.minDistance = 2.0;
          camera.position.set(-2.75, 2.55, deskZ + 3.1);
          controls.target.set(-0.22, 1.05, deskZ + 0.35);
          controls.update();
        } else {
          controls.minDistance = 4.2;
          camera.position.copy(defaultCamPos);
          controls.target.copy(defaultCamTarget);
          controls.update();
        }
      }
    },
    setJoystickInput(dx: number, dz: number) {
      joyX = dx;
      joyZ = dz;
      if (Math.abs(dx) > 0.1 || Math.abs(dz) > 0.1) {
        isWorkingAtDesk = false;
        moveTarget = null;
      }
    },
    focusCameraOnPc(focus: boolean) {
      pcFocusMode = focus;
      controls.minDistance = focus ? 1.2 : 4.2;
      const info = getStudioLevelInfo(currentState?.studioLevel ?? 1);
      const deskZ = -info.roomDepth / 2 + 0.85;
      if (focus) {
        camera.position.set(-0.55, 1.48, deskZ + 1.25);
        controls.target.set(-1.27, 1.0, deskZ + 0.04);
        controls.update();
      } else {
        camera.position.copy(defaultCamPos);
        controls.target.copy(defaultCamTarget);
        controls.update();
      }
    },
    triggerUnboxAnimation(orderId: string) {
      const entry = boxRigs.get(orderId);
      if (entry) {
        entry.unboxTimer = 0.55;
      }
    },
    triggerConfetti(preset: ConfettiPreset = 'upload') {
      confetti.trigger(preset);
    },
    moveToPositionAndAction(targetX: number, targetZ: number) {
      isWorkingAtDesk = false;
      moveTarget = { x: targetX, z: targetZ };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      confetti.dispose();
      controls.dispose();
      renderer.dispose();
    },
  };
}
