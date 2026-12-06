import type { CatalogItem } from '../types/game';

export interface ProductReview {
  id: string;
  author: string;
  rating: number;
  dateAr: string;
  commentAr: string;
}

export interface SpecRow {
  labelAr: string;
  value: string;
}

const REVIEWER_NAMES = [
  'أحمد العتيبي',
  'سارة المنصور',
  'خالد الدوسري',
  'عمر الغامدي',
  'يوسف الشامسي',
  'نورة القحطاني',
  'فيصل الحربي',
  'ريم الكعبي',
];

const HIGH_TIER_COMMENTS = [
  'أداء جبار في المونتاج والرندر بدون أي تقطيع، فرق شاسع عن جهازي القديم!',
  'جودة تصنيع ممتازة وتفاصيل واضحة في البث والتصوير. أنصح به بشدة لصناع المحتوى.',
  'الاستقرار رائع حتى مع جلسات البث الطويلة، يستاهل كل دولار.',
  'رفعت جودة قناتي وسرعت وقت التصدير إلى النصف بفضل هذه الترقية.',
];

const MID_TIER_COMMENTS = [
  'قيمة ممتازة مقابل السعر، مناسب جداً لبداية القناة وتصوير 1080p.',
  'يعمل بكفاءة وبدون مشاكل، التوصيل كان سريعاً والتغليف محكم.',
  'جيد جداً للمونتاج المتوسط والألعاب الخفيفة، ترقية موفقة.',
  'أداء متوازن ومستقر، خطوة رائعة لتطوير الاستوديو.',
];

const LOW_TIER_COMMENTS = [
  'قطعة اقتصادية تؤدي الغرض في البداية لكنها محدودة مع المشاريع الثقيلة.',
  'مناسبة للبدء بميزانية صغيرة قبل الترقية لاحقاً لفئة أعلى.',
  'أداء متواضع كما هو متوقع من هذا السعر، تفي بالغرض الأساسي.',
  'جيدة للتجارب الأولى في القناة، لكن أنصح بترقيتها مع زيادة المشتركين.',
];

export function generateProductReviews(item: CatalogItem): ProductReview[] {
  let seed = 0;
  for (let i = 0; i < item.id.length; i++) {
    seed = (seed * 33 + item.id.charCodeAt(i)) >>> 0;
  }

  const pool =
    item.tier >= 7
      ? HIGH_TIER_COMMENTS
      : item.tier >= 4
        ? MID_TIER_COMMENTS
        : LOW_TIER_COMMENTS;

  const dates = ['منذ يومين', 'منذ أسبوع', 'منذ 3 أسابيع'];

  return [0, 1, 2].map((idx) => {
    const author = REVIEWER_NAMES[(seed + idx * 3) % REVIEWER_NAMES.length];
    const baseStars = item.rating >= 4.5 ? 5 : item.rating >= 3.7 ? 4 : 3;
    const rating = Math.max(2, Math.min(5, idx === 2 && baseStars > 3 ? baseStars - 1 : baseStars));
    const commentAr = pool[(seed + idx) % pool.length];
    return {
      id: `${item.id}_rev_${idx}`,
      author,
      rating,
      dateAr: dates[idx],
      commentAr,
    };
  });
}

export function buildSpecTableRows(item: CatalogItem): SpecRow[] {
  const rows: SpecRow[] = [
    { labelAr: 'العلامة التجارية', value: item.brand },
    { labelAr: 'سنة الإصدار', value: String(item.year) },
    { labelAr: 'الفئة', value: `المستوى ${item.tier} / 10` },
  ];

  const s = item.specs;
  if (s.ramType) rows.push({ labelAr: 'نوع الذاكرة', value: s.ramType });
  if (s.ramSlots) rows.push({ labelAr: 'عدد الشرائح / المنافذ', value: String(s.ramSlots) });
  if (s.maxRamGB) rows.push({ labelAr: 'الحد الأقصى للرام', value: `${s.maxRamGB} GB` });
  if (s.socket) rows.push({ labelAr: 'المقبس (Socket)', value: s.socket });
  if (s.formFactor) rows.push({ labelAr: 'الحجم القياسي', value: s.formFactor });
  if (s.cores) rows.push({ labelAr: 'الأنوية / الخيوط', value: `${s.cores}C / ${s.threads ?? s.cores}T` });
  if (s.tdpWatts) rows.push({ labelAr: 'استهلاك الطاقة (TDP)', value: `${s.tdpWatts}W` });
  if (s.wattage) rows.push({ labelAr: 'القدرة الكهربائية', value: `${s.wattage}W` });
  if (s.storageGB) rows.push({ labelAr: 'السعة التخزينية', value: s.storageGB >= 1000 ? `${s.storageGB / 1000} TB` : `${s.storageGB} GB` });
  if (s.gpuSlots) rows.push({ labelAr: 'منافذ كرت الشاشة', value: String(s.gpuSlots) });
  if (s.driveBays) rows.push({ labelAr: 'أماكن الأقراص', value: String(s.driveBays) });
  if (s.sizeInch) rows.push({ labelAr: 'المقاس', value: `${s.sizeInch}"` });
  if (s.resolution) rows.push({ labelAr: 'الدقة', value: s.resolution });
  if (s.refreshHz) rows.push({ labelAr: 'معدل التحديث', value: `${s.refreshHz} Hz` });
  if (s.speedMbps) rows.push({ labelAr: 'السرعة', value: `${s.speedMbps} Mbps` });
  if (s.isEcc) rows.push({ labelAr: 'تصحيح أخطاء ECC', value: 'مدعوم' });

  rows.push({ labelAr: 'الأداء', value: `${item.stats.performance}/100` });
  rows.push({ labelAr: 'الجودة', value: `${item.stats.quality}/100` });
  rows.push({ labelAr: 'السرعة', value: `${item.stats.speed}/100` });
  rows.push({ labelAr: 'الاعتمادية', value: `${item.stats.reliability}/100` });

  return rows;
}
