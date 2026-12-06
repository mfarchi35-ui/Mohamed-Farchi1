export type SlotType =
  | 'case'
  | 'cpu'
  | 'motherboard'
  | 'ram'
  | 'gpu'
  | 'storage'
  | 'psu_cooling'
  | 'monitor'
  | 'tv'
  | 'camera'
  | 'mic'
  | 'headset'
  | 'speakers'
  | 'keyboard'
  | 'mouse'
  | 'mousepad'
  | 'lights'
  | 'chair'
  | 'desk'
  | 'greenscreen'
  | 'teleprompter'
  | 'capture_card'
  | 'stream_deck'
  | 'drawing_tablet'
  | 'ups'
  | 'router'
  | 'decor';

export type ItemTier = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type RamType = 'DDR1' | 'DDR2' | 'DDR3' | 'DDR4' | 'DDR5';

export interface HardwareSpecs {
  summaryAr: string;
  ramType?: RamType;
  ramSlots?: number;
  maxRamGB?: number;
  gpuSlots?: number;
  driveBays?: number;
  formFactor?: string;
  socket?: string;
  cores?: number;
  threads?: number;
  wattage?: number;
  tdpWatts?: number;
  storageGB?: number;
  resolution?: string;
  refreshHz?: number;
  sizeInch?: number;
  speedMbps?: number;
  isEcc?: boolean;
  [key: string]: string | number | boolean | undefined;
}

export interface HardwareStats {
  performance: number; // 1..100+ core capability
  quality: number;     // 1..100 visual/audio/build quality
  speed: number;       // 1..100 processing / transfer speed
  reliability: number; // 1..100 reduces crash/break chance
  pcPower?: number;
  editSpeed?: number;
  videoQuality?: number;
  audioQuality?: number;
  viewBoost?: number;
  styleScore?: number;
  ramMB?: number;
  stickCount?: number;
}

export interface HardwareVisual {
  primaryColor: string;
  accentColor: string;
  variant: string;
  sizeScale?: number;
  hasRgb?: boolean;
  curved?: boolean;
  glassPanel?: boolean;
  fanCount?: number;
}

export interface CatalogItem {
  id: string;
  category: SlotType;
  slot: SlotType;
  name: string;
  nameAr: string;
  brand: string;
  tier: ItemTier;
  price: number;
  year: number;
  rating: number;
  reviewsCount: number;
  specs: HardwareSpecs;
  stats: HardwareStats;
  image: string;
  modelUrl: string;
  modelScale: number;
  description_ar: string;
  visual: HardwareVisual;
  unlockSubs?: number;
  isBestSeller?: boolean;
}

export interface VideoTopic {
  id: string;
  titleAr: string;
  categoryAr: string;
  trendMultiplier: number;
  baseEffort: number;
  minQualityHint: number;
}

export interface PublishedVideo {
  id: string;
  titleAr: string;
  categoryAr: string;
  day: number;
  qualityScore: number;
  resolution: string;
  views: number;
  likes: number;
  subsGained: number;
  revenue: number;
  wasViral: boolean;
}

export type OrderStatus = 'placed' | 'shipped' | 'out_for_delivery' | 'delivered' | 'unboxed';
export type ShippingMethod = 'standard' | 'express';

export interface DeliveryOrder {
  id: string;
  itemIds: string[];
  totalPaid: number;
  shippingMethod: ShippingMethod;
  status: OrderStatus;
  createdAt: number;
  boxPosition?: { x: number; z: number };
}

export interface ActiveEvent {
  id: string;
  type: 'viral' | 'hardware_break' | 'sponsor' | 'pc_crash';
  titleAr: string;
  descriptionAr: string;
  affectedSlot?: SlotType;
  repairCost?: number;
  sponsorPayout?: number;
  viralMultiplier?: number;
  resolved: boolean;
}

export type EquippedSetup = Record<SlotType, string>;

export interface StudioLevelInfo {
  level: 1 | 2 | 3;
  nameAr: string;
  descriptionAr: string;
  upgradeCost: number;
  requiredSubs: number;
  roomWidth: number;
  roomDepth: number;
  hasSecondDesk: boolean;
}

export interface GameState {
  channelName: string;
  balance: number;
  subscribers: number;
  totalViews: number;
  day: number;
  timeOfDay: number;
  studioLevel: 1 | 2 | 3;
  equipped: EquippedSetup;
  inventory: string[];
  wishlist: string[];
  brokenSlots: SlotType[];
  pcSidePanelOpen: boolean;
  orders: DeliveryOrder[];
  videos: PublishedVideo[];
  unlockedMilestones: number[];
  activeEvent: ActiveEvent | null;
  sponsorBoostVideosLeft: number;
}

export type VideoResolution = '480p' | '720p' | '1080p' | '2K' | '4K' | '8K';

export interface SetupMetrics {
  pcScore: number;
  pcPower: number; // Alias kept for HUD/legacy consumers
  editSpeedMultiplier: number;
  videoQualityScore: number;
  audioQualityScore: number;
  totalRamMB: number;
  viewMultiplier: number;
  styleBonus: number;
  maxResolution: VideoResolution;
  maxVideosStored: number;
  uploadSpeedMbps: number;
  uploadDurationSeconds: number;
  crashRiskPercent: number;
  psuWatts: number;
  systemTdpWatts: number;
  compatibilityWarningsAr: string[];
  bottleneckNoteAr: string | null;
}

export interface CompatibilityResult {
  compatible: boolean;
  warningsAr: string[];
}

export const ALL_SLOT_TYPES: SlotType[] = [
  'case',
  'motherboard',
  'cpu',
  'ram',
  'gpu',
  'storage',
  'psu_cooling',
  'monitor',
  'tv',
  'camera',
  'mic',
  'headset',
  'speakers',
  'keyboard',
  'mouse',
  'mousepad',
  'lights',
  'chair',
  'desk',
  'greenscreen',
  'teleprompter',
  'capture_card',
  'stream_deck',
  'drawing_tablet',
  'ups',
  'router',
  'decor',
];

export const SLOT_LABELS_AR: Record<SlotType, string> = {
  case: 'صندوق الكمبيوتر',
  cpu: 'المعالج (CPU)',
  motherboard: 'اللوحة الأم',
  ram: 'الذاكرة (RAM)',
  gpu: 'كرت الشاشة (GPU)',
  storage: 'التخزين (SSD/HDD)',
  psu_cooling: 'الطاقة والتبريد',
  monitor: 'الشاشة الرئيسية',
  tv: 'التلفاز الجداري',
  camera: 'الكاميرا',
  mic: 'الميكروفون',
  headset: 'سماعة الرأس',
  speakers: 'السماعات',
  keyboard: 'لوحة المفاتيح',
  mouse: 'الماوس',
  mousepad: 'لوحة الماوس',
  lights: 'إضاءة الاستوديو',
  chair: 'الكرسي',
  desk: 'المكتب',
  greenscreen: 'الخلفية الخضراء',
  teleprompter: 'التليبرومبتر',
  capture_card: 'كرت الالتقاط',
  stream_deck: 'ستريم ديك',
  drawing_tablet: 'لوح الرسم',
  ups: 'مزود الطاقة (UPS)',
  router: 'الراوتر والإنترنت',
  decor: 'الديكور والجوائز',
};

export const TIER_LABELS_AR: Record<ItemTier, string> = {
  1: 'كلاسيكي قديم',
  2: 'اقتصادي أساسي',
  3: 'مبتدئ حديث',
  4: 'متوسط الأداء',
  5: 'متقدم لصناع المحتوى',
  6: 'احترافي',
  7: 'فئة النخبة',
  8: 'احترافي متطرف',
  9: 'محطة عمل جبارة',
  10: 'أسطوري خارق',
};
