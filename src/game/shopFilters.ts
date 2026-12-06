import { getDailyDealDiscount, getEffectivePrice } from './economy';
import {
  ALL_SLOT_TYPES,
  SLOT_LABELS_AR,
  type CatalogItem,
  type SlotType,
} from '../types/game';

export type SortMode = 'featured' | 'price_asc' | 'price_desc' | 'tier_desc' | 'rating_desc' | 'deal_desc';
export type ShopSection = 'all' | 'best_sellers' | 'deals' | 'new_arrivals' | 'wishlist';
export type CostBracket = 'all' | 'affordable' | 'under_100' | '100_500' | '500_2000' | 'over_2000';

export type TierGroup = 'beginner' | 'mid' | 'pro';

export interface ShopFilterOptions {
  section: ShopSection;
  category: SlotType | 'all';
  search: string;
  brand: string;
  brands?: string[];
  tier: number;
  tierGroups?: TierGroup[];
  typeFilter: string;
  costBracket: CostBracket;
  minPrice?: number | null;
  maxPrice?: number | null;
  sortBy: SortMode;
  day: number;
  balance: number;
  wishlist: string[];
}

export interface CategoryMeta {
  id: SlotType;
  labelAr: string;
  shortEn: string;
  count: number;
}

export interface TypeOption {
  value: string;
  labelAr: string;
  count: number;
}

const SLOT_SHORT_EN: Record<SlotType, string> = {
  case: 'Cases',
  motherboard: 'Motherboards',
  cpu: 'CPU',
  ram: 'RAM',
  gpu: 'GPU',
  storage: 'Storage',
  psu_cooling: 'PSU & Cooling',
  monitor: 'Monitors',
  tv: 'TVs',
  camera: 'Cameras',
  mic: 'Mics',
  headset: 'Headsets',
  speakers: 'Speakers',
  keyboard: 'Keyboards',
  mouse: 'Mice',
  mousepad: 'Mousepads',
  lights: 'Lights',
  chair: 'Chairs',
  desk: 'Desks',
  greenscreen: 'Green Screen',
  teleprompter: 'Teleprompter',
  capture_card: 'Capture Card',
  stream_deck: 'Stream Deck',
  drawing_tablet: 'Tablets',
  ups: 'UPS',
  router: 'Routers',
  decor: 'Decor',
};

const VARIANT_LABELS_AR: Record<string, string> = {
  // Storage
  hdd_35: 'HDD ميكانيكي',
  sata_ssd: 'SATA SSD',
  nvme_m2: 'NVMe M.2',
  // GPU
  tiny_gpu: 'بطاقة مدمجة/أساسية',
  single_fan: 'مروحة واحدة',
  dual_fan: 'مروحتان',
  triple_fan: 'ثلاث مراوح',
  flagship_5090: 'فئة رائدة (Flagship)',
  workstation_gold: 'محطات العمل (Workstation)',
  // CPU / Cooling
  stock_tiny: 'تبريد هوائي قياسي',
  stock_aluminum: 'تبريد ألمنيوم',
  tower_basic: 'برجي اقتصادي',
  tower_copper: 'برجي نحاسي',
  tower_rgb: 'برجي RGB',
  aio_240: 'تبريد مائي 240mm',
  aio_360: 'تبريد مائي 360mm',
  custom_loop: 'تبريد مائي مفتوح',
  psu_basic: 'مزود طاقة أساسي',
  psu_bronze: 'مزود طاقة Bronze',
  psu_tower: 'تبريد هوائي متقدم',
  psu_gold: 'مزود طاقة Gold/Platinum',
  // Keyboard / Mouse / Peripherals
  retro: 'كلاسيكي قديم',
  basic: 'قياسي عملي',
  rgb_membrane: 'غشائي بإضاءة RGB',
  mech_tkl: 'ميكانيكي TKL',
  custom_alu: 'ميكانيكي ألمنيوم مخصص',
  custom_rgb: 'مغناطيسي / مخصص RGB',
  gaming_rgb: 'جيمنج RGB',
  wireless_pro: 'لاسلكي احترافي',
  ergo_pro: 'مريح (Ergonomic)',
  gaming: 'جيمنج',
  studio: 'استوديو احترافي',
  mini: 'مكتبي مدمج',
  // Mics
  desk_stick: 'مكتبي بسيط',
  usb_stand: 'USB بقاعدة',
  boom_arm: 'بذراع احترافية',
  // Lights & Chairs & Desks
  lamp: 'مصباح مكتب',
  panel_small: 'لوحة LED صغيرة',
  ring: 'رينغ لايت (Ring Light)',
  keylight: 'إضاءة رئيسية (Key Light)',
  dual_keylight: 'طقم إضاءة مزدوج',
  wood: 'كرسي خشبي',
  mesh_basic: 'كرسي شبكي',
  ergo: 'كرسي طبي مريح',
  racing: 'كرسي جيمنج',
  wood_basic: 'مكتب خشبي بسيط',
  black_minimal: 'مكتب مودرن',
  creator_wide: 'مكتب واسع لصناع المحتوى',
  l_shape: 'مكتب زاوية (L-Shape)',
  rgb_pro: 'مكتب RGB احترافي',
  walnut_dual: 'مكتب جوز مزدوج فاخر',
  // Mousepads & accessories
  small: 'مقاس قياسي',
  xl_mat: 'مقاس كبير XL',
  xl_rgb: 'كبير XL بإضاءة RGB',
  glass_mat: 'سطح زجاجي احترافي',
  // Decor
  plant: 'نبات زينة',
  monstera: 'نبات استوائي',
  poster: 'ملصق حائط',
  figurines: 'مجسمات ديكور',
  neon_sign: 'لافتة نيون',
  acoustic_wall: 'عوازل صوتية',
  nanoleaf: 'إضاءة Nanoleaf',
  couch: 'أريكة استوديو',
};

export function isShoppableItem(item: CatalogItem): boolean {
  return !(item.unlockSubs && item.price === 0);
}

export function getItemTypeInfo(item: CatalogItem): { value: string; labelAr: string } {
  if (item.specs.ramType) {
    return { value: `ram_${item.specs.ramType}`, labelAr: item.specs.ramType };
  }
  if (item.specs.formFactor) {
    return { value: `form_${item.specs.formFactor}`, labelAr: item.specs.formFactor };
  }
  if (item.category === 'storage') {
    const v = item.visual.variant;
    return { value: `var_${v}`, labelAr: VARIANT_LABELS_AR[v] ?? v };
  }
  if (item.specs.resolution && (item.category === 'monitor' || item.category === 'tv' || item.category === 'camera')) {
    return { value: `res_${item.specs.resolution}`, labelAr: `دقة ${item.specs.resolution}` };
  }
  if (item.visual?.variant) {
    const v = item.visual.variant;
    return { value: `var_${v}`, labelAr: VARIANT_LABELS_AR[v] ?? v };
  }
  return { value: `cat_${item.category}`, labelAr: SLOT_LABELS_AR[item.category] ?? item.category };
}

export function extractCatalogCategories(items: CatalogItem[]): CategoryMeta[] {
  const counts = new Map<SlotType, number>();
  for (const item of items) {
    if (!isShoppableItem(item)) continue;
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }

  const ordered: SlotType[] = [...ALL_SLOT_TYPES];
  for (const cat of counts.keys()) {
    if (!ordered.includes(cat)) ordered.push(cat);
  }

  return ordered
    .filter((cat) => (counts.get(cat) ?? 0) > 0)
    .map((cat) => ({
      id: cat,
      labelAr: SLOT_LABELS_AR[cat] ?? cat,
      shortEn: SLOT_SHORT_EN[cat] ?? cat,
      count: counts.get(cat) ?? 0,
    }));
}

export function extractCatalogBrands(items: CatalogItem[]): string[] {
  const set = new Set<string>();
  for (const item of items) {
    if (!isShoppableItem(item)) continue;
    set.add(item.brand);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function extractTypeOptions(
  items: CatalogItem[],
  category: SlotType | 'all',
): TypeOption[] {
  const map = new Map<string, { labelAr: string; count: number }>();
  for (const item of items) {
    if (!isShoppableItem(item)) continue;
    if (category !== 'all' && item.category !== category) continue;
    const info = getItemTypeInfo(item);
    const existing = map.get(info.value);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(info.value, { labelAr: info.labelAr, count: 1 });
    }
  }

  return Array.from(map.entries())
    .map(([value, meta]) => ({ value, labelAr: meta.labelAr, count: meta.count }))
    .sort((a, b) => b.count - a.count || a.labelAr.localeCompare(b.labelAr, 'ar'));
}

export function matchesCostFilter(
  effectivePrice: number,
  costBracket: CostBracket,
  balance: number,
  minPrice?: number | null,
  maxPrice?: number | null,
): boolean {
  if (minPrice !== undefined && minPrice !== null && !Number.isNaN(minPrice) && effectivePrice < minPrice) {
    return false;
  }
  if (maxPrice !== undefined && maxPrice !== null && !Number.isNaN(maxPrice) && effectivePrice > maxPrice) {
    return false;
  }

  switch (costBracket) {
    case 'affordable':
      return effectivePrice <= balance;
    case 'under_100':
      return effectivePrice < 100;
    case '100_500':
      return effectivePrice >= 100 && effectivePrice <= 500;
    case '500_2000':
      return effectivePrice > 500 && effectivePrice <= 2000;
    case 'over_2000':
      return effectivePrice > 2000;
    default:
      return true;
  }
}

export function filterAndSortCatalogItems(
  items: CatalogItem[],
  opts: ShopFilterOptions,
): CatalogItem[] {
  const q = opts.search.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (!isShoppableItem(item)) return false;

    if (opts.section === 'best_sellers' && !item.isBestSeller) return false;
    if (opts.section === 'deals' && getDailyDealDiscount(item.id, opts.day) <= 0) return false;
    if (opts.section === 'new_arrivals' && item.year < 2024 && item.tier < 6) return false;
    if (opts.section === 'wishlist' && !opts.wishlist.includes(item.id)) return false;

    if (opts.category !== 'all' && item.category !== opts.category) return false;
    if (opts.brands && opts.brands.length > 0) {
      if (!opts.brands.includes(item.brand)) return false;
    } else if (opts.brand !== 'all' && item.brand !== opts.brand) {
      return false;
    }
    if (opts.tierGroups && opts.tierGroups.length > 0) {
      const inGroup = opts.tierGroups.some((g) => {
        if (g === 'beginner') return item.tier >= 1 && item.tier <= 3;
        if (g === 'mid') return item.tier >= 4 && item.tier <= 6;
        return item.tier >= 7;
      });
      if (!inGroup) return false;
    } else if (opts.tier !== 0 && item.tier !== opts.tier) {
      return false;
    }

    if (opts.typeFilter !== 'all') {
      const typeInfo = getItemTypeInfo(item);
      if (typeInfo.value !== opts.typeFilter) return false;
    }

    const effPrice = getEffectivePrice(item, opts.day);
    if (!matchesCostFilter(effPrice, opts.costBracket, opts.balance, opts.minPrice, opts.maxPrice)) {
      return false;
    }

    if (q) {
      const catLabel = SLOT_LABELS_AR[item.category] ?? '';
      const catEn = SLOT_SHORT_EN[item.category] ?? '';
      const typeLabel = getItemTypeInfo(item).labelAr;
      const hay = [
        item.name,
        item.nameAr,
        item.brand,
        item.category,
        catLabel,
        catEn,
        typeLabel,
        item.specs.summaryAr,
        item.specs.ramType ?? '',
        item.specs.resolution ?? '',
        item.specs.formFactor ?? '',
        item.specs.socket ?? '',
        item.description_ar,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  filtered.sort((a, b) => {
    if (opts.sortBy === 'featured') {
      const scoreA = (a.image ? 4 : 0) + (a.isBestSeller ? 2 : 0) + a.rating * 0.2;
      const scoreB = (b.image ? 4 : 0) + (b.isBestSeller ? 2 : 0) + b.rating * 0.2;
      if (Math.abs(scoreB - scoreA) > 0.01) return scoreB - scoreA;
      return getEffectivePrice(a, opts.day) - getEffectivePrice(b, opts.day);
    }
    if (opts.sortBy === 'price_asc') {
      return getEffectivePrice(a, opts.day) - getEffectivePrice(b, opts.day);
    }
    if (opts.sortBy === 'price_desc') {
      return getEffectivePrice(b, opts.day) - getEffectivePrice(a, opts.day);
    }
    if (opts.sortBy === 'tier_desc') {
      return b.tier - a.tier || b.price - a.price;
    }
    if (opts.sortBy === 'deal_desc') {
      return (
        getDailyDealDiscount(b.id, opts.day) - getDailyDealDiscount(a.id, opts.day) ||
        b.rating - a.rating
      );
    }
    return b.rating - a.rating || b.reviewsCount - a.reviewsCount;
  });

  return filtered;
}
