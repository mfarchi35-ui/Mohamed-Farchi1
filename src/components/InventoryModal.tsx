import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import * as THREE from 'three';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Coins,
  Cpu,
  HardDrive,
  Keyboard,
  LayoutGrid,
  MemoryStick,
  RotateCw,
  ShoppingBag,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { getCatalogItem } from '../data/catalog';
import { checkCompatibility, getSellValue } from '../game/economy';
import { buildPreviewModel } from '../game/models3d';
import {
  ALL_SLOT_TYPES,
  SLOT_LABELS_AR,
  TIER_LABELS_AR,
  type CatalogItem,
  type GameState,
  type SlotType,
} from '../types/game';
import { ProductArtwork } from './ProductArtwork';

interface InventoryModalProps {
  state: GameState;
  onEquipItem: (itemId: string) => void;
  onSellItem: (itemId: string) => void;
  onOpenShop: (category: SlotType | 'all') => void;
  onClose: () => void;
}

type InvCategoryTab = 'all' | 'cpu' | 'gpu' | 'ram' | 'storage' | 'cooling' | 'peripherals';

interface OwnedEntry {
  item: CatalogItem;
  invCount: number;
  isEquipped: boolean;
}

const INV_TABS: Array<{
  id: InvCategoryTab;
  labelAr: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  { id: 'all', labelAr: 'الكل', icon: LayoutGrid },
  { id: 'cpu', labelAr: 'المعالجات', icon: Cpu },
  { id: 'gpu', labelAr: 'الرسوميات', icon: RotateCw },
  { id: 'ram', labelAr: 'الرامات', icon: MemoryStick },
  { id: 'storage', labelAr: 'التخزين', icon: HardDrive },
  { id: 'cooling', labelAr: 'التبريد واللوحة', icon: Zap },
  { id: 'peripherals', labelAr: 'الملحقات', icon: Keyboard },
];

function matchesTab(slot: SlotType, tab: InvCategoryTab): boolean {
  if (tab === 'all') return true;
  if (tab === 'cpu') return slot === 'cpu';
  if (tab === 'gpu') return slot === 'gpu';
  if (tab === 'ram') return slot === 'ram';
  if (tab === 'storage') return slot === 'storage';
  if (tab === 'cooling') return slot === 'psu_cooling' || slot === 'case' || slot === 'motherboard';
  return ![
    'cpu',
    'gpu',
    'ram',
    'storage',
    'psu_cooling',
    'case',
    'motherboard',
  ].includes(slot);
}

function getTierTileStyle(tier: number): string {
  if (tier >= 9) {
    return 'border-amber-400 bg-amber-600/45 shadow-[inset_0_0_14px_rgba(251,191,36,0.38)]';
  }
  if (tier >= 7) {
    return 'border-purple-400 bg-purple-600/45 shadow-[inset_0_0_12px_rgba(192,132,252,0.34)]';
  }
  if (tier >= 5) {
    return 'border-sky-400 bg-sky-600/45 shadow-[inset_0_0_12px_rgba(56,189,248,0.32)]';
  }
  if (tier >= 3) {
    return 'border-emerald-400 bg-emerald-600/45 shadow-[inset_0_0_12px_rgba(52,211,153,0.3)]';
  }
  return 'border-slate-400/75 bg-slate-600/55';
}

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

export function InventoryModal({
  state,
  onEquipItem,
  onSellItem,
  onOpenShop,
  onClose,
}: InventoryModalProps) {
  const [activeTab, setActiveTab] = useState<InvCategoryTab>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCompare, setShowCompare] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  const ownedEntries = useMemo<OwnedEntry[]>(() => {
    const map = new Map<string, OwnedEntry>();

    for (const id of state.inventory) {
      const item = getCatalogItem(id);
      if (!item) continue;
      const existing = map.get(id);
      if (existing) {
        existing.invCount += 1;
      } else {
        map.set(id, { item, invCount: 1, isEquipped: false });
      }
    }

    for (const slot of ALL_SLOT_TYPES) {
      const eqId = state.equipped[slot];
      if (!eqId) continue;
      const item = getCatalogItem(eqId);
      if (!item) continue;
      const existing = map.get(eqId);
      if (existing) {
        existing.isEquipped = true;
      } else {
        map.set(eqId, { item, invCount: 0, isEquipped: true });
      }
    }

    return Array.from(map.values()).sort(
      (a, b) =>
        Number(b.invCount > 0) - Number(a.invCount > 0) ||
        b.item.tier - a.item.tier ||
        b.item.price - a.item.price,
    );
  }, [state.inventory, state.equipped]);

  const filteredEntries = useMemo(
    () => ownedEntries.filter((e) => matchesTab(e.item.category, activeTab)),
    [ownedEntries, activeTab],
  );

  const selectedEntry = useMemo(() => {
    if (filteredEntries.length === 0) return null;
    if (selectedId) {
      const found = filteredEntries.find((e) => e.item.id === selectedId);
      if (found) return found;
    }
    return filteredEntries[0];
  }, [filteredEntries, selectedId]);

  // Interactive 3D Preview in Right Inspector Panel
  useEffect(() => {
    if (!selectedEntry) return;
    const mount = previewRef.current;
    if (!mount) return;

    const item = selectedEntry.item;
    const isSoftwareGl = detectSoftwareGl();
    const width = mount.clientWidth || 220;
    const height = mount.clientHeight || 136;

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
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 25);
    camera.position.set(1.45, 0.9, 1.85);
    camera.lookAt(0, 0, 0);

    const hemi = new THREE.HemisphereLight('#ffffff', '#1e293b', 1.45);
    const key = new THREE.DirectionalLight('#ffffff', 2.0);
    key.position.set(2.4, 3.6, 2.5);
    const rim = new THREE.DirectionalLight('#60a5fa', 0.95);
    rim.position.set(-2.4, 1.4, -2.0);
    scene.add(hemi, key, rim);

    const modelGroup = buildPreviewModel(item, isSoftwareGl);
    scene.add(modelGroup);

    let dragging = false;
    let lastX = 0;
    let yaw = 0.45;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw += (e.clientX - lastX) * 0.015;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let rafId = 0;
    let timerId = 0;
    let disposed = false;

    const loop = () => {
      if (disposed || !renderer) return;
      if (!dragging) yaw += isSoftwareGl ? 0.02 : 0.01;
      modelGroup.rotation.y = yaw;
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
  }, [selectedEntry?.item]);

  const selectedItem = selectedEntry?.item ?? null;
  const equippedInSlot = selectedItem
    ? getCatalogItem(state.equipped[selectedItem.category]) ?? null
    : null;
  const compat = selectedItem
    ? selectedEntry?.isEquipped && selectedEntry.invCount === 0
      ? { compatible: true, warningsAr: [] }
      : checkCompatibility(state.equipped, selectedItem)
    : { compatible: true, warningsAr: [] };
  const canEquip = Boolean(
    selectedEntry && selectedEntry.invCount > 0 && compat.compatible && !selectedEntry.isEquipped,
  );
  const canSwapSpare = Boolean(
    selectedEntry && selectedEntry.invCount > 0 && compat.compatible && selectedEntry.isEquipped,
  );
  const canSell = Boolean(selectedEntry && selectedEntry.invCount > 0 && selectedEntry.item.price > 0);
  const sellValue = selectedItem ? getSellValue(selectedItem) : 0;

  const isSlotBroken = selectedItem ? state.brokenSlots.includes(selectedItem.category) : false;
  const conditionPct = selectedItem
    ? isSlotBroken && selectedEntry?.isEquipped
      ? 35
      : Math.min(100, Math.max(70, Math.round(selectedItem.stats.reliability * 0.4 + 60)))
    : 100;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center pt-20 pb-6 px-3 md:px-6 bg-slate-950/55 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="مخزون الاستوديو"
        className="w-full max-w-6xl max-h-full flex flex-col gap-3"
      >
        {/* Top Frosted Category Tabs + Close */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {INV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setShowCompare(false);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 min-w-[74px] sm:min-w-[84px] px-3 py-2 rounded-2xl border text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-b from-white to-slate-100 border-white text-slate-900 shadow-lg'
                      : 'bg-slate-900/75 border-white/25 text-white hover:bg-slate-800/85'
                  }`}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span>{tab.labelAr}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المخزون"
            className="w-10 h-10 rounded-2xl bg-gradient-to-b from-white to-slate-100 border border-white text-slate-900 flex items-center justify-center shadow-lg hover:brightness-95 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main 2-Column Split (RTL: Inspector First = Right, Item Grid Second = Left matching reference) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Right Column in RTL: Frosted Item Inspector & Action Buttons */}
          <aside className="lg:col-span-4 rounded-3xl bg-slate-900/80 border border-white/25 p-4 sm:p-5 text-white shadow-2xl flex flex-col justify-between gap-3 overflow-y-auto">
            {selectedItem ? (
              <>
                {/* 3D Preview + Curved Rotation Indicator */}
                <div className="space-y-2.5">
                  <div className="relative h-32 sm:h-36 rounded-2xl bg-slate-950/55 border border-white/15 overflow-hidden flex items-center justify-center">
                    <div
                      ref={previewRef}
                      className="w-full h-full cursor-grab active:cursor-grabbing"
                    />
                    <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/75 border border-white/15 text-[10px] text-sky-200 pointer-events-none">
                      <RotateCw className="w-3 h-3" />
                      <span>اسحب للتدوير</span>
                    </span>
                    {selectedEntry?.isEquipped && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/90 text-slate-950 text-[10px] font-black">
                        <Check className="w-3 h-3" />
                        <span>مركّب</span>
                      </span>
                    )}
                  </div>

                  {/* Title & Specs */}
                  <div className="space-y-1 text-right">
                    <h2 className="text-base sm:text-lg font-black text-white leading-snug">
                      {selectedItem.nameAr}
                    </h2>
                    <div className="text-xs text-slate-200 space-y-0.5">
                      <div>النوع: {SLOT_LABELS_AR[selectedItem.category]} · {selectedItem.brand}</div>
                      <div>المستوى: الفئة {selectedItem.tier} ({TIER_LABELS_AR[selectedItem.tier]})</div>
                      <div className="text-sky-200 font-semibold truncate">{selectedItem.specs.summaryAr}</div>
                    </div>
                  </div>

                  {/* Condition / Health Progress Bar */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="text-slate-200">
                        الحالة {conditionPct}%
                      </span>
                      <Wrench className="w-4 h-4 text-slate-300" />
                    </div>
                    <div className="h-3.5 w-full rounded-full bg-slate-950/80 border border-white/20 p-0.5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 flex items-center justify-center text-[10px] font-mono-nums font-black text-slate-950 transition-all"
                        style={{ width: `${conditionPct}%` }}
                      >
                        {conditionPct}%
                      </div>
                    </div>
                  </div>

                  {/* Compatibility Warning if incompatible */}
                  {!compat.compatible && compat.warningsAr.length > 0 && (
                    <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-950/80 border border-rose-400/50 text-[11px] text-rose-100 leading-snug">
                      <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                      <span>{compat.warningsAr[0]}</span>
                    </div>
                  )}

                  {/* Inline Compare Drawer vs Equipped Item */}
                  {showCompare && equippedInSlot && (
                    <div className="p-2.5 rounded-xl bg-slate-950/75 border border-sky-400/40 text-[11px] space-y-1.5">
                      <div className="flex items-center justify-between font-extrabold text-sky-200">
                        <span>مقارنة مع المركّب حالياً:</span>
                        <span className="truncate max-w-[130px]">{equippedInSlot.nameAr}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 font-mono-nums">
                        <div className="px-2 py-1 rounded-lg bg-white/5">
                          الأداء: {selectedItem.stats.performance} ({selectedItem.stats.performance - equippedInSlot.stats.performance >= 0 ? '+' : ''}{selectedItem.stats.performance - equippedInSlot.stats.performance})
                        </div>
                        <div className="px-2 py-1 rounded-lg bg-white/5">
                          الجودة: {selectedItem.stats.quality} ({selectedItem.stats.quality - equippedInSlot.stats.quality >= 0 ? '+' : ''}{selectedItem.stats.quality - equippedInSlot.stats.quality})
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Three Tactile 3D Beveled Action Buttons matching screenshot */}
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    disabled={!canEquip && !canSwapSpare}
                    onClick={() => onEquipItem(selectedItem.id)}
                    className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-2xl bg-gradient-to-b from-[#b47cf4] to-[#874fd6] border border-[#d4b3fc] text-white font-black text-sm shadow-[0_6px_16px_rgba(15,23,42,0.45),inset_0_-4px_0_rgba(101,46,184,0.75)] hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    <Wrench className="w-4 h-4" />
                    <span>
                      {selectedEntry?.isEquipped && selectedEntry.invCount === 0
                        ? 'مركّب حالياً على المكتب'
                        : !compat.compatible
                          ? 'غير متوافق للتركيب'
                          : 'تركيب'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!canSell}
                    onClick={() => onSellItem(selectedItem.id)}
                    className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-2xl bg-gradient-to-b from-[#fcd07c] to-[#efa13b] border border-[#fde4a8] text-[#4e2a04] font-black text-sm shadow-[0_6px_16px_rgba(15,23,42,0.45),inset_0_-4px_0_rgba(194,114,14,0.7)] hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    <Coins className="w-4 h-4" />
                    <span>
                      {canSell ? `بيع ($${sellValue.toLocaleString('en-US')})` : 'بيع (غير متاح للمركّب)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!equippedInSlot}
                    onClick={() => setShowCompare((s) => !s)}
                    className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-2xl bg-gradient-to-b from-[#89c4f4] to-[#4f97de] border border-[#b9defb] text-[#0f294a] font-black text-sm shadow-[0_6px_16px_rgba(15,23,42,0.45),inset_0_-4px_0_rgba(29,94,166,0.7)] hover:brightness-105 disabled:opacity-45 active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                    <span>{showCompare ? 'إخفاء المقارنة' : 'قارن'}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-8">
                <p className="text-sm font-bold text-slate-200">
                  لا توجد قطع في هذا القسم حالياً.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenShop('all');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-b from-[#fcd07c] to-[#efa13b] text-[#4e2a04] font-black text-xs shadow cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>تسوق الآن</span>
                </button>
              </div>
            )}
          </aside>

          {/* Left Column in RTL: Frosted Inventory Item Grid with Tier-Colored Slot Borders */}
          <section
            aria-label="شبكة القطع المملوكة"
            className="lg:col-span-8 rounded-3xl bg-slate-900/72 border border-white/25 p-4 shadow-2xl flex flex-col min-h-0"
          >
            {filteredEntries.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-12 text-center gap-3">
                <p className="text-sm font-bold text-slate-200">
                  لا تملك قطعاً في هذه الفئة بعد.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenShop('all');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-b from-[#fcd07c] to-[#efa13b] text-[#4e2a04] font-black text-xs shadow cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>فتح المتجر</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6 gap-2.5 overflow-y-auto pl-1 py-0.5 max-h-[54vh]">
                {filteredEntries.map((entry) => {
                  const selected = selectedItem?.id === entry.item.id;
                  const totalQty = entry.invCount + (entry.isEquipped ? 1 : 0);
                  const tierClasses = getTierTileStyle(entry.item.tier);

                  return (
                    <button
                      key={entry.item.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(entry.item.id);
                        setShowCompare(false);
                      }}
                      title={entry.item.nameAr}
                      className={`relative aspect-square rounded-2xl border-2 p-2 flex items-center justify-center transition-all cursor-pointer ${tierClasses} ${
                        selected
                          ? 'ring-2 ring-white scale-[1.03] shadow-lg'
                          : 'hover:brightness-110'
                      }`}
                    >
                      <ProductArtwork
                        item={entry.item}
                        className="w-full h-full rounded-xl bg-transparent"
                      />

                      {entry.isEquipped && (
                        <span
                          className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center shadow"
                          title="مركّب على المكتب"
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}

                      <span className="absolute bottom-1 left-2 text-[11px] font-mono-nums font-black text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">
                        ×{totalQty}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
