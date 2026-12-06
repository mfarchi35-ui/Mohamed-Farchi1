import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import * as THREE from 'three';
import {
  AlertTriangle,
  Armchair,
  ArrowRight,
  Box,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircuitBoard,
  Cpu,
  GitCompareArrows,
  HardDrive,
  Headphones,
  Heart,
  Keyboard,
  Lamp,
  Laptop,
  LayoutGrid,
  Lightbulb,
  MemoryStick,
  Mic,
  Monitor,
  Mouse,
  Palette,
  Rotate3d,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Speaker,
  Square,
  Star,
  Tablet,
  Tag,
  Tv,
  Video,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { CATALOG_ITEMS } from '../data/catalog';
import {
  STARTER_EQUIPPED,
  checkCompatibility,
  getDailyDealDiscount,
  getEffectivePrice,
} from '../game/economy';
import { buildPreviewModel } from '../game/models3d';
import { buildSpecTableRows, generateProductReviews } from '../game/reviews';
import { extractCatalogCategories, isShoppableItem, type CategoryMeta } from '../game/shopFilters';
import {
  SLOT_LABELS_AR,
  TIER_LABELS_AR,
  type CatalogItem,
  type EquippedSetup,
  type SlotType,
} from '../types/game';
import { ProductArtwork } from './ProductArtwork';

interface ProductDetailModalProps {
  item: CatalogItem;
  day: number;
  subscribers: number;
  inWishlist: boolean;
  inCompare: boolean;
  compareDisabled: boolean;
  balance?: number;
  cartCount?: number;
  equipped?: EquippedSetup;
  categories?: CategoryMeta[];
  onAddToCart: (itemId: string) => void;
  onToggleWishlist: (itemId: string) => void;
  onToggleCompare: (itemId: string) => void;
  onOpenCart?: () => void;
  onSelectCategory?: (cat: SlotType | 'all') => void;
  onSearch?: (query: string) => void;
  onSelectItem?: (item: CatalogItem) => void;
  onClose: () => void;
}

const SLOT_ICON_MAP: Record<SlotType, ComponentType<{ className?: string }>> = {
  case: Laptop,
  motherboard: CircuitBoard,
  cpu: Cpu,
  ram: MemoryStick,
  gpu: Box,
  storage: HardDrive,
  psu_cooling: Zap,
  monitor: Monitor,
  tv: Tv,
  camera: Camera,
  mic: Mic,
  headset: Headphones,
  speakers: Speaker,
  keyboard: Keyboard,
  mouse: Mouse,
  mousepad: Square,
  lights: Lightbulb,
  chair: Armchair,
  desk: Lamp,
  greenscreen: Palette,
  teleprompter: Video,
  capture_card: CircuitBoard,
  stream_deck: LayoutGrid,
  drawing_tablet: Tablet,
  ups: Zap,
  router: Wifi,
  decor: Sparkles,
};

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

export function ProductDetailModal({
  item,
  day,
  subscribers,
  inWishlist,
  inCompare,
  compareDisabled,
  balance,
  cartCount = 0,
  equipped = STARTER_EQUIPPED,
  categories,
  onAddToCart,
  onToggleWishlist,
  onToggleCompare,
  onOpenCart,
  onSelectCategory,
  onSearch,
  onSelectItem,
  onClose,
}: ProductDetailModalProps) {
  const previewMountRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const yawDeltaRef = useRef<number>(0);

  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [addedNotice, setAddedNotice] = useState(false);
  const [searchDraft, setSearchDraft] = useState('');

  const discountPct = getDailyDealDiscount(item.id, day);
  const effectivePrice = getEffectivePrice(item, day);
  const locked = item.unlockSubs ? subscribers < item.unlockSubs : false;
  const specRows = useMemo(() => buildSpecTableRows(item), [item]);
  const reviews = useMemo(() => generateProductReviews(item), [item]);
  const compatibility = useMemo(() => checkCompatibility(equipped, item), [equipped, item]);

  const catList = useMemo(
    () => categories ?? extractCatalogCategories(CATALOG_ITEMS),
    [categories],
  );

  const similarProducts = useMemo(() => {
    return CATALOG_ITEMS.filter(
      (c) => isShoppableItem(c) && c.category === item.category && c.id !== item.id,
    )
      .sort(
        (a, b) =>
          Math.abs(a.tier - item.tier) - Math.abs(b.tier - item.tier) ||
          b.rating - a.rating,
      )
      .slice(0, 7);
  }, [item.category, item.id, item.tier]);

  // Pair specRows two-per-row to match the 4-column striped technical table in the reference
  const pairedSpecs = useMemo(() => {
    const pairs: Array<[typeof specRows[number], typeof specRows[number] | null]> = [];
    for (let i = 0; i < Math.min(specRows.length, 6); i += 2) {
      pairs.push([specRows[i], specRows[i + 1] ?? null]);
    }
    return pairs;
  }, [specRows]);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [item.id]);

  useEffect(() => {
    if (viewMode !== '3d') return;
    const mount = previewMountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = mount.clientWidth || 360;
    const height = mount.clientHeight || 300;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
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
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 30);
    camera.position.set(1.55, 1.0, 1.92);
    camera.lookAt(0, 0, 0);

    const hemi = new THREE.HemisphereLight('#ffffff', '#334155', 1.55);
    const key = new THREE.DirectionalLight('#ffffff', 2.05);
    key.position.set(2.4, 3.6, 2.5);
    const rim = new THREE.DirectionalLight('#60a5fa', 1.05);
    rim.position.set(-2.5, 1.4, -2.0);
    scene.add(hemi, key, rim);

    const modelGroup = buildPreviewModel(item, isSoftwareGl);
    scene.add(modelGroup);

    let dragging = false;
    let lastX = 0;
    let userYaw = 0.42;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      userYaw += dx * 0.012;
    };
    const onPointerUp = () => {
      dragging = false;
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let rafId = 0;
    let timerId = 0;
    let disposed = false;

    const renderFrame = () => {
      if (disposed || !renderer) return;
      if (yawDeltaRef.current !== 0) {
        userYaw += yawDeltaRef.current;
        yawDeltaRef.current = 0;
      }
      if (!dragging) {
        userYaw += isSoftwareGl ? 0.02 : 0.008;
      }
      modelGroup.rotation.y = userYaw;
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(renderFrame);
        }, 70);
      } else {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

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
  }, [item, viewMode]);

  const handleAdd = () => {
    onAddToCart(item.id);
    setAddedNotice(true);
    window.setTimeout(() => setAddedNotice(false), 1800);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearch) {
      onSearch(searchDraft);
      onClose();
    }
  };

  const handleNudgeAngle = (dir: -1 | 1) => {
    if (viewMode !== '3d') {
      setViewMode('3d');
      return;
    }
    yawDeltaRef.current += dir * (Math.PI / 4);
  };

  const filledStars = Math.max(1, Math.min(5, Math.round(item.rating)));

  const compatibilityText = compatibility.compatible
    ? item.specs.formFactor
      ? `متوافق تماماً مع اللوحات الأم ${item.specs.formFactor} وتجهيزات استوديوك الحالي`
      : item.specs.ramType
        ? `متوافق تماماً مع معمارية ${item.specs.ramType} وجهازك الحالي`
        : 'متوافق تماماً مع مواصفات جهازك الحالي'
    : compatibility.warningsAr[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4 bg-slate-950/75 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`تفاصيل ${item.nameAr}`}
        className="w-full max-w-7xl h-[93vh] flex flex-col rounded-2xl bg-[#eef3f9] border border-slate-200 text-slate-900 shadow-2xl overflow-hidden"
      >
        {/* Top Royal Blue Storefront Header */}
        <header className="shrink-0 bg-gradient-to-l from-[#173f82] via-[#1f52a3] to-[#235ab3] text-white px-4 md:px-6 py-3 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-bold text-white cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>المتجر</span>
              </button>
              <div className="flex items-center gap-2 font-black text-lg tracking-tight whitespace-nowrap">
                <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4 text-amber-300" />
                </div>
                <span className="hidden sm:inline">أمازون تك</span>
              </div>
              {typeof balance === 'number' && (
                <div className="px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-xs flex items-center gap-1">
                  <span className="font-mono-nums font-extrabold text-emerald-300">
                    ${balance.toLocaleString('en-US')}
                  </span>
                </div>
              )}
            </div>

            {/* White Pill Search Bar */}
            <form onSubmit={handleSearchSubmit} className="flex-1 min-w-[190px] max-w-xl relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder="ابحث عن القطع التي تريدها..."
                aria-label="بحث في المتجر"
                className="w-full pr-4 pl-10 py-2 rounded-full bg-white text-sm text-slate-800 placeholder:text-slate-400 shadow-sm border border-white focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </form>

            {/* Cart Badge + Close */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (onOpenCart) {
                    onClose();
                    onOpenCart();
                  }
                }}
                aria-label="عرض سلة المشتريات"
                className="relative inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShoppingCart className="w-5 h-5" />
                <span className="text-xs font-bold hidden sm:inline">السلة</span>
                <span
                  className={`font-mono-nums min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center text-[11px] font-extrabold shadow-sm ${
                    cartCount > 0 ? 'bg-[#ef4444] text-white' : 'bg-white/25 text-white'
                  }`}
                >
                  {cartCount}
                </span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق تفاصيل المنتج"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable Store Product Page Body */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-3 md:px-6 py-4 space-y-5">
          {/* Category Icon Strip */}
          <div
            role="tablist"
            aria-label="تصنيفات المنتجات"
            className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_2px_10px_rgba(15,23,42,0.04)] px-3 pt-1.5 pb-0 flex items-center gap-1 overflow-x-auto"
          >
            {catList.map((cat) => {
              const active = cat.id === item.category;
              const Icon = SLOT_ICON_MAP[cat.id] ?? Box;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (onSelectCategory) {
                      onSelectCategory(cat.id);
                      onClose();
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-bold whitespace-nowrap shrink-0 border-b-[3px] transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1e3a8a] text-[#1e3a8a]'
                      : 'border-transparent text-slate-600 hover:text-[#1e3a8a]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{cat.labelAr}</span>
                </button>
              );
            })}
          </div>

          {/* Main 2-Column Product Showcase (RTL: Right Details, Left Image/3D Card) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Right Column: Title, Price, Level Badge, Specs Table, Compatibility, Pill Buttons, Reviews */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-4">
              {/* Top Title + Price + Level Badge Row */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#1e4b94] mb-0.5">
                      {item.brand} · {SLOT_LABELS_AR[item.category]}
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 leading-snug">
                      {item.nameAr}
                    </h2>
                  </div>

                  {discountPct > 0 && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-extrabold shadow-xs shrink-0">
                      <Tag className="w-3.5 h-3.5" />
                      <span>خصم اليوم -{discountPct}%</span>
                    </span>
                  )}
                </div>

                {/* Price + Rating + Sleek Level Badge */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-2xl font-mono-nums font-black text-slate-900">
                        ${effectivePrice.toLocaleString('en-US')}
                      </span>
                      {discountPct > 0 && (
                        <span className="text-sm font-mono-nums line-through text-slate-400">
                          ${item.price.toLocaleString('en-US')}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs">
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < filledStars
                                ? 'fill-current text-amber-400'
                                : 'text-slate-200 fill-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-mono-nums font-bold text-slate-700">
                        {item.reviewsCount.toLocaleString('en-US')} تقييم
                      </span>
                    </div>
                  </div>

                  {/* Glowing Navy-Cyan Level Badge matching screenshot */}
                  <div
                    className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-l from-[#102548] via-[#1b3c73] to-[#132c56] border border-cyan-400/50 text-white shadow-[0_4px_14px_rgba(30,75,148,0.28)]"
                    title={TIER_LABELS_AR[item.tier]}
                  >
                    <span className="text-xs font-extrabold tracking-wide text-blue-50">
                      المستوى {item.tier}
                    </span>
                    <span className="w-7 h-7 rounded-lg bg-cyan-400/20 border border-cyan-300/70 flex items-center justify-center font-mono-nums text-sm font-black text-cyan-200 shadow-inner">
                      {item.tier}
                    </span>
                  </div>
                </div>
              </div>

              {/* Technical Specifications Table */}
              <section aria-label="مواصفات المنتج" className="space-y-2">
                <h3 className="text-sm font-black text-slate-900">مواصفات المنتج</h3>
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                  <table className="w-full text-xs border-collapse">
                    <tbody>
                      {pairedSpecs.map(([leftSpec, rightSpec], idx) => (
                        <tr
                          key={leftSpec.labelAr}
                          className={idx % 2 === 1 ? 'bg-slate-50/80' : 'bg-white'}
                        >
                          <td className="py-2.5 px-3 text-slate-500 font-semibold border-b border-slate-100 whitespace-nowrap">
                            {leftSpec.labelAr}:
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-900 border-b border-l border-slate-100 font-mono-nums">
                            {leftSpec.value}
                          </td>
                          {rightSpec ? (
                            <>
                              <td className="py-2.5 px-3 text-slate-500 font-semibold border-b border-slate-100 whitespace-nowrap hidden sm:table-cell">
                                {rightSpec.labelAr}:
                              </td>
                              <td className="py-2.5 px-3 font-bold text-slate-900 border-b border-slate-100 font-mono-nums hidden sm:table-cell">
                                {rightSpec.value}
                              </td>
                            </>
                          ) : (
                            <td colSpan={2} className="border-b border-slate-100 hidden sm:table-cell" />
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Real Compatibility Status Banner */}
              <div
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-xs font-bold ${
                  compatibility.compatible
                    ? 'bg-emerald-50 border-emerald-300/80 text-emerald-800'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                {compatibility.compatible ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                )}
                <span className="leading-snug">{compatibilityText}</span>
              </div>

              {/* Action Pill Buttons matching screenshot */}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={locked}
                  onClick={handleAdd}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-full bg-gradient-to-b from-[#f6a64c] to-[#e78b2d] hover:brightness-105 disabled:bg-slate-200 disabled:text-slate-500 text-white font-extrabold text-sm shadow-[0_3px_10px_rgba(231,139,45,0.34)] transition-all cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>
                    {locked
                      ? `يتطلب ${item.unlockSubs?.toLocaleString('en-US')} مشترك`
                      : addedNotice
                        ? 'تمت الإضافة إلى السلة!'
                        : 'أضف للسلة'}
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={compareDisabled && !inCompare}
                    onClick={() => onToggleCompare(item.id)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-full text-xs font-extrabold border transition-colors cursor-pointer disabled:opacity-40 ${
                      inCompare
                        ? 'bg-[#1e4b94] border-[#1e4b94] text-white'
                        : 'bg-white border-[#1e4b94]/45 text-[#1e4b94] hover:border-[#1e4b94] hover:bg-blue-50/50'
                    }`}
                  >
                    <GitCompareArrows className="w-4 h-4" />
                    <span>{inCompare ? 'محدد للمقارنة' : 'قارن'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleWishlist(item.id)}
                    aria-label={inWishlist ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-full text-xs font-extrabold border transition-colors cursor-pointer ${
                      inWishlist
                        ? 'bg-rose-50 border-rose-300 text-rose-600'
                        : 'bg-white border-slate-300 text-slate-700 hover:border-rose-300 hover:text-rose-600'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${inWishlist ? 'fill-current' : ''}`} />
                    <span>{inWishlist ? 'في المفضلة' : 'المفضلة'}</span>
                  </button>
                </div>
              </div>

              {/* Customer Reviews (3 compact columns matching reference) */}
              <section aria-label="آراء العملاء" className="space-y-2 pt-1">
                <h3 className="text-sm font-black text-slate-900">آراء العملاء</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {reviews.map((rev) => (
                    <article
                      key={rev.id}
                      className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-extrabold text-slate-900 truncate">{rev.author}</span>
                        <span className="text-[10px] text-slate-400 shrink-0">{rev.dateAr}</span>
                      </div>
                      <div className="flex items-center gap-0.5 text-amber-400">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3 h-3 fill-current" />
                        ))}
                      </div>
                      <p className="text-slate-600 leading-snug line-clamp-2">{rev.commentAr}</p>
                    </article>
                  ))}
                </div>
              </section>
            </div>

            {/* Left Column: Clean White Product Image & Interactive 3D Showcase Card */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col justify-between gap-3">
              <div
                className="relative flex-1 min-h-[280px] sm:min-h-[340px] rounded-xl overflow-hidden flex items-center justify-center"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 50% 45%, rgba(219, 234, 254, 0.45) 0%, #ffffff 74%)',
                }}
              >
                {viewMode === '3d' ? (
                  <div
                    ref={previewMountRef}
                    data-testid="product-3d-preview"
                    className="w-full h-full min-h-[280px] cursor-grab active:cursor-grabbing"
                  />
                ) : (
                  <ProductArtwork item={item} variant="light" className="w-full h-full min-h-[280px]" />
                )}

                {item.isBestSeller && (
                  <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#1e4b94] text-white text-[11px] font-extrabold shadow-xs">
                    الأكثر مبيعاً
                  </span>
                )}
              </div>

              {/* Carousel & 3D Interactive Controls underneath image */}
              <div className="flex flex-col items-center gap-2 pt-1">
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleNudgeAngle(1)}
                    aria-label="تدوير يميناً"
                    className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('3d')}
                    aria-label="عرض مجسم 3D"
                    className={`px-3 py-1 rounded-lg border text-xs font-extrabold flex items-center gap-1 cursor-pointer transition-colors ${
                      viewMode === '3d'
                        ? 'bg-[#1e4b94] border-[#1e4b94] text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Rotate3d className="w-3.5 h-3.5" />
                    <span>3D</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('2d')}
                    aria-label="عرض صورة المنتج"
                    className={`px-3 py-1 rounded-lg border text-xs font-extrabold cursor-pointer transition-colors ${
                      viewMode === '2d'
                        ? 'bg-[#1e4b94] border-[#1e4b94] text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    صورة
                  </button>

                  <button
                    type="button"
                    onClick={() => handleNudgeAngle(-1)}
                    aria-label="تدوير يساراً"
                    className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setViewMode(viewMode === '3d' ? '2d' : '3d')}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700 hover:text-[#1e4b94] cursor-pointer"
                >
                  <Rotate3d className="w-4 h-4 text-[#1e4b94]" />
                  <span>
                    {viewMode === '3d'
                      ? 'استعراض 3D تفاعلي · اسحب للتدوير'
                      : 'اضغط للتبديل إلى استعراض 3D تفاعلي'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Similar Products Row */}
          {similarProducts.length > 0 && (
            <section aria-label="منتجات مشابهة" className="space-y-3 pt-2">
              <h3 className="text-base font-black text-slate-900">منتجات مشابهة</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {similarProducts.map((sim) => {
                  const simPrice = getEffectivePrice(sim, day);
                  const simStars = Math.max(1, Math.min(5, Math.round(sim.rating)));
                  return (
                    <button
                      key={sim.id}
                      type="button"
                      onClick={() => onSelectItem?.(sim)}
                      className="text-right flex flex-col justify-between rounded-2xl bg-white border border-slate-200/90 p-2.5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] hover:shadow-[0_8px_20px_rgba(30,75,148,0.12)] hover:-translate-y-0.5 transition-all cursor-pointer"
                    >
                      <ProductArtwork item={sim} variant="light" className="h-24 w-full mb-2" />
                      <div className="space-y-1">
                        <div className="text-xs font-extrabold text-slate-900 line-clamp-1">
                          {sim.nameAr}
                        </div>
                        <div className="flex items-center gap-0.5">
                          <span className="text-[10px] font-mono-nums text-slate-500 ml-1">
                            {sim.tier}
                          </span>
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              className={`w-2.5 h-2.5 ${
                                idx < simStars
                                  ? 'fill-current text-amber-400'
                                  : 'text-slate-200 fill-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="text-sm font-mono-nums font-black text-slate-900">
                          ${simPrice.toLocaleString('en-US')}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
