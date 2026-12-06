import { useMemo, useState, type ComponentType } from 'react';
import {
  AlertCircle,
  Armchair,
  ArrowRight,
  Box,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircuitBoard,
  Cpu,
  Eye,
  Flame,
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
  Minus,
  Monitor,
  Mouse,
  Package,
  Palette,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Speaker,
  Square,
  Star,
  Tablet,
  Tag,
  Truck,
  Tv,
  Video,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { CATALOG_ITEMS, getCatalogItem } from '../data/catalog';
import {
  EXPRESS_SHIPPING_FEE,
  getDailyDealDiscount,
  getEffectivePrice,
} from '../game/economy';
import {
  extractCatalogBrands,
  extractCatalogCategories,
  extractTypeOptions,
  filterAndSortCatalogItems,
  isShoppableItem,
  type CostBracket,
  type ShopSection,
  type SortMode,
  type TierGroup,
} from '../game/shopFilters';
import {
  SLOT_LABELS_AR,
  TIER_LABELS_AR,
  type CatalogItem,
  type DeliveryOrder,
  type EquippedSetup,
  type ItemTier,
  type OrderStatus,
  type ShippingMethod,
  type SlotType,
} from '../types/game';
import { OrderTrackingView } from './OrderTrackingView';
import { ProductArtwork } from './ProductArtwork';
import { ProductDetailModal } from './ProductDetailModal';

interface ShopModalProps {
  balance: number;
  subscribers: number;
  day: number;
  wishlist: string[];
  equipped?: EquippedSetup;
  initialCategory?: SlotType | 'all';
  orders: DeliveryOrder[];
  onToggleWishlist: (itemId: string) => void;
  onCheckout: (
    itemIds: string[],
    shippingMethod: ShippingMethod,
  ) => { ok: true } | { ok: false; errorAr: string };
  onClose: () => void;
}

const ORDER_STATUS_AR: Record<OrderStatus, string> = {
  placed: 'تم تأكيد الطلب',
  shipped: 'تم الشحن',
  out_for_delivery: 'في طريق التوصيل',
  delivered: 'تم التوصيل عند الباب!',
  unboxed: 'تم الفتح',
};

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

function formatStatSummary(item: CatalogItem): string {
  const parts: string[] = [];
  if (item.stats.pcPower) parts.push(`قوة +${item.stats.pcPower}`);
  if (item.stats.editSpeed && item.stats.editSpeed > 1) parts.push(`مونتاج ×${item.stats.editSpeed}`);
  if (item.stats.videoQuality) parts.push(`فيديو +${item.stats.videoQuality}`);
  if (item.stats.audioQuality) parts.push(`صوت +${item.stats.audioQuality}`);
  if (item.stats.viewBoost) parts.push(`جاذبية +${item.stats.viewBoost}%`);
  if (item.stats.styleScore) parts.push(`أناقة +${item.stats.styleScore}`);
  if (parts.length === 0) {
    parts.push(`أداء ${item.stats.performance}`, `جودة ${item.stats.quality}`);
  }
  return parts.slice(0, 2).join(' · ');
}

function DealMonitorGraphic() {
  return (
    <svg
      viewBox="0 0 140 110"
      className="w-28 h-22 sm:w-32 sm:h-24 shrink-0 drop-shadow-[0_10px_18px_rgba(9,19,43,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dealCardBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#dbeafe" />
        </linearGradient>
        <linearGradient id="dealScreenBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      <g transform="rotate(-7 70 55)">
        <rect x="20" y="10" width="100" height="90" rx="16" fill="url(#dealCardBg)" />
        <rect x="33" y="24" width="74" height="48" rx="7" fill="url(#dealScreenBg)" />
        <rect x="63" y="72" width="14" height="10" rx="2" fill="#475569" />
        <rect x="52" y="81" width="36" height="5" rx="2.5" fill="#64748b" />
        <g transform="rotate(-10 70 48)">
          <rect x="44" y="34" width="52" height="24" rx="5" fill="#f97316" />
          <text
            x="70"
            y="50"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="13"
            fontWeight="900"
            fontFamily="sans-serif"
          >
            SALE
          </text>
        </g>
      </g>
      <polygon points="10,30 19,24 16,35" fill="#fb923c" />
      <polygon points="124,25 135,20 129,32" fill="#fb923c" />
      <polygon points="122,74 134,79 124,84" fill="#60a5fa" />
    </svg>
  );
}

export function ShopModal({
  balance,
  subscribers,
  day,
  wishlist,
  equipped,
  initialCategory = 'all',
  orders,
  onToggleWishlist,
  onCheckout,
  onClose,
}: ShopModalProps) {
  const [section, setSection] = useState<ShopSection>('all');
  const [category, setCategory] = useState<SlotType | 'all'>(initialCategory);
  const [search, setSearch] = useState('');
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [tierFilter, setTierFilter] = useState<number>(0);
  const [tierGroups, setTierGroups] = useState<TierGroup[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [costBracket, setCostBracket] = useState<CostBracket>('all');
  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortMode>('featured');
  const [cart, setCart] = useState<string[]>([]);
  const [shippingMethod, setShippingMethod] = useState<ShippingMethod>('standard');
  const [activeView, setActiveView] = useState<'catalog' | 'cart' | 'tracking'>('catalog');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [openGroups, setOpenGroups] = useState({
    price: true,
    brand: true,
    tier: true,
    extra: false,
  });
  const [detailItem, setDetailItem] = useState<CatalogItem | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [checkoutMsg, setCheckoutMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const dynamicCategories = useMemo(() => extractCatalogCategories(CATALOG_ITEMS), []);
  const totalShoppableCount = useMemo(
    () => CATALOG_ITEMS.filter((i) => isShoppableItem(i)).length,
    [],
  );
  const allBrands = useMemo(() => extractCatalogBrands(CATALOG_ITEMS), []);
  const maxCatalogPrice = useMemo(
    () =>
      CATALOG_ITEMS.reduce(
        (max, item) => (isShoppableItem(item) ? Math.max(max, item.price) : max),
        5000,
      ),
    [],
  );
  const typeOptions = useMemo(
    () => extractTypeOptions(CATALOG_ITEMS, category),
    [category],
  );

  const dailyDealsCount = useMemo(
    () =>
      CATALOG_ITEMS.filter(
        (item) => isShoppableItem(item) && getDailyDealDiscount(item.id, day) > 0,
      ).length,
    [day],
  );

  const handleSelectCategory = (nextCat: SlotType | 'all') => {
    setCategory(nextCat);
    setTypeFilter('all');
    setActiveView('catalog');
  };

  const toggleBrand = (brand: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand],
    );
  };

  const toggleTierGroup = (group: TierGroup) => {
    setTierFilter(0);
    setTierGroups((prev) =>
      prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group],
    );
  };

  const parsedMinPrice = minPriceInput.trim() === '' ? null : Number(minPriceInput);
  const parsedMaxPrice = maxPriceInput.trim() === '' ? null : Number(maxPriceInput);
  const sliderMaxValue =
    parsedMaxPrice !== null && !Number.isNaN(parsedMaxPrice)
      ? Math.min(maxCatalogPrice, Math.max(0, parsedMaxPrice))
      : maxCatalogPrice;

  const hasActiveFilters =
    section !== 'all' ||
    category !== 'all' ||
    search.trim() !== '' ||
    selectedBrands.length > 0 ||
    tierFilter !== 0 ||
    tierGroups.length > 0 ||
    typeFilter !== 'all' ||
    costBracket !== 'all' ||
    minPriceInput.trim() !== '' ||
    maxPriceInput.trim() !== '';

  const resetFilters = () => {
    setSection('all');
    setCategory('all');
    setSearch('');
    setSelectedBrands([]);
    setTierFilter(0);
    setTierGroups([]);
    setTypeFilter('all');
    setCostBracket('all');
    setMinPriceInput('');
    setMaxPriceInput('');
  };

  const filteredItems = useMemo(
    () =>
      filterAndSortCatalogItems(CATALOG_ITEMS, {
        section,
        category,
        search,
        brand: 'all',
        brands: selectedBrands,
        tier: tierFilter,
        tierGroups,
        typeFilter,
        costBracket,
        minPrice: parsedMinPrice,
        maxPrice: parsedMaxPrice,
        sortBy,
        day,
        balance,
        wishlist,
      }),
    [
      section,
      category,
      search,
      selectedBrands,
      tierFilter,
      tierGroups,
      typeFilter,
      costBracket,
      parsedMinPrice,
      parsedMaxPrice,
      sortBy,
      day,
      balance,
      wishlist,
    ],
  );

  const cartItems = useMemo(
    () => cart.map((id) => getCatalogItem(id)).filter((x): x is CatalogItem => Boolean(x)),
    [cart],
  );

  const groupedCartItems = useMemo(() => {
    const map = new Map<string, { item: CatalogItem; quantity: number }>();
    for (const item of cartItems) {
      const existing = map.get(item.id);
      if (existing) {
        existing.quantity += 1;
      } else {
        map.set(item.id, { item, quantity: 1 });
      }
    }
    return Array.from(map.values());
  }, [cartItems]);

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, i) => sum + getEffectivePrice(i, day), 0),
    [cartItems, day],
  );
  const shippingFee = cartItems.length > 0 && shippingMethod === 'express' ? EXPRESS_SHIPPING_FEE : 0;
  const cartTotal = cartSubtotal + shippingFee;
  const insufficientBalance = cartItems.length > 0 && balance < cartTotal;

  const compareItems = useMemo(
    () => compareIds.map((id) => getCatalogItem(id)).filter((x): x is CatalogItem => Boolean(x)),
    [compareIds],
  );

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'unboxed').slice(-4).reverse(),
    [orders],
  );

  const addToCart = (id: string) => {
    setCheckoutMsg(null);
    setCart((prev) => [...prev, id]);
  };

  const decrementCartItem = (id: string) => {
    setCheckoutMsg(null);
    setCart((prev) => {
      const idx = prev.lastIndexOf(id);
      if (idx === -1) return prev;
      return [...prev.slice(0, idx), ...prev.slice(idx + 1)];
    });
  };

  const removeAllOfCartItem = (id: string) => {
    setCheckoutMsg(null);
    setCart((prev) => prev.filter((itemId) => itemId !== id));
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handlePay = () => {
    const res = onCheckout(cart, shippingMethod);
    if (res.ok) {
      setCart([]);
      setCheckoutMsg(null);
      setSelectedOrderId(null);
      setActiveView('tracking');
    } else {
      setCheckoutMsg({ type: 'err', text: res.errorAr });
    }
  };

  const visibleBrands = showAllBrands ? allBrands : allBrands.slice(0, 7);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2 md:p-4 bg-slate-950/75 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="متجر أمازون التقني"
        className="w-full max-w-7xl h-[93vh] flex flex-col rounded-2xl bg-[#eef3f9] border border-slate-200 text-slate-900 shadow-2xl overflow-hidden"
      >
        {/* Top Royal Blue Header */}
        <header className="shrink-0 bg-gradient-to-l from-[#173f82] via-[#1f52a3] to-[#235ab3] text-white px-4 md:px-6 py-3 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Store Logo + Balance */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="flex items-center gap-2 font-black text-lg tracking-tight whitespace-nowrap">
                <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4 text-amber-300" />
                </div>
                <span>أمازون تك</span>
              </div>
              <div className="px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-xs flex items-center gap-1.5">
                <span className="text-blue-100 hidden sm:inline">الرصيد:</span>
                <span className="font-mono-nums font-extrabold text-emerald-300">
                  ${balance.toLocaleString('en-US')}
                </span>
              </div>
            </div>

            {/* Center White Pill Search Bar */}
            <div className="flex-1 min-w-[210px] max-w-xl relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (activeView !== 'catalog') setActiveView('catalog');
                }}
                placeholder="ابحث عن القطع التي تريدها..."
                aria-label="بحث في المتجر"
                className="w-full pr-4 pl-10 py-2 rounded-full bg-white text-sm text-slate-800 placeholder:text-slate-400 shadow-sm border border-white focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="مسح البحث"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Compare, Track Order, Cart with Red Badge, Close */}
            <div className="flex items-center gap-2 shrink-0">
              {compareIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCompareModal(true)}
                  disabled={compareIds.length < 2}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-50 border border-white/25 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  <GitCompareArrows className="w-3.5 h-3.5" />
                  <span>مقارنة ({compareIds.length}/3)</span>
                </button>
              )}

              {activeOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveView((v) => (v === 'tracking' ? 'catalog' : 'tracking'))
                  }
                  aria-label="تتبع الطلبات"
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    activeView === 'tracking'
                      ? 'bg-white text-[#1e4b94] border-white'
                      : 'bg-white/12 hover:bg-white/20 border-white/20 text-white'
                  }`}
                >
                  <Truck className="w-4 h-4" />
                  <span className="hidden sm:inline">تتبع الطلب</span>
                  <span className="font-mono-nums px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                    {activeOrders.length}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveView((v) => (v === 'cart' ? 'catalog' : 'cart'))}
                aria-label="عرض سلة المشتريات"
                className="relative inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShoppingCart className="w-5 h-5" />
                <span className="text-xs font-bold hidden sm:inline">السلة</span>
                <span
                  className={`font-mono-nums min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center text-[11px] font-extrabold shadow-sm ${
                    cart.length > 0
                      ? 'bg-[#ef4444] text-white'
                      : 'bg-white/25 text-white'
                  }`}
                >
                  {cart.length}
                </span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق المتجر"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Scrollable Store Workspace + Cart Drawer */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <div className="flex-1 overflow-y-auto px-3 md:px-6 py-4 space-y-4">
            {/* Horizontal Category Icon Strip */}
            <div
              role="tablist"
              aria-label="تصنيفات المنتجات"
              className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_2px_10px_rgba(15,23,42,0.04)] px-3 pt-1.5 pb-0 flex items-center gap-1 overflow-x-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={category === 'all'}
                onClick={() => handleSelectCategory('all')}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-bold whitespace-nowrap shrink-0 border-b-[3px] transition-colors cursor-pointer ${
                  category === 'all'
                    ? 'border-[#1e3a8a] text-[#1e3a8a]'
                    : 'border-transparent text-slate-600 hover:text-[#1e3a8a]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>الكل</span>
                <span className="text-[10px] text-slate-400 font-mono-nums">({totalShoppableCount})</span>
              </button>

              {dynamicCategories.map((cat) => {
                const active = cat.id === category;
                const Icon = SLOT_ICON_MAP[cat.id] ?? Box;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectCategory(cat.id)}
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

            {/* Live Order Tracker Strip (clickable to open Order Tracking view) */}
            {activeOrders.length > 0 && activeView !== 'tracking' && (
              <div className="px-4 py-2.5 rounded-2xl bg-blue-50 border border-blue-200/80 flex flex-wrap items-center gap-2.5 text-xs">
                <div className="flex items-center gap-1.5 font-extrabold text-[#1e4b94]">
                  <Truck className="w-4 h-4" />
                  <span>تتبع الطلبات:</span>
                </div>
                {activeOrders.map((ord) => {
                  const first = getCatalogItem(ord.itemIds[0]);
                  return (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => {
                        setSelectedOrderId(ord.id);
                        setActiveView('tracking');
                      }}
                      className="flex items-center gap-2 px-3 py-1 rounded-full bg-white hover:bg-blue-100/60 border border-blue-200 shadow-xs cursor-pointer transition-colors"
                    >
                      <Package className="w-3.5 h-3.5 text-[#1e4b94]" />
                      <span className="text-slate-800 font-bold">
                        {first?.nameAr ?? 'طلبية'}
                        {ord.itemIds.length > 1 ? ` (+${ord.itemIds.length - 1})` : ''}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        ({ord.shippingMethod === 'express' ? 'سريع' : 'عادي'})
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={
                          ord.status === 'delivered'
                            ? 'text-emerald-600 font-extrabold'
                            : 'text-amber-600 font-bold'
                        }
                      >
                        {ORDER_STATUS_AR[ord.status]}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Store Content: Order Tracking Page OR Cart & Checkout Page OR Catalog Grid + Filter Sidebar */}
            {activeView === 'tracking' ? (
              <OrderTrackingView
                orders={activeOrders.length > 0 ? activeOrders : orders.slice(-4).reverse()}
                selectedOrderId={selectedOrderId}
                onSelectOrder={setSelectedOrderId}
                onBackToShop={() => setActiveView('catalog')}
                onReturnToStudio={onClose}
              />
            ) : activeView === 'cart' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Order Summary & Payment Card (First in RTL = Right column matching screenshot) */}
                <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
                  <h2 className="text-lg font-black text-slate-900 text-center pb-3 border-b border-slate-100">
                    ملخص الطلب
                  </h2>

                  <div className="flex items-center justify-between text-sm pb-3 border-b border-slate-100">
                    <span className="text-slate-600 font-bold">المجموع الفرعي</span>
                    <span className="font-mono-nums font-extrabold text-slate-900">
                      ${cartSubtotal.toLocaleString('en-US')}
                    </span>
                  </div>

                  {/* Delivery Options */}
                  <div className="space-y-2.5 pb-3 border-b border-slate-100">
                    <div className="text-sm font-black text-slate-900 text-right">خيارات التوصيل</div>

                    <label className="flex items-center justify-between gap-2 text-xs cursor-pointer py-1">
                      <span className="font-mono-nums font-bold text-emerald-600">مجاني</span>
                      <span className="flex items-center gap-2 font-bold text-slate-700">
                        <span>عادي (10 ثوانٍ)</span>
                        <input
                          type="radio"
                          name="shipping"
                          checked={shippingMethod === 'standard'}
                          onChange={() => setShippingMethod('standard')}
                          className="accent-[#1e4b94] w-4 h-4 cursor-pointer"
                        />
                      </span>
                    </label>

                    <label className="flex items-center justify-between gap-2 text-xs cursor-pointer py-1">
                      <span className="font-mono-nums font-bold text-slate-700">
                        +${EXPRESS_SHIPPING_FEE.toLocaleString('en-US')}
                      </span>
                      <span className="flex items-center gap-2 font-bold text-slate-700">
                        <span className="inline-flex items-center gap-1">
                          <Zap className="w-3.5 h-3.5 text-amber-500" />
                          <span>سريع (5 ثوانٍ)</span>
                        </span>
                        <input
                          type="radio"
                          name="shipping"
                          checked={shippingMethod === 'express'}
                          onChange={() => setShippingMethod('express')}
                          className="accent-[#1e4b94] w-4 h-4 cursor-pointer"
                        />
                      </span>
                    </label>
                  </div>

                  {/* Total & Current Balance */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-base">
                      <span className="font-black text-slate-900">المجموع الكلي</span>
                      <span className="font-mono-nums font-black text-slate-900">
                        ${cartTotal.toLocaleString('en-US')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100/90 text-sm">
                      <span className="font-extrabold text-slate-800">الرصيد الحالي</span>
                      <span
                        className={`font-mono-nums font-black ${
                          insufficientBalance ? 'text-rose-600' : 'text-slate-900'
                        }`}
                      >
                        ${balance.toLocaleString('en-US')}
                      </span>
                    </div>
                  </div>

                  {/* Green Pay Button matching screenshot */}
                  <button
                    type="button"
                    disabled={cartItems.length === 0}
                    onClick={handlePay}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#4ea864] hover:bg-[#439657] disabled:opacity-45 disabled:cursor-not-allowed text-white font-extrabold text-sm shadow-xs transition-colors cursor-pointer"
                  >
                    ادفع الآن
                  </button>

                  {/* Insufficient Funds / Feedback Banner */}
                  {insufficientBalance && (
                    <div className="rounded-xl bg-[#fef7e0] border border-[#f5dfa0] text-[#7c5812] px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold">
                      <AlertCircle className="w-4 h-4 text-[#b47b14] shrink-0" />
                      <span>تنبيه: الرصيد غير كافٍ لإتمام العملية.</span>
                    </div>
                  )}

                  {checkoutMsg && (
                    <div
                      className={`p-3 rounded-xl text-xs leading-relaxed border font-bold flex items-start gap-2 ${
                        checkoutMsg.type === 'ok'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-[#fef7e0] border-[#f5dfa0] text-[#7c5812]'
                      }`}
                    >
                      {checkoutMsg.type === 'ok' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#b47b14]" />
                      )}
                      <span>{checkoutMsg.text}</span>
                    </div>
                  )}
                </aside>

                {/* Cart Items Column (Second in RTL = Left column matching screenshot) */}
                <section aria-label="سلة التسوق" className="lg:col-span-8 space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-xl font-black text-slate-900">
                      سلة التسوق ({cartItems.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveView('catalog')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 hover:border-[#1e4b94] text-[#1e4b94] text-xs font-extrabold shadow-xs cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      <span>مواصلة التسوق</span>
                    </button>
                  </div>

                  {groupedCartItems.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-3 shadow-xs">
                      <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
                      <p className="text-sm font-bold text-slate-600">
                        سلة التسوق فارغة حالياً. أضف قطعاً لتطوير استوديوك!
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveView('catalog')}
                        className="px-5 py-2 rounded-full bg-gradient-to-b from-[#f6a64c] to-[#e78b2d] text-white font-extrabold text-xs shadow-sm cursor-pointer"
                      >
                        تصفح المنتجات
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {groupedCartItems.map(({ item, quantity }) => {
                        const unitPrice = getEffectivePrice(item, day);
                        const lineTotal = unitPrice * quantity;
                        return (
                          <div
                            key={item.id}
                            className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_2px_8px_rgba(15,23,42,0.04)] px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4"
                          >
                            {/* Delete button (Right edge in RTL matching screenshot) */}
                            <button
                              type="button"
                              aria-label={`إزالة ${item.nameAr}`}
                              onClick={() => removeAllOfCartItem(item.id)}
                              className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-rose-300 hover:text-rose-600 text-slate-500 text-xs font-bold transition-colors cursor-pointer shrink-0"
                            >
                              حذف
                            </button>

                            {/* Title, Price & Quantity Stepper */}
                            <div className="flex-1 min-w-[160px] flex flex-col items-end sm:items-center gap-2">
                              <div className="w-full text-right">
                                <button
                                  type="button"
                                  onClick={() => setDetailItem(item)}
                                  className="text-sm font-extrabold text-slate-900 hover:text-[#1e4b94] cursor-pointer text-right"
                                >
                                  {item.nameAr}
                                </button>
                                <div className="text-xs font-mono-nums font-bold text-[#1e4b94] mt-0.5">
                                  ${lineTotal.toLocaleString('en-US')}
                                  {quantity > 1 && (
                                    <span className="text-[11px] text-slate-400 font-normal mr-1.5">
                                      (${unitPrice.toLocaleString('en-US')} × {quantity})
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2.5 self-end sm:self-start">
                                <button
                                  type="button"
                                  aria-label={`زيادة كمية ${item.nameAr}`}
                                  onClick={() => addToCart(item.id)}
                                  className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                                <span className="w-6 text-center text-sm font-mono-nums font-extrabold text-slate-900">
                                  {quantity}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`إنقاص كمية ${item.nameAr}`}
                                  onClick={() => decrementCartItem(item.id)}
                                  className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Clean Product Artwork (Left edge in RTL matching screenshot) */}
                            <button
                              type="button"
                              onClick={() => setDetailItem(item)}
                              aria-label={`معاينة ${item.nameAr}`}
                              className="shrink-0 cursor-pointer"
                            >
                              <ProductArtwork
                                item={item}
                                variant="light"
                                className="w-24 h-16 rounded-xl shrink-0"
                              />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            ) : (
            <div className="flex flex-col lg:flex-row gap-4 items-start">
              {/* Main Column: Daily Deals Banner + Quick Section Tabs + 4-Column Product Grid */}
              <div className="flex-1 min-w-0 w-full space-y-4">
                {/* Daily Deals Hero Banner */}
                <section
                  aria-label="عروض اليوم"
                  className="rounded-2xl bg-gradient-to-l from-[#143166] via-[#1c4691] to-[#275cb5] text-white px-5 py-3.5 shadow-md flex items-center justify-between gap-4 overflow-hidden"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-xl sm:text-2xl font-black tracking-tight">عروض اليوم</h2>
                      <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold text-blue-100 font-mono-nums">
                        {dailyDealsCount} عرض نشط · اليوم {day}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-blue-100/90">
                      خصومات يومية متجددة على أشهر المعالجات والشاشات ومعدات البث حتى 30%.
                    </p>
                    <div className="pt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSection(section === 'deals' ? 'all' : 'deals')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-b from-[#f6a64c] to-[#e78b2d] hover:brightness-105 text-white font-extrabold text-xs shadow-sm cursor-pointer whitespace-nowrap"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        <span>{section === 'deals' ? 'عرض جميع المنتجات' : 'تصفح عروض اليوم'}</span>
                      </button>
                    </div>
                  </div>

                  <DealMonitorGraphic />
                </section>

                {/* Highlight Section Tabs + Sort & Mobile Filter Trigger */}
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {(
                      [
                        { id: 'all', label: 'كل المنتجات', icon: ShoppingBag },
                        { id: 'best_sellers', label: 'الأكثر مبيعاً', icon: Flame },
                        { id: 'deals', label: 'عروض اليوم', icon: Tag },
                        { id: 'new_arrivals', label: 'وصل حديثاً', icon: Sparkles },
                        { id: 'wishlist', label: `المفضلة (${wishlist.length})`, icon: Heart },
                      ] as const
                    ).map(({ id, label, icon: Icon }) => {
                      const active = section === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setSection(id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#1e4b94] text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowMobileFilters((v) => !v)}
                      className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>تصفية</span>
                    </button>

                    <span
                      data-testid="shop-results-count"
                      className="text-xs font-bold text-slate-500 font-mono-nums whitespace-nowrap"
                    >
                      {filteredItems.length} منتج
                    </span>

                    <select
                      aria-label="ترتيب المنتجات"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortMode)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold focus:outline-none focus:border-[#1e4b94]"
                    >
                      <option value="featured">الأبرز والأكثر مبيعاً</option>
                      <option value="price_asc">السعر: من الأرخص للأغلى</option>
                      <option value="price_desc">السعر: من الأغلى للأرخص</option>
                      <option value="tier_desc">الأعلى فئة وأداءً</option>
                      <option value="rating_desc">الأعلى تقييماً</option>
                      <option value="deal_desc">أكبر خصم اليوم</option>
                    </select>
                  </div>
                </div>

                {/* Product Grid */}
                {filteredItems.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 py-16 px-4 text-center space-y-3 shadow-xs">
                    <p className="text-slate-600 text-sm font-semibold">
                      لا توجد منتجات مطابقة لخيارات البحث والفلاتر الحالية.
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="px-5 py-2 rounded-full bg-gradient-to-b from-[#f6a64c] to-[#e78b2d] text-white font-bold text-xs shadow-sm cursor-pointer"
                      >
                        عرض جميع المنتجات
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {filteredItems.map((item) => {
                      const locked = item.unlockSubs ? subscribers < item.unlockSubs : false;
                      const discountPct = getDailyDealDiscount(item.id, day);
                      const effectivePrice = getEffectivePrice(item, day);
                      const canAfford = balance >= effectivePrice;
                      const isWish = wishlist.includes(item.id);
                      const isCompare = compareIds.includes(item.id);
                      const filledStars = Math.max(1, Math.min(5, Math.round(item.rating)));

                      return (
                        <article
                          key={item.id}
                          className="group flex flex-col rounded-2xl bg-white border border-slate-200/90 shadow-[0_2px_10px_rgba(15,23,42,0.04)] hover:shadow-[0_10px_24px_rgba(30,75,148,0.12)] hover:-translate-y-0.5 transition-all p-3.5"
                        >
                          {/* Clean Light Product Visual */}
                          <div className="relative mb-2.5">
                            <button
                              type="button"
                              onClick={() => setDetailItem(item)}
                              aria-label={`عرض تفاصيل ${item.nameAr}`}
                              className="w-full block cursor-pointer"
                            >
                              <ProductArtwork
                                item={item}
                                variant="light"
                                className="h-32 w-full"
                              />
                            </button>

                            {discountPct > 0 && (
                              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold shadow-xs">
                                -{discountPct}%
                              </span>
                            )}
                            {item.isBestSeller && discountPct === 0 && (
                              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#1e4b94] text-white text-[10px] font-extrabold shadow-xs">
                                الأكثر مبيعاً
                              </span>
                            )}

                            {/* Subtle Quick Action Icons (Wishlist, Compare, 3D Preview) */}
                            <div className="absolute top-2 left-2 flex flex-col gap-1">
                              <button
                                type="button"
                                onClick={() => onToggleWishlist(item.id)}
                                aria-label={isWish ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                                className={`p-1.5 rounded-full border shadow-xs cursor-pointer transition-colors ${
                                  isWish
                                    ? 'bg-rose-500 border-rose-500 text-white'
                                    : 'bg-white/90 border-slate-200 text-slate-500 hover:text-rose-500'
                                }`}
                              >
                                <Heart className={`w-3.5 h-3.5 ${isWish ? 'fill-current' : ''}`} />
                              </button>
                              <button
                                type="button"
                                disabled={!isCompare && compareIds.length >= 3}
                                onClick={() => toggleCompare(item.id)}
                                aria-label={`إضافة ${item.nameAr} للمقارنة`}
                                className={`p-1.5 rounded-full border shadow-xs cursor-pointer transition-colors disabled:opacity-35 ${
                                  isCompare
                                    ? 'bg-[#1e4b94] border-[#1e4b94] text-white'
                                    : 'bg-white/90 border-slate-200 text-slate-500 hover:text-[#1e4b94]'
                                }`}
                              >
                                <GitCompareArrows className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDetailItem(item)}
                                aria-label={`معاينة ثلاثية الأبعاد لـ ${item.nameAr}`}
                                className="p-1.5 rounded-full bg-white/90 border border-slate-200 text-slate-500 hover:text-[#1e4b94] shadow-xs cursor-pointer transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Product Info */}
                          <div className="flex-1 flex flex-col justify-between gap-2.5">
                            <div>
                              <button
                                type="button"
                                onClick={() => setDetailItem(item)}
                                className="text-right w-full cursor-pointer"
                              >
                                <h3 className="text-[13px] font-extrabold text-slate-900 hover:text-[#1e4b94] leading-snug line-clamp-2">
                                  {item.nameAr}
                                </h3>
                              </button>
                              <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                {item.brand} · {formatStatSummary(item)}
                              </div>
                            </div>

                            <div className="space-y-2.5">
                              {/* Rating Stars & Price */}
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-0.5 text-amber-400">
                                  {Array.from({ length: 5 }).map((_, i) => (
                                    <Star
                                      key={i}
                                      className={`w-3 h-3 ${
                                        i < filledStars ? 'fill-current text-amber-400' : 'text-slate-200 fill-slate-200'
                                      }`}
                                    />
                                  ))}
                                  <span className="text-slate-500 text-[11px] font-mono-nums mr-1">
                                    {item.reviewsCount}
                                  </span>
                                </div>

                                <div className="flex items-baseline gap-1.5 shrink-0">
                                  {discountPct > 0 && (
                                    <span className="text-[11px] font-mono-nums line-through text-slate-400">
                                      ${item.price.toLocaleString('en-US')}
                                    </span>
                                  )}
                                  <span
                                    className={`text-[15px] font-mono-nums font-black ${
                                      canAfford ? 'text-slate-900' : 'text-rose-600'
                                    }`}
                                  >
                                    ${effectivePrice.toLocaleString('en-US')}
                                  </span>
                                </div>
                              </div>

                              {/* Warm Orange-Amber CTA Button */}
                              <button
                                type="button"
                                disabled={locked}
                                onClick={() => addToCart(item.id)}
                                className={`w-full py-2 px-3 rounded-full text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                                  locked
                                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                    : 'bg-gradient-to-b from-[#f6a64c] to-[#e78b2d] hover:brightness-105 text-white shadow-[0_3px_10px_rgba(231,139,45,0.32)]'
                                }`}
                              >
                                {locked
                                  ? `يتطلب ${item.unlockSubs?.toLocaleString('en-US')} مشترك`
                                  : 'أضف للسلة'}
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Clean White Filter Sidebar (Placed second so it renders on left in RTL, matching screenshot) */}
              <aside
                className={`${
                  showMobileFilters ? 'block' : 'hidden'
                } lg:block w-full lg:w-64 shrink-0 bg-white rounded-2xl border border-slate-200/90 shadow-[0_2px_10px_rgba(15,23,42,0.04)] p-4 space-y-4`}
              >
                {/* Price Filter Group */}
                <div className="border-b border-slate-100 pb-4">
                  <button
                    type="button"
                    onClick={() => setOpenGroups((g) => ({ ...g, price: !g.price }))}
                    className="w-full flex items-center justify-between text-sm font-extrabold text-slate-900 cursor-pointer"
                  >
                    <span>السعر</span>
                    {openGroups.price ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </button>

                  {openGroups.price && (
                    <div className="mt-3 space-y-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          value={minPriceInput}
                          onChange={(e) => setMinPriceInput(e.target.value)}
                          placeholder="من 0"
                          aria-label="أقل سعر"
                          className="w-full py-1.5 px-2 rounded-xl bg-white border border-slate-200 text-center text-xs font-mono-nums text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1e4b94]"
                        />
                        <span className="text-slate-400 font-bold">-</span>
                        <input
                          type="number"
                          min={0}
                          value={maxPriceInput}
                          onChange={(e) => setMaxPriceInput(e.target.value)}
                          placeholder={`إلى ${maxCatalogPrice}`}
                          aria-label="أعلى سعر"
                          className="w-full py-1.5 px-2 rounded-xl bg-white border border-slate-200 text-center text-xs font-mono-nums text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1e4b94]"
                        />
                      </div>

                      <input
                        type="range"
                        min={0}
                        max={maxCatalogPrice}
                        step={25}
                        value={sliderMaxValue}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setMaxPriceInput(v >= maxCatalogPrice ? '' : String(v));
                        }}
                        aria-label="شريط الحد الأقصى للسعر"
                        className="w-full accent-[#1e3a8a] cursor-pointer"
                      />

                      <select
                        aria-label="تصفية حسب التكلفة"
                        value={costBracket}
                        onChange={(e) => setCostBracket(e.target.value as CostBracket)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold"
                      >
                        <option value="all">كل نطاقات الأسعار</option>
                        <option value="affordable">ضمن رصيدي (${balance.toLocaleString('en-US')})</option>
                        <option value="under_100">أقل من $100</option>
                        <option value="100_500">$100 – $500</option>
                        <option value="500_2000">$500 – $2,000</option>
                        <option value="over_2000">أكثر من $2,000</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Brand Filter Group */}
                <div className="border-b border-slate-100 pb-4">
                  <button
                    type="button"
                    onClick={() => setOpenGroups((g) => ({ ...g, brand: !g.brand }))}
                    className="w-full flex items-center justify-between text-sm font-extrabold text-slate-900 cursor-pointer"
                  >
                    <span>الماركة</span>
                    {openGroups.brand ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </button>

                  {openGroups.brand && (
                    <div className="mt-3 space-y-2">
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pl-1">
                        {visibleBrands.map((brand) => {
                          const checked = selectedBrands.includes(brand);
                          return (
                            <label
                              key={brand}
                              className="flex items-center justify-between gap-2 text-xs text-slate-700 hover:text-[#1e3a8a] cursor-pointer py-0.5"
                            >
                              <span className="font-semibold truncate">{brand}</span>
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={checked}
                                onClick={() => toggleBrand(brand)}
                                className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 cursor-pointer ${
                                  checked
                                    ? 'bg-[#1e4b94] border-[#1e4b94] text-white'
                                    : 'bg-white border-slate-300'
                                }`}
                              >
                                {checked && <Check className="w-3 h-3" />}
                              </button>
                            </label>
                          );
                        })}
                      </div>

                      {allBrands.length > 7 && (
                        <button
                          type="button"
                          onClick={() => setShowAllBrands((s) => !s)}
                          className="text-[11px] font-bold text-[#1e4b94] hover:underline cursor-pointer"
                        >
                          {showAllBrands ? 'عرض أقل' : `عرض جميع الماركات (${allBrands.length})`}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Tier / Level Filter Group */}
                <div className="border-b border-slate-100 pb-4">
                  <button
                    type="button"
                    onClick={() => setOpenGroups((g) => ({ ...g, tier: !g.tier }))}
                    className="w-full flex items-center justify-between text-sm font-extrabold text-slate-900 cursor-pointer"
                  >
                    <span>المستوى</span>
                    {openGroups.tier ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </button>

                  {openGroups.tier && (
                    <div className="mt-3 space-y-2">
                      {(
                        [
                          { id: 'beginner', label: 'مبتدئ', sub: '1–3' },
                          { id: 'mid', label: 'متوسط', sub: '4–6' },
                          { id: 'pro', label: 'احترافي', sub: '7–10' },
                        ] as const
                      ).map((grp) => {
                        const checked = tierGroups.includes(grp.id);
                        return (
                          <label
                            key={grp.id}
                            className="flex items-center justify-between gap-2 text-xs text-slate-700 hover:text-[#1e3a8a] cursor-pointer py-0.5"
                          >
                            <span className="font-semibold">
                              {grp.label}{' '}
                              <span className="text-[11px] text-slate-400 font-mono-nums">({grp.sub})</span>
                            </span>
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              onClick={() => toggleTierGroup(grp.id)}
                              className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 cursor-pointer ${
                                checked
                                  ? 'bg-[#1e4b94] border-[#1e4b94] text-white'
                                  : 'bg-white border-slate-300'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </button>
                          </label>
                        );
                      })}

                      <select
                        aria-label="تصفية حسب الفئة الدقيقة"
                        value={tierFilter}
                        onChange={(e) => {
                          setTierGroups([]);
                          setTierFilter(Number(e.target.value));
                        }}
                        className="w-full mt-1 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold"
                      >
                        <option value={0}>كل الفئات (1-10)</option>
                        {([1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as ItemTier[]).map((t) => (
                          <option key={t} value={t}>
                            الفئة {t}: {TIER_LABELS_AR[t]}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Type Filter Group */}
                <div>
                  <button
                    type="button"
                    onClick={() => setOpenGroups((g) => ({ ...g, extra: !g.extra }))}
                    className="w-full flex items-center justify-between text-sm font-extrabold text-slate-900 cursor-pointer"
                  >
                    <span>النوع والمواصفات</span>
                    {openGroups.extra ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </button>

                  {openGroups.extra && (
                    <div className="mt-2.5">
                      <select
                        aria-label="تصفية حسب النوع"
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold"
                      >
                        <option value="all">كل الأنواع</option>
                        {typeOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.labelAr} ({opt.count})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#1e4b94] font-bold text-xs cursor-pointer transition-colors"
                  >
                    إعادة ضبط الفلاتر
                  </button>
                )}
              </aside>
            </div>
            )}
          </div>
        </div>
      </div>

      {/* Product Detail Modal */}
      {detailItem && (
        <ProductDetailModal
          item={detailItem}
          day={day}
          subscribers={subscribers}
          inWishlist={wishlist.includes(detailItem.id)}
          inCompare={compareIds.includes(detailItem.id)}
          compareDisabled={compareIds.length >= 3}
          balance={balance}
          cartCount={cart.length}
          equipped={equipped}
          categories={dynamicCategories}
          onAddToCart={addToCart}
          onToggleWishlist={onToggleWishlist}
          onToggleCompare={toggleCompare}
          onOpenCart={() => setActiveView('cart')}
          onSelectCategory={handleSelectCategory}
          onSearch={setSearch}
          onSelectItem={setDetailItem}
          onClose={() => setDetailItem(null)}
        />
      )}

      {/* Compare Modal (2-3 items side-by-side) */}
      {showCompareModal && compareItems.length >= 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 pointer-events-auto">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="مقارنة المنتجات"
            className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-2xl bg-white border border-slate-200 text-slate-900 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-l from-[#173f82] to-[#235ab3] text-white">
              <div className="flex items-center gap-2 font-extrabold text-base">
                <GitCompareArrows className="w-5 h-5 text-amber-300" />
                <span>مقارنة المنتجات ({compareItems.length})</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCompareIds([]);
                    setShowCompareModal(false);
                  }}
                  className="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold text-white cursor-pointer"
                >
                  مسح المقارنة
                </button>
                <button
                  type="button"
                  onClick={() => setShowCompareModal(false)}
                  aria-label="إغلاق المقارنة"
                  className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-5">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-right py-2.5 px-3 text-slate-500 font-bold">المواصفة</th>
                    {compareItems.map((ci) => (
                      <th key={ci.id} className="text-right py-2.5 px-3 min-w-[170px]">
                        <div className="flex items-center gap-2.5">
                          <ProductArtwork
                            item={ci}
                            variant="light"
                            className="w-12 h-12 rounded-lg shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-extrabold text-sm text-slate-900 truncate">{ci.nameAr}</div>
                            <div className="text-[11px] text-slate-500 font-normal">
                              {ci.brand} · {SLOT_LABELS_AR[ci.category]}
                            </div>
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 px-3 text-slate-500 font-semibold">السعر الفعلي</td>
                    {compareItems.map((ci) => (
                      <td key={ci.id} className="py-2.5 px-3 font-mono-nums font-black text-[#1e4b94]">
                        ${getEffectivePrice(ci, day).toLocaleString('en-US')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 text-slate-500 font-semibold">الفئة والمستوى</td>
                    {compareItems.map((ci) => (
                      <td key={ci.id} className="py-2.5 px-3 text-slate-800 font-bold">
                        المستوى {ci.tier} ({TIER_LABELS_AR[ci.tier]})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 text-slate-500 font-semibold">التقييم</td>
                    {compareItems.map((ci) => (
                      <td key={ci.id} className="py-2.5 px-3 font-mono-nums text-amber-500 font-bold">
                        ★ {ci.rating.toFixed(1)} ({ci.reviewsCount})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 text-slate-500 font-semibold">الأداء / الجودة</td>
                    {compareItems.map((ci) => (
                      <td key={ci.id} className="py-2.5 px-3 font-mono-nums text-[#1e4b94] font-semibold">
                        أداء {ci.stats.performance} · جودة {ci.stats.quality}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 text-slate-500 font-semibold">السرعة / الاعتمادية</td>
                    {compareItems.map((ci) => (
                      <td key={ci.id} className="py-2.5 px-3 font-mono-nums text-slate-700">
                        سرعة {ci.stats.speed} · اعتمادية {ci.stats.reliability}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 text-slate-500 font-semibold">المواصفات المختصرة</td>
                    {compareItems.map((ci) => (
                      <td key={ci.id} className="py-2.5 px-3 text-slate-600">
                        {ci.specs.summaryAr}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 text-slate-500 font-semibold">إجراء</td>
                    {compareItems.map((ci) => (
                      <td key={ci.id} className="py-3 px-3">
                        <button
                          type="button"
                          disabled={ci.unlockSubs ? subscribers < ci.unlockSubs : false}
                          onClick={() => addToCart(ci.id)}
                          className="w-full py-2 px-3 rounded-full bg-gradient-to-b from-[#f6a64c] to-[#e78b2d] hover:brightness-105 disabled:bg-slate-200 disabled:text-slate-500 text-white font-extrabold cursor-pointer"
                        >
                          أضف للسلة
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
