import {
  CATALOG_ITEMS,
  MILESTONES,
  STUDIO_LEVELS,
  getCatalogItem,
  type MilestoneInfo,
} from '../data/catalog';
import {
  ALL_SLOT_TYPES,
  type ActiveEvent,
  type CatalogItem,
  type CompatibilityResult,
  type DeliveryOrder,
  type EquippedSetup,
  type GameState,
  type PublishedVideo,
  type SetupMetrics,
  type ShippingMethod,
  type SlotType,
  type VideoResolution,
  type VideoTopic,
} from '../types/game';

export const STARTER_EQUIPPED: EquippedSetup = {
  case: 'case_beige_98',
  motherboard: 'mobo_retro_478',
  cpu: 'cpu_pentium_4',
  ram: 'ram_128mb_sdr',
  gpu: 'gpu_intel_gma',
  storage: 'storage_hdd_250gb',
  psu_cooling: 'psu_basic_300w',
  monitor: 'mon_crt_14',
  tv: '',
  camera: 'cam_480p_old',
  mic: 'mic_clip_cheap',
  headset: 'head_earbuds',
  speakers: 'spk_mini_plastic',
  keyboard: 'kb_beige_membrane',
  mouse: 'mouse_ball_99',
  mousepad: 'pad_none_foam',
  lights: 'light_desk_lamp',
  chair: 'chair_wooden',
  desk: 'desk_plywood_basic',
  greenscreen: '',
  teleprompter: '',
  capture_card: '',
  stream_deck: '',
  drawing_tablet: '',
  ups: '',
  router: 'router_adsl_1mbps',
  decor: 'decor_cactus',
};

export const EXPRESS_SHIPPING_FEE = 15;

export function createInitialGameState(channelName = 'استوديو الإبداع'): GameState {
  return {
    channelName,
    balance: 185,
    subscribers: 12,
    totalViews: 140,
    day: 1,
    timeOfDay: 0.35,
    studioLevel: 1,
    equipped: { ...STARTER_EQUIPPED },
    inventory: [],
    wishlist: [],
    brokenSlots: [],
    pcSidePanelOpen: false,
    orders: [],
    videos: [],
    unlockedMilestones: [],
    activeEvent: null,
    sponsorBoostVideosLeft: 0,
  };
}

export function formatRamLabel(ramMB: number): string {
  if (ramMB < 1024) return `${ramMB} MB`;
  if (ramMB >= 1024 * 1024) return `${(ramMB / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} TB`;
  return `${Math.round(ramMB / 1024)} GB`;
}

export function formatCompactArabicNumber(num: number): string {
  const n = Math.round(num);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return n.toLocaleString('en-US');
}

export function getSellValue(item: CatalogItem): number {
  return Math.max(5, Math.round(item.price * 0.5));
}

export function getDailyDealDiscount(itemId: string, day: number): number {
  let hash = day * 131;
  for (let i = 0; i < itemId.length; i++) {
    hash = (hash * 31 + itemId.charCodeAt(i)) >>> 0;
  }
  // ~18% of catalog items get a 15%, 20%, 25%, or 30% discount each day
  if (hash % 6 !== 0) return 0;
  const tiers = [15, 20, 25, 30];
  return tiers[(hash >>> 3) % tiers.length];
}

export function getEffectivePrice(item: CatalogItem, day: number): number {
  const pct = getDailyDealDiscount(item.id, day);
  if (pct <= 0) return item.price;
  return Math.max(5, Math.round(item.price * (1 - pct / 100)));
}

function estimateSystemTdp(
  cpuItem: CatalogItem | undefined,
  gpuItem: CatalogItem | undefined,
  moboItem: CatalogItem | undefined,
): number {
  const cpuTdp = cpuItem?.specs.tdpWatts ?? (cpuItem ? 45 + cpuItem.tier * 18 : 65);
  const gpuTdp = gpuItem?.specs.tdpWatts ?? (gpuItem ? 20 + gpuItem.tier * 35 : 25);
  const baseSystem = 55 + (moboItem ? moboItem.tier * 4 : 10);
  return cpuTdp + gpuTdp + baseSystem;
}

export function checkCompatibility(
  equipped: EquippedSetup,
  candidateItem?: CatalogItem,
): CompatibilityResult {
  const simEquipped: EquippedSetup = candidateItem
    ? { ...equipped, [candidateItem.category]: candidateItem.id }
    : equipped;

  const warningsAr: string[] = [];
  const caseItem = getCatalogItem(simEquipped.case);
  const moboItem = getCatalogItem(simEquipped.motherboard);
  const cpuItem = getCatalogItem(simEquipped.cpu);
  const ramItem = getCatalogItem(simEquipped.ram);
  const gpuItem = getCatalogItem(simEquipped.gpu);
  const psuItem = getCatalogItem(simEquipped.psu_cooling);

  // 1. RAM Type vs Motherboard
  if (ramItem && moboItem && ramItem.specs.ramType && moboItem.specs.ramType) {
    if (ramItem.specs.ramType !== moboItem.specs.ramType) {
      warningsAr.push(
        `نوع الذاكرة (${ramItem.specs.ramType}) لا يتوافق مع اللوحة الأم (${moboItem.specs.ramType}).`,
      );
    }
  }

  // 2. Max RAM capacity vs Motherboard
  const ramMB = ramItem?.stats.ramMB ?? 128;
  const ramGB = ramMB / 1024;
  if (moboItem?.specs.maxRamGB && ramGB > moboItem.specs.maxRamGB) {
    warningsAr.push(
      `سعة الرام (${formatRamLabel(ramMB)}) تتجاوز الحد الأقصى للوحة الأم (${moboItem.specs.maxRamGB} GB).`,
    );
  }

  // 3. RAM stick count vs Motherboard & Case slots
  const sticks = ramItem?.stats.stickCount ?? 1;
  const moboSlots = moboItem?.specs.ramSlots ?? 2;
  const caseSlots = caseItem?.specs.ramSlots ?? 2;
  const availableRamSlots = Math.min(moboSlots, caseSlots);
  if (sticks > availableRamSlots) {
    warningsAr.push(
      `عدد شرائح الرام (${sticks}) أكبر من المنافذ المتاحة في اللوحة/الصندوق (${availableRamSlots} منافذ).`,
    );
  }

  // 4. PSU wattage vs CPU + GPU TDP
  const psuWatts = psuItem?.specs.wattage ?? 300;
  const systemTdp = estimateSystemTdp(cpuItem, gpuItem, moboItem);
  if (systemTdp > psuWatts) {
    warningsAr.push(
      `قدرة مزود الطاقة (${psuWatts}W) غير كافية لتشغيل المعالج وكرت الشاشة (${systemTdp}W) — قم بترقية الطاقة والتبريد أولاً.`,
    );
  }

  return {
    compatible: warningsAr.length === 0,
    warningsAr,
  };
}

function computeMaxResolution(pcScore: number, monitorItem?: CatalogItem, cameraItem?: CatalogItem): VideoResolution {
  const camTier = cameraItem?.tier ?? 1;
  const monTier = monitorItem?.tier ?? 1;
  const cap = Math.min(pcScore, 20 + Math.max(camTier, monTier) * 9);
  if (cap >= 92 && Math.max(camTier, monTier) >= 8) return '8K';
  if (cap >= 76 && Math.max(camTier, monTier) >= 6) return '4K';
  if (cap >= 58 && Math.max(camTier, monTier) >= 4) return '2K';
  if (cap >= 38 && Math.max(camTier, monTier) >= 3) return '1080p';
  if (cap >= 20) return '720p';
  return '480p';
}

export function computeSetupMetrics(
  equipped: EquippedSetup,
  brokenSlots: SlotType[] = [],
  studioLevel: 1 | 2 | 3 = 1,
): SetupMetrics {
  const brokenSet = new Set(brokenSlots);
  const compat = checkCompatibility(equipped);

  let pcPower = 0;
  let editSpeedSum = 0;
  let editSpeedCount = 0;
  let videoQualityRaw = 0;
  let audioQualityRaw = 0;
  let viewBoost = 0;
  let styleBonus = 0;
  let totalRamMB = 128;

  for (const slot of ALL_SLOT_TYPES) {
    const itemId = equipped[slot];
    if (!itemId) continue;
    const item = getCatalogItem(itemId);
    if (!item) continue;

    const penalty = brokenSet.has(slot) ? 0.35 : 1;
    const s = item.stats;

    // Combine explicit legacy stats + unified 1..100 core stats
    const isPcSlot =
      slot === 'case' ||
      slot === 'motherboard' ||
      slot === 'cpu' ||
      slot === 'ram' ||
      slot === 'gpu' ||
      slot === 'storage' ||
      slot === 'psu_cooling' ||
      slot === 'capture_card';

    if (s.pcPower) {
      pcPower += s.pcPower * penalty;
    } else if (isPcSlot) {
      pcPower += s.performance * 0.28 * penalty;
    }

    if (s.editSpeed) {
      editSpeedSum += s.editSpeed * penalty;
      editSpeedCount += 1;
    } else if (isPcSlot || slot === 'drawing_tablet' || slot === 'stream_deck') {
      editSpeedSum += (0.5 + (s.speed / 100) * 2.2) * penalty;
      editSpeedCount += 1;
    }

    if (s.videoQuality) {
      videoQualityRaw += s.videoQuality * penalty;
    } else if (
      slot === 'camera' ||
      slot === 'monitor' ||
      slot === 'lights' ||
      slot === 'greenscreen' ||
      slot === 'teleprompter' ||
      slot === 'capture_card'
    ) {
      videoQualityRaw += s.quality * 0.34 * penalty;
    }

    if (s.audioQuality) {
      audioQualityRaw += s.audioQuality * penalty;
    } else if (slot === 'mic' || slot === 'headset' || slot === 'speakers') {
      audioQualityRaw += s.quality * 0.35 * penalty;
    }

    if (s.viewBoost) viewBoost += s.viewBoost * penalty;
    if (s.styleScore) styleBonus += s.styleScore * penalty;
    else if (
      slot === 'tv' ||
      slot === 'decor' ||
      slot === 'desk' ||
      slot === 'chair' ||
      slot === 'greenscreen'
    ) {
      styleBonus += s.quality * 0.18 * penalty;
    }

    if (slot === 'ram' && s.ramMB) {
      totalRamMB = s.ramMB;
    }
  }

  // Studio level adds ambient appeal and workspace efficiency
  if (studioLevel === 2) {
    styleBonus += 18;
    viewBoost += 10;
  } else if (studioLevel === 3) {
    styleBonus += 42;
    viewBoost += 24;
  }

  const moboItem = getCatalogItem(equipped.motherboard);
  const cpuItem = getCatalogItem(equipped.cpu);
  const gpuItem = getCatalogItem(equipped.gpu);
  const storageItem = getCatalogItem(equipped.storage);
  const psuItem = getCatalogItem(equipped.psu_cooling);
  const monitorItem = getCatalogItem(equipped.monitor);
  const cameraItem = getCatalogItem(equipped.camera);
  const routerItem = getCatalogItem(equipped.router);
  const upsItem = getCatalogItem(equipped.ups);

  const compatPenalty = compat.compatible ? 1 : 0.65;
  const pcScore = Math.max(
    6,
    Math.min(100, Math.round((pcPower * 0.38 + (moboItem?.stats.performance ?? 10) * 0.14) * compatPenalty)),
  );

  const videoQualityScore = Math.max(
    5,
    Math.min(100, Math.round(videoQualityRaw * 0.36 + styleBonus * 0.13 + pcScore * 0.16)),
  );
  const audioQualityScore = Math.max(5, Math.min(100, Math.round(audioQualityRaw * 0.46 + 4)));

  const avgEditFactor = editSpeedCount > 0 ? editSpeedSum / editSpeedCount : 0.55;
  const ramLogBonus = Math.log2(Math.max(128, totalRamMB) / 128) * 0.24;
  const editSpeedMultiplier = Number(
    Math.max(0.45, Math.min(6.5, (avgEditFactor * 0.92 + ramLogBonus) * compatPenalty)).toFixed(2),
  );

  // Storage capacity -> max stored videos
  const storageGB = storageItem?.specs.storageGB ?? 250;
  const maxVideosStored = Math.max(10, Math.round(storageGB / 25));

  // Router speed -> upload duration
  const uploadSpeedMbps = routerItem?.specs.speedMbps ?? 1;
  const uploadDurationSeconds = Number(
    Math.max(0.4, Math.min(3.2, 2.8 - Math.log10(Math.max(1, uploadSpeedMbps)) * 0.75)).toFixed(2),
  );

  // PSU load & crash risk
  const psuWatts = psuItem?.specs.wattage ?? 300;
  const systemTdpWatts = estimateSystemTdp(cpuItem, gpuItem, moboItem);
  const psuLoadRatio = systemTdpWatts / Math.max(150, psuWatts);
  let crashRiskPercent = 2;
  if (totalRamMB <= 512) crashRiskPercent += 14;
  if (psuLoadRatio > 0.85) crashRiskPercent += 18;
  if (psuLoadRatio > 1.0) crashRiskPercent += 30;
  if (upsItem) crashRiskPercent = Math.max(1, crashRiskPercent - Math.round(upsItem.tier * 2));
  crashRiskPercent = Math.min(65, crashRiskPercent);

  const maxResolution = computeMaxResolution(pcScore, monitorItem, cameraItem);

  // Guidance bottleneck note
  let bottleneckNoteAr: string | null = null;
  if (!compat.compatible) {
    bottleneckNoteAr = compat.warningsAr[0];
  } else if (brokenSlots.length > 0) {
    bottleneckNoteAr = 'يوجد عطل في إحدى القطع يخفض الأداء — قم بإصلاحها أو استبدالها!';
  } else if (totalRamMB <= 512) {
    bottleneckNoteAr = 'الذاكرة العشوائية (RAM) منخفضة جداً وتبطئ المونتاج وتزيد احتمال الانهيار.';
  } else if (psuLoadRatio > 0.85) {
    bottleneckNoteAr = 'استهلاك الطاقة قريب من حد المزود؛ يُنصح بترقية الطاقة والتبريد.';
  } else if (cpuItem && gpuItem && gpuItem.tier - cpuItem.tier >= 2) {
    bottleneckNoteAr = 'المعالج أضعف من كرت الشاشة؛ ترقيته ستسرّع الرندر.';
  } else if (cpuItem && gpuItem && cpuItem.tier - gpuItem.tier >= 2) {
    bottleneckNoteAr = 'كرت الشاشة أضعف من المعالج؛ ترقيته سترفع جودة الفيديو.';
  }

  return {
    pcScore,
    pcPower: Math.round(pcPower),
    editSpeedMultiplier,
    videoQualityScore,
    audioQualityScore,
    totalRamMB,
    viewMultiplier: Number((1 + viewBoost / 100).toFixed(2)),
    styleBonus: Math.round(styleBonus),
    maxResolution,
    maxVideosStored,
    uploadSpeedMbps,
    uploadDurationSeconds,
    crashRiskPercent,
    psuWatts,
    systemTdpWatts,
    compatibilityWarningsAr: compat.warningsAr,
    bottleneckNoteAr,
  };
}

export function calculateEditDurationSeconds(topic: VideoTopic, metrics: SetupMetrics): number {
  const raw = topic.baseEffort / Math.max(0.5, metrics.editSpeedMultiplier);
  return Number(Math.max(1.0, Math.min(8.5, raw)).toFixed(2));
}

export function simulateVideoOutcome(
  state: GameState,
  topic: VideoTopic,
  randomFactor = Math.random(),
): {
  video: PublishedVideo;
  newMilestones: MilestoneInfo[];
  triggeredEvent: ActiveEvent | null;
} {
  const metrics = computeSetupMetrics(state.equipped, state.brokenSlots, state.studioLevel);
  const combinedQuality = Math.round(
    metrics.videoQualityScore * 0.45 +
      metrics.audioQualityScore * 0.35 +
      metrics.pcScore * 0.2,
  );

  const luck = 0.8 + randomFactor * 0.55; // 0.80 .. 1.35
  const wasViral = randomFactor > 0.91 || state.sponsorBoostVideosLeft > 0;
  const viralMult = randomFactor > 0.91 ? 2.6 : 1.0;
  const sponsorMult = state.sponsorBoostVideosLeft > 0 ? 1.35 : 1.0;

  // Resolution bonus boosts discovery slightly
  const resBonusMap: Record<VideoResolution, number> = {
    '480p': 0.95,
    '720p': 1.05,
    '1080p': 1.2,
    '2K': 1.35,
    '4K': 1.55,
    '8K': 1.85,
  };

  const subReach = Math.pow(Math.max(15, state.subscribers), 0.86) * 2.45;
  const qualityBase = 180 + combinedQuality * 15;
  const views = Math.max(
    120,
    Math.round(
      (subReach + qualityBase) *
        topic.trendMultiplier *
        metrics.viewMultiplier *
        resBonusMap[metrics.maxResolution] *
        luck *
        viralMult *
        sponsorMult,
    ),
  );

  const likeRatio = 0.045 + (combinedQuality / 100) * 0.07;
  const likes = Math.max(8, Math.round(views * likeRatio));
  const subsGained = Math.max(
    6,
    Math.round(
      (views * (0.022 + (combinedQuality / 100) * 0.032)) /
        (1 + Math.log10(Math.max(10, state.subscribers)) * 0.14),
    ),
  );

  const rpm = 2.4 + (combinedQuality / 100) * 4.5;
  const adRevenue = Math.round((views / 1000) * rpm * 10) / 10;
  const baseCreatorReward = 22 + Math.round(combinedQuality * 0.8);
  const revenue = Math.max(25, Math.round(adRevenue + baseCreatorReward));

  const video: PublishedVideo = {
    id: `vid_${Date.now()}_${Math.floor(randomFactor * 1000)}`,
    titleAr: topic.titleAr,
    categoryAr: topic.categoryAr,
    day: state.day,
    qualityScore: combinedQuality,
    resolution: metrics.maxResolution,
    views,
    likes,
    subsGained,
    revenue,
    wasViral,
  };

  const nextSubs = state.subscribers + subsGained;
  const newMilestones = MILESTONES.filter(
    (m) => nextSubs >= m.subs && !state.unlockedMilestones.includes(m.subs),
  );

  // Random events: viral wave, hardware break / weak PSU shutdown, sponsor offer
  let triggeredEvent: ActiveEvent | null = null;
  if (!state.activeEvent && state.videos.length >= 1) {
    if (randomFactor > 0.86) {
      triggeredEvent = {
        id: `evt_${Date.now()}`,
        type: 'viral',
        titleAr: 'فيديو ترند مفاجئ!',
        descriptionAr: 'خوارزمية اليوتيوب رشحت مقطعك في الصفحة الرئيسية وحصلت على دفعة مشاهدات قوية!',
        viralMultiplier: 2.0,
        resolved: true,
      };
    } else if (
      randomFactor < Math.min(0.26, metrics.crashRiskPercent / 100) &&
      state.brokenSlots.length === 0
    ) {
      const repairTargets: SlotType[] = ['cpu', 'gpu', 'mic', 'camera', 'monitor', 'psu_cooling'];
      const pickedSlot = repairTargets[Math.floor((randomFactor * 100) % repairTargets.length)];
      const equippedItem = getCatalogItem(state.equipped[pickedSlot]);
      const repairCost = Math.max(18, Math.round((equippedItem?.price ?? 40) * 0.25));
      triggeredEvent = {
        id: `evt_${Date.now()}`,
        type: 'hardware_break',
        titleAr:
          metrics.totalRamMB <= 512 || metrics.psuWatts <= metrics.systemTdpWatts
            ? 'إطفاء مفاجئ / عطل بالقطع!'
            : 'عطل مفاجئ في إحدى القطع!',
        descriptionAr: `تعرّضت قطعة (${equippedItem?.nameAr ?? pickedSlot}) لعطل بسبب الضغط أثناء الرندر. أصلحها أو قم بترقيتها.`,
        affectedSlot: pickedSlot,
        repairCost,
        resolved: false,
      };
    } else if (randomFactor >= 0.42 && randomFactor <= 0.56 && state.subscribers >= 80) {
      const payout = Math.round(90 + Math.sqrt(state.subscribers) * 6.8);
      triggeredEvent = {
        id: `evt_${Date.now()}`,
        type: 'sponsor',
        titleAr: 'عرض رعاية تقنية جديد!',
        descriptionAr: `شركة تقنية تعرض عليك ${payout}$ مقابل الإعلان لها في فيديوهاتك الثلاثة القادمة.`,
        sponsorPayout: payout,
        resolved: false,
      };
    }
  }

  return { video, newMilestones, triggeredEvent };
}

export function checkoutCart(
  state: GameState,
  cartItemIds: string[],
  shippingMethod: ShippingMethod = 'standard',
): { ok: true; nextState: GameState; order: DeliveryOrder } | { ok: false; errorAr: string } {
  if (cartItemIds.length === 0) {
    return { ok: false, errorAr: 'سلة المشتريات فارغة.' };
  }

  let subtotal = 0;
  for (const id of cartItemIds) {
    const item = getCatalogItem(id);
    if (!item) {
      return { ok: false, errorAr: 'يوجد منتج غير صالح في السلة.' };
    }
    if (item.unlockSubs && state.subscribers < item.unlockSubs) {
      return {
        ok: false,
        errorAr: `المنتج "${item.nameAr}" يتطلب ${formatCompactArabicNumber(item.unlockSubs)} مشترك.`,
      };
    }
    subtotal += getEffectivePrice(item, state.day);
  }

  const shippingFee = shippingMethod === 'express' ? EXPRESS_SHIPPING_FEE : 0;
  const total = subtotal + shippingFee;

  if (state.balance < total) {
    return { ok: false, errorAr: `رصيدك غير كافٍ لإتمام الشراء (الإجمالي ${total}$).` };
  }

  const order: DeliveryOrder = {
    id: `ord_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    itemIds: [...cartItemIds],
    totalPaid: total,
    shippingMethod,
    status: 'placed',
    createdAt: Date.now(),
    boxPosition: {
      x: 2.35 + (state.orders.filter((o) => o.status === 'delivered').length % 3) * 0.65,
      z: 2.15,
    },
  };

  return {
    ok: true,
    order,
    nextState: {
      ...state,
      balance: Math.round((state.balance - total) * 100) / 100,
      orders: [...state.orders, order],
    },
  };
}

export function unboxDeliveredOrder(state: GameState, orderId: string): GameState {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order || order.status !== 'delivered') return state;

  return {
    ...state,
    inventory: [...state.inventory, ...order.itemIds],
    orders: state.orders.map((o) => (o.id === orderId ? { ...o, status: 'unboxed' } : o)),
  };
}

export function equipItemFromInventory(
  state: GameState,
  itemId: string,
): GameState & { lastEquipError?: string } {
  const item = getCatalogItem(itemId);
  if (!item) return state;

  const invIndex = state.inventory.indexOf(itemId);
  if (invIndex === -1) return state;

  const compat = checkCompatibility(state.equipped, item);
  if (!compat.compatible) {
    return state;
  }

  const nextInventory = [...state.inventory];
  nextInventory.splice(invIndex, 1);

  const previousEquippedId = state.equipped[item.category];
  if (previousEquippedId && previousEquippedId !== itemId) {
    nextInventory.push(previousEquippedId);
  }

  return {
    ...state,
    equipped: {
      ...state.equipped,
      [item.category]: itemId,
    },
    inventory: nextInventory,
    brokenSlots: state.brokenSlots.filter((s) => s !== item.category),
  };
}

export function sellInventoryItem(state: GameState, itemId: string): GameState {
  const item = getCatalogItem(itemId);
  if (!item) return state;
  const idx = state.inventory.indexOf(itemId);
  if (idx === -1) return state;

  const nextInventory = [...state.inventory];
  nextInventory.splice(idx, 1);

  return {
    ...state,
    balance: state.balance + getSellValue(item),
    inventory: nextInventory,
  };
}

export function toggleWishlistItem(state: GameState, itemId: string): GameState {
  const exists = state.wishlist.includes(itemId);
  return {
    ...state,
    wishlist: exists
      ? state.wishlist.filter((id) => id !== itemId)
      : [...state.wishlist, itemId],
  };
}

export function upgradeStudioLevel(
  state: GameState,
): { ok: true; nextState: GameState } | { ok: false; errorAr: string } {
  const nextLevel = (state.studioLevel + 1) as 2 | 3;
  if (state.studioLevel >= 3) {
    return { ok: false, errorAr: 'وصلت إلى أعلى مستوى استوديو متاح.' };
  }
  const info = STUDIO_LEVELS.find((s) => s.level === nextLevel);
  if (!info) return { ok: false, errorAr: 'المستوى غير متاح.' };

  if (state.subscribers < info.requiredSubs) {
    return {
      ok: false,
      errorAr: `تحتاج إلى ${formatCompactArabicNumber(info.requiredSubs)} مشترك لفتح هذا الاستوديو.`,
    };
  }
  if (state.balance < info.upgradeCost) {
    return {
      ok: false,
      errorAr: `تحتاج إلى ${info.upgradeCost}$ للانتقال إلى ${info.nameAr}.`,
    };
  }

  return {
    ok: true,
    nextState: {
      ...state,
      balance: state.balance - info.upgradeCost,
      studioLevel: nextLevel,
    },
  };
}

export function getOwnedItemsForSlot(state: GameState, slot: SlotType): CatalogItem[] {
  const equippedId = state.equipped[slot];
  const ids = new Set<string>();
  if (equippedId) ids.add(equippedId);
  for (const invId of state.inventory) {
    const item = getCatalogItem(invId);
    if (item && item.category === slot) {
      ids.add(invId);
    }
  }
  return Array.from(ids)
    .map((id) => getCatalogItem(id))
    .filter((item): item is CatalogItem => Boolean(item))
    .sort((a, b) => b.tier - a.tier || b.price - a.price);
}

export function getAllMilestonesRewardItems(subs: number): string[] {
  const rewards: string[] = [];
  for (const item of CATALOG_ITEMS) {
    if (item.unlockSubs && item.price === 0 && subs >= item.unlockSubs) {
      rewards.push(item.id);
    }
  }
  return rewards;
}
