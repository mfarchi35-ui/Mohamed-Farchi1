import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  AlertTriangle,
  Check,
  Coins,
  Cpu,
  Eye,
  EyeOff,
  MemoryStick,
  Power,
  RotateCw,
  ShoppingBag,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { getCatalogItem } from '../data/catalog';
import {
  checkCompatibility,
  computeSetupMetrics,
  formatRamLabel,
  getOwnedItemsForSlot,
  getSellValue,
} from '../game/economy';
import { buildPcAssembly, buildPreviewModel } from '../game/models3d';
import {
  ALL_SLOT_TYPES,
  SLOT_LABELS_AR,
  TIER_LABELS_AR,
  type GameState,
  type SlotType,
} from '../types/game';
import { ProductArtwork } from './ProductArtwork';

interface DeskSlotModalProps {
  state: GameState;
  slot: SlotType;
  onSelectSlot: (slot: SlotType) => void;
  onEquipItem: (itemId: string) => void;
  onSellItem: (itemId: string) => void;
  onTogglePcPanel: () => void;
  onRepairSlot: (slot: SlotType) => void;
  onOpenShopCategory: (category: SlotType) => void;
  onClose: () => void;
}

const INTERNAL_SLOTS = new Set<SlotType>([
  'case',
  'motherboard',
  'cpu',
  'ram',
  'gpu',
  'storage',
  'psu_cooling',
]);

const PC_CALLOUT_SLOTS: SlotType[] = [
  'case',
  'motherboard',
  'cpu',
  'ram',
  'gpu',
  'storage',
  'psu_cooling',
];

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

interface GoldenCalloutProps {
  title: string;
  subtitle?: string;
  active: boolean;
  broken?: boolean;
  highlightGreen?: boolean;
  align: 'left' | 'right';
  lineVariant: 'up' | 'flat' | 'down';
  onClick: () => void;
}

function GoldenCallout({
  title,
  subtitle,
  active,
  broken,
  highlightGreen,
  align,
  lineVariant,
  onClick,
}: GoldenCalloutProps) {
  const strokeColor = broken ? '#f87171' : active ? '#fde047' : '#eab308';
  const dotFill = broken ? '#ef4444' : active ? '#fef08a' : '#facc15';

  const lineSvg = (
    <svg
      width="74"
      height="34"
      viewBox="0 0 74 34"
      fill="none"
      className={`shrink-0 hidden sm:block transition-opacity ${
        align === 'left' ? '-scale-x-100' : ''
      } ${active ? 'opacity-100' : 'opacity-85 group-hover:opacity-100'}`}
    >
      {lineVariant === 'down' && (
        <>
          <polyline
            points="4,8 34,8 66,28"
            stroke={strokeColor}
            strokeWidth={active ? 2.4 : 1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="67" cy="28" r="3.2" fill={dotFill} />
        </>
      )}
      {lineVariant === 'flat' && (
        <>
          <line
            x1="4"
            y1="17"
            x2="66"
            y2="17"
            stroke={strokeColor}
            strokeWidth={active ? 2.4 : 1.75}
            strokeLinecap="round"
          />
          <circle cx="67" cy="17" r="3.2" fill={dotFill} />
        </>
      )}
      {lineVariant === 'up' && (
        <>
          <polyline
            points="4,26 34,26 66,7"
            stroke={strokeColor}
            strokeWidth={active ? 2.4 : 1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="67" cy="7" r="3.2" fill={dotFill} />
        </>
      )}
    </svg>
  );

  const labelBlock = (
    <div
      className={`px-3 py-1.5 rounded-2xl transition-all border ${
        align === 'right' ? 'text-right' : 'text-left'
      } ${
        active
          ? 'bg-amber-400/20 border-amber-300 shadow-[0_0_18px_rgba(250,204,21,0.35)]'
          : broken
            ? 'bg-red-950/60 border-red-400/70'
            : 'bg-slate-950/55 border-white/15 group-hover:border-amber-300/65 group-hover:bg-slate-900/75'
      }`}
    >
      <div
        className={`text-xs md:text-sm font-black leading-snug drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] ${
          broken
            ? 'text-red-300'
            : highlightGreen
              ? 'text-lime-300'
              : active
                ? 'text-amber-200'
                : 'text-white'
        }`}
      >
        {title}
      </div>
      {subtitle && (
        <div className="text-[11px] font-bold text-amber-200/90 truncate max-w-[175px] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
          {subtitle}
        </div>
      )}
    </div>
  );

  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex items-center gap-1.5 cursor-pointer select-none focus:outline-none"
    >
      {align === 'right' ? (
        <>
          {labelBlock}
          {lineSvg}
        </>
      ) : (
        <>
          {lineSvg}
          {labelBlock}
        </>
      )}
    </button>
  );
}

export function DeskSlotModal({
  state,
  slot,
  onSelectSlot,
  onEquipItem,
  onSellItem,
  onTogglePcPanel,
  onRepairSlot,
  onOpenShopCategory,
  onClose,
}: DeskSlotModalProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hoverHint, setHoverHint] = useState(false);

  const ownedItems = useMemo(() => getOwnedItemsForSlot(state, slot), [state, slot]);
  const metrics = useMemo(
    () => computeSetupMetrics(state.equipped, state.brokenSlots, state.studioLevel),
    [state.equipped, state.brokenSlots, state.studioLevel],
  );

  const currentId = state.equipped[slot];
  const currentItem = getCatalogItem(currentId);
  const isBroken = state.brokenSlots.includes(slot);
  const repairCost = Math.max(18, Math.round((currentItem?.price ?? 40) * 0.25));
  const isPcSlot = INTERNAL_SLOTS.has(slot);

  const caseItem = getCatalogItem(state.equipped.case);
  const moboItem = getCatalogItem(state.equipped.motherboard);
  const cpuItem = getCatalogItem(state.equipped.cpu);
  const ramItem = getCatalogItem(state.equipped.ram);
  const gpuItem = getCatalogItem(state.equipped.gpu);
  const storageItem = getCatalogItem(state.equipped.storage);
  const psuItem = getCatalogItem(state.equipped.psu_cooling);

  const maxRamSlots = moboItem?.specs.ramSlots ?? 2;
  const usedRamSticks = ramItem?.stats.stickCount ?? 1;
  const hasEmptyRamSlot = maxRamSlots > usedRamSticks;

  // Interactive 3D Open-Case PC Assembly OR Peripheral Showcase
  useEffect(() => {
    const mount = stageRef.current;
    if (!mount) return;
    if (!isPcSlot && !currentItem) {
      mount.innerHTML = '';
      return;
    }

    const isSoftwareGl = detectSoftwareGl();
    const width = mount.clientWidth || 360;
    const height = mount.clientHeight || 260;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'low-power',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 25);

    const hemi = new THREE.HemisphereLight('#ffffff', '#1e293b', 1.55);
    const key = new THREE.DirectionalLight('#ffffff', 2.25);
    key.position.set(2.4, 3.8, 2.6);
    const rim = new THREE.DirectionalLight('#60a5fa', 1.05);
    rim.position.set(-2.4, 1.5, -2.0);
    const warmFill = new THREE.DirectionalLight('#fde68a', 0.65);
    warmFill.position.set(1.2, -0.6, 2.2);
    scene.add(hemi, key, rim, warmFill);

    const pivot = new THREE.Group();
    scene.add(pivot);

    let fans: THREE.Object3D[] = [];
    let yaw = 0;
    let pitch = 0;

    if (isPcSlot) {
      const pc = buildPcAssembly(state.equipped, true, isSoftwareGl);
      pc.sidePanel.visible = false;
      fans = pc.fans;

      // Center PC inside pivot around (0, 0.25, 0) and tilt slightly like open workbench view
      pc.group.position.set(0, -0.25, 0);
      pivot.add(pc.group);

      // Highlight selected internal slot slightly with a soft warm glow
      pc.group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.userData.slotType === slot) {
          const m = mesh.material;
          if (m instanceof THREE.MeshStandardMaterial && m.emissiveIntensity < 0.8) {
            const cloned = m.clone();
            cloned.emissive = new THREE.Color('#facc15');
            cloned.emissiveIntensity = 0.28;
            mesh.material = cloned;
          }
        }
      });

      camera.position.set(0.92, 0.34, 0.44);
      camera.lookAt(0, 0.02, 0);
      yaw = -0.18;
      pitch = 0.08;
    } else if (currentItem) {
      const model = buildPreviewModel(currentItem, isSoftwareGl);
      pivot.add(model);
      camera.position.set(1.5, 0.9, 1.85);
      camera.lookAt(0, 0, 0);
      yaw = 0.45;
      pitch = 0.04;
    }

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let dragging = false;
    let movedDist = 0;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      movedDist = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      movedDist += Math.hypot(dx, dy);
      yaw += dx * 0.013;
      pitch = Math.max(-0.42, Math.min(0.45, pitch + dy * 0.009));
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onUp = (e: PointerEvent) => {
      const wasClick = dragging && movedDist < 6;
      dragging = false;
      if (!wasClick || !isPcSlot || !renderer) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(pivot.children, true);
      for (const hit of hits) {
        const hitSlot = hit.object.userData.slotType as SlotType | undefined;
        if (hitSlot && INTERNAL_SLOTS.has(hitSlot)) {
          onSelectSlot(hitSlot);
          break;
        }
      }
    };

    const domEl = renderer.domElement;
    domEl.style.cursor = 'grab';
    domEl.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let rafId = 0;
    let timerId = 0;
    let disposed = false;

    const loop = () => {
      if (disposed || !renderer) return;
      if (!dragging && !isPcSlot) {
        yaw += isSoftwareGl ? 0.018 : 0.008;
      }
      for (const blade of fans) {
        blade.rotation.z += isSoftwareGl ? 0.18 : 0.09;
      }
      pivot.rotation.y = yaw;
      pivot.rotation.x = pitch;
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(loop);
        }, 75);
      } else {
        rafId = requestAnimationFrame(loop);
      }
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      domEl.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
      renderer?.dispose();
      mount.innerHTML = '';
    };
  }, [isPcSlot, state.equipped, slot, currentItem, onSelectSlot]);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex flex-col justify-between p-3 md:p-5 bg-slate-950/65 pointer-events-auto overflow-hidden"
    >
      {/* Top White Pillowy Summary Bar (matching HUD & reference image) */}
      <div className="relative z-20 flex flex-wrap items-center justify-center gap-2.5 shrink-0">
        <div className="inline-flex items-center gap-4 md:gap-6 px-5 md:px-7 py-2.5 rounded-2xl bg-gradient-to-b from-white to-slate-100 border-b-4 border-slate-300 shadow-[0_10px_24px_rgba(15,23,42,0.34)] text-slate-800">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-full bg-slate-200/80 border border-slate-300 flex items-center justify-center text-slate-700">
              <Power className="w-4 h-4" />
            </span>
            <span className="text-xs md:text-sm font-black text-slate-600">قوة الجهاز</span>
            <span className="text-base md:text-lg font-black font-mono-nums text-slate-900">
              {metrics.pcScore}
            </span>
          </div>

          <span className="h-5 w-px bg-slate-300" />

          <div className="flex items-center gap-2">
            <MemoryStick className="w-4 h-4 text-sky-600 shrink-0" />
            <span className="text-xs md:text-sm font-black text-slate-600">إجمالي الرامات</span>
            <span
              dir="ltr"
              className="text-base md:text-lg font-black font-mono-nums text-slate-900"
            >
              {formatRamLabel(metrics.totalRamMB)}
            </span>
          </div>

          {!isPcSlot && (
            <>
              <span className="hidden sm:block h-5 w-px bg-slate-300" />
              <div className="hidden sm:flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-black text-slate-600">جودة الفيديو</span>
                <span className="text-base font-black font-mono-nums text-slate-900">
                  {metrics.videoQualityScore}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Balance + Toggle Case Cover + Close */}
        <div className="flex items-center gap-2">
          <div className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-gradient-to-b from-white to-slate-100 border-b-4 border-slate-300 shadow-[0_8px_20px_rgba(15,23,42,0.28)] text-slate-900">
            <Coins className="w-4 h-4 text-amber-500" />
            <span dir="ltr" className="text-sm font-black font-mono-nums">
              ${state.balance.toLocaleString('en-US')}
            </span>
          </div>

          {isPcSlot && (
            <button
              type="button"
              onClick={onTogglePcPanel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-gradient-to-b from-white to-slate-100 hover:from-white hover:to-sky-50 border-b-4 border-slate-300 shadow-[0_8px_20px_rgba(15,23,42,0.28)] text-xs font-black text-sky-700 cursor-pointer transition-transform active:translate-y-0.5"
            >
              {state.pcSidePanelOpen ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {state.pcSidePanelOpen ? 'إغلاق غطاء المكتب' : 'فتح غطاء المكتب'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التبديل"
            className="w-10 h-10 rounded-2xl bg-gradient-to-b from-white to-slate-100 hover:from-red-50 hover:to-red-100 border-b-4 border-slate-300 shadow-[0_8px_20px_rgba(15,23,42,0.28)] text-slate-700 hover:text-red-600 flex items-center justify-center cursor-pointer transition-transform active:translate-y-0.5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Center Stage: Open-Case 3D Inspector + Golden Leader-Line Callouts */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`تبديل ${SLOT_LABELS_AR[slot]}`}
        className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center my-1.5"
      >
        {isPcSlot ? (
          <div className="w-full max-w-5xl flex-1 min-h-[210px] grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(240px,370px)_minmax(0,1fr)] items-center gap-2 md:gap-0">
            {/* Right-Side Golden Callouts (in RTL: col 1 sits on the right side of screen) */}
            <div className="order-2 md:order-1 flex flex-row md:flex-col flex-wrap justify-center md:items-end gap-2 md:gap-7 z-20">
              <GoldenCallout
                align="right"
                lineVariant="down"
                highlightGreen={hasEmptyRamSlot}
                active={hasEmptyRamSlot ? slot === 'ram' : slot === 'motherboard'}
                broken={
                  hasEmptyRamSlot
                    ? state.brokenSlots.includes('ram')
                    : state.brokenSlots.includes('motherboard')
                }
                title={
                  hasEmptyRamSlot
                    ? 'فتحة RAM فارغة'
                    : `اللوحة الأم (${moboItem?.nameAr ?? '—'})`
                }
                subtitle={
                  hasEmptyRamSlot
                    ? `(جاهزة للترقية · ${usedRamSticks}/${maxRamSlots})`
                    : moboItem?.specs.summaryAr
                }
                onClick={() => onSelectSlot(hasEmptyRamSlot ? 'ram' : 'motherboard')}
              />

              <GoldenCallout
                align="right"
                lineVariant="flat"
                active={slot === 'cpu'}
                broken={state.brokenSlots.includes('cpu')}
                title="مبرد المعالج والمعالج"
                subtitle={cpuItem?.nameAr}
                onClick={() => onSelectSlot('cpu')}
              />

              <GoldenCallout
                align="right"
                lineVariant="up"
                active={slot === 'storage'}
                broken={state.brokenSlots.includes('storage')}
                title="وحدة التخزين"
                subtitle={storageItem?.nameAr}
                onClick={() => onSelectSlot('storage')}
              />
            </div>

            {/* Center 3D Open-Case PC Assembly */}
            <div className="order-1 md:order-2 relative w-full h-[210px] sm:h-[245px] md:h-[295px] flex items-center justify-center">
              <div
                ref={stageRef}
                onMouseEnter={() => setHoverHint(true)}
                onMouseLeave={() => setHoverHint(false)}
                className="w-full h-full"
              />
              <div
                className={`pointer-events-none absolute bottom-1 inset-x-0 flex items-center justify-center gap-1.5 text-[11px] font-bold text-amber-200/80 transition-opacity ${
                  hoverHint ? 'opacity-100' : 'opacity-70'
                }`}
              >
                <RotateCw className="w-3 h-3" />
                <span>اسحب للتدوير أو انقر على أي قطعة داخل الصندوق</span>
              </div>
            </div>

            {/* Left-Side Golden Callouts (in RTL: col 3 sits on the left side of screen) */}
            <div className="order-3 flex flex-row md:flex-col flex-wrap justify-center md:items-start gap-2 md:gap-7 z-20">
              <GoldenCallout
                align="left"
                lineVariant="down"
                active={slot === 'ram'}
                broken={state.brokenSlots.includes('ram')}
                title="ذاكرة الوصول العشوائي"
                subtitle={
                  ramItem
                    ? `${ramItem.nameAr} (${formatRamLabel(ramItem.stats.ramMB ?? 128)})`
                    : 'غير مركبة'
                }
                onClick={() => onSelectSlot('ram')}
              />

              <GoldenCallout
                align="left"
                lineVariant="flat"
                active={slot === 'gpu'}
                broken={state.brokenSlots.includes('gpu')}
                title="بطاقة الرسوميات"
                subtitle={gpuItem?.nameAr}
                onClick={() => onSelectSlot('gpu')}
              />

              <GoldenCallout
                align="left"
                lineVariant="up"
                active={slot === 'psu_cooling'}
                broken={state.brokenSlots.includes('psu_cooling')}
                title="مزود الطاقة (PSU)"
                subtitle={psuItem?.nameAr}
                onClick={() => onSelectSlot('psu_cooling')}
              />
            </div>
          </div>
        ) : (
          /* Non-PC Desk Peripheral Inspector with 4 Golden Spec Callouts */
          <div className="w-full max-w-5xl flex-1 min-h-[200px] grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(220px,320px)_minmax(0,1fr)] items-center gap-2">
            <div className="order-2 md:order-1 flex flex-row md:flex-col flex-wrap justify-center md:items-end gap-2 md:gap-10 z-20">
              <GoldenCallout
                align="right"
                lineVariant="down"
                active
                broken={isBroken}
                title={SLOT_LABELS_AR[slot]}
                subtitle={currentItem?.nameAr ?? 'غير مجهز بعد'}
                onClick={() => onSelectSlot(slot)}
              />
              <GoldenCallout
                align="right"
                lineVariant="up"
                active={false}
                title="الأداء والتقييم"
                subtitle={
                  currentItem
                    ? `${currentItem.stats.performance}/100 · فئة ${currentItem.tier}`
                    : 'تحتاج للشراء من المتجر'
                }
                onClick={() => onSelectSlot(slot)}
              />
            </div>

            <div className="order-1 md:order-2 relative w-full h-[195px] sm:h-[230px] flex items-center justify-center">
              {currentItem ? (
                <div ref={stageRef} className="w-full h-full" />
              ) : (
                <div className="px-5 py-6 rounded-3xl bg-slate-900/80 border border-white/20 text-center space-y-2">
                  <Cpu className="w-8 h-8 text-amber-300 mx-auto" />
                  <div className="text-sm font-black text-white">خانة فارغة</div>
                  <div className="text-xs text-slate-300">اشترِ قطعة لإضافتها للاستوديو</div>
                </div>
              )}
            </div>

            <div className="order-3 flex flex-row md:flex-col flex-wrap justify-center md:items-start gap-2 md:gap-10 z-20">
              <GoldenCallout
                align="left"
                lineVariant="down"
                active={false}
                title="جودة التصنيع"
                subtitle={
                  currentItem ? `${currentItem.stats.quality}/100` : '—'
                }
                onClick={() => onSelectSlot(slot)}
              />
              <GoldenCallout
                align="left"
                lineVariant="up"
                active={false}
                title="المواصفات الفنية"
                subtitle={currentItem?.specs.summaryAr ?? 'جاهزة للتركيب'}
                onClick={() => onSelectSlot(slot)}
              />
            </div>
          </div>
        )}

        {/* Quick Slot Selector Chips (including Case & Motherboard when inspecting PC, or all desk slots) */}
        <div className="relative z-20 flex items-center gap-1.5 max-w-5xl w-full overflow-x-auto pb-1 px-1 shrink-0 justify-start md:justify-center">
          {(isPcSlot ? PC_CALLOUT_SLOTS : ALL_SLOT_TYPES).map((s) => {
            const active = s === slot;
            const broken = state.brokenSlots.includes(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() => onSelectSlot(s)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition-all whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-amber-700 text-slate-950 shadow-md'
                    : broken
                      ? 'bg-red-950/75 border-red-700 text-red-200'
                      : 'bg-slate-900/75 hover:bg-slate-800/90 border-slate-700 text-slate-200'
                }`}
              >
                {s === 'case' && caseItem ? `الصندوق: ${caseItem.nameAr}` : SLOT_LABELS_AR[s]}
              </button>
            );
          })}
          {isPcSlot && (
            <button
              type="button"
              onClick={() => onSelectSlot('monitor')}
              className="px-3 py-1.5 rounded-xl text-[11px] font-black bg-slate-800/75 hover:bg-slate-700 border-b-2 border-slate-600 text-sky-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              الملحقات والأثاث ←
            </button>
          )}
        </div>
      </div>

      {/* Bottom Frosted Swap & Action Tray */}
      <div className="relative z-20 w-full max-w-5xl mx-auto rounded-3xl bg-slate-900/85 border border-white/25 shadow-[0_14px_34px_rgba(0,0,0,0.5)] p-3.5 md:p-4 text-white shrink-0">
        {/* Tray Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300 shrink-0">
              <Cpu className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-black text-white truncate">
                تبديل: {SLOT_LABELS_AR[slot]}
                {currentItem ? ` — ${currentItem.nameAr}` : ''}
              </div>
              <div className="text-[11px] text-slate-300 truncate">
                القطعة المستبدلة تعود للمخزون ويمكنك بيعها بنصف السعر أو الاحتفاظ بها
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isBroken && (
              <button
                type="button"
                disabled={state.balance < repairCost}
                onClick={() => onRepairSlot(slot)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-b from-red-400 via-red-500 to-red-600 hover:brightness-105 disabled:opacity-45 border-b-4 border-red-800 text-white text-xs font-black cursor-pointer transition-transform active:translate-y-0.5"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>إصلاح فوري (${repairCost})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenShopCategory(slot)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-b from-sky-300 via-sky-400 to-sky-500 hover:brightness-105 border-b-4 border-sky-700 text-slate-950 text-xs font-black cursor-pointer transition-transform active:translate-y-0.5"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>شراء من المتجر</span>
            </button>
          </div>
        </div>

        {/* Owned Items Cards */}
        {ownedItems.length === 0 ? (
          <div className="py-4 text-center text-xs text-slate-300">
            لا تملك قطعاً في خانة ({SLOT_LABELS_AR[slot]}) حالياً — افتح المتجر لشراء قطعة جديدة.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[175px] overflow-y-auto pr-0.5">
            {ownedItems.map((item) => {
              const isEquipped = item.id === currentId;
              const invCopies = state.inventory.filter((id) => id === item.id).length;
              const compat = isEquipped
                ? { compatible: true, warningsAr: [] }
                : checkCompatibility(state.equipped, item);
              const sellValue = getSellValue(item);

              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between gap-2 p-2.5 rounded-2xl border transition-colors ${
                    isEquipped
                      ? 'bg-amber-400/15 border-amber-300/80'
                      : compat.compatible
                        ? 'bg-slate-800/70 border-white/15 hover:border-white/30'
                        : 'bg-red-950/45 border-red-500/45'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ProductArtwork
                      item={item}
                      variant="dark"
                      className="w-14 h-14 rounded-xl shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-black text-white truncate">
                          {item.nameAr}
                        </span>
                        {invCopies > 0 && (
                          <span className="text-[10px] font-black font-mono-nums px-1.5 py-0.5 rounded-md bg-white/15 text-amber-200 shrink-0">
                            x{invCopies}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">
                        {item.brand} · {TIER_LABELS_AR[item.tier]}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        {item.specs.summaryAr}
                      </div>
                    </div>
                  </div>

                  {!compat.compatible && compat.warningsAr.length > 0 && (
                    <div className="flex items-start gap-1.5 px-2 py-1 rounded-lg bg-red-950/75 border border-red-500/40 text-[10px] text-red-200 leading-snug">
                      <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                      <span>{compat.warningsAr[0]}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-1.5 pt-0.5">
                    <span className="text-xs font-black font-mono-nums text-amber-300">
                      ${item.price.toLocaleString('en-US')}
                    </span>

                    {isEquipped ? (
                      <div className="flex items-center gap-1.5">
                        {invCopies > 0 && item.price > 0 && (
                          <button
                            type="button"
                            onClick={() => onSellItem(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 border-b-4 border-amber-700 text-slate-950 font-black text-[11px] cursor-pointer active:translate-y-0.5"
                          >
                            <Coins className="w-3 h-3" />
                            <span>بيع (${sellValue})</span>
                          </button>
                        )}
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[11px] font-black">
                          <Check className="w-3.5 h-3.5" />
                          <span>مركّبة</span>
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {invCopies > 0 && item.price > 0 && (
                          <button
                            type="button"
                            onClick={() => onSellItem(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 hover:brightness-105 border-b-4 border-amber-700 text-slate-950 font-black text-[11px] cursor-pointer active:translate-y-0.5"
                          >
                            <Coins className="w-3 h-3" />
                            <span>بيع (${sellValue})</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!compat.compatible}
                          onClick={() => onEquipItem(item.id)}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-b from-violet-400 via-purple-500 to-purple-600 hover:brightness-105 disabled:from-slate-700 disabled:via-slate-700 disabled:to-slate-800 disabled:border-slate-900 disabled:text-slate-400 border-b-4 border-purple-900 text-white font-black text-[11px] cursor-pointer disabled:cursor-not-allowed active:translate-y-0.5"
                        >
                          {compat.compatible ? 'تركيب واستبدال' : 'غير متوافق'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
