import { useMemo } from 'react';
import { Backpack, CheckCircle2, LampDesk, Sparkles } from 'lucide-react';
import { getCatalogItem } from '../data/catalog';
import { checkCompatibility } from '../game/economy';
import { SLOT_LABELS_AR, type CatalogItem, type EquippedSetup } from '../types/game';
import { ProductArtwork } from './ProductArtwork';

interface UnboxingModalProps {
  itemIds: string[];
  equipped: EquippedSetup;
  onPlaceOnDesk: (itemIds: string[]) => void;
  onKeepInInventory: () => void;
}

function GlowingOpenParcelSvg() {
  return (
    <svg
      viewBox="0 0 280 180"
      className="w-60 h-40 sm:w-72 sm:h-44 drop-shadow-[0_18px_28px_rgba(15,23,42,0.65)] select-none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="boxLightBurst" cx="50%" cy="62%" r="52%">
          <stop offset="0%" stopColor="#fffbeb" stopOpacity="0.98" />
          <stop offset="40%" stopColor="#fde047" stopOpacity="0.65" />
          <stop offset="80%" stopColor="#f59e0b" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="boxRay" x1="0.5" y1="1" x2="0.5" y2="0">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="kraftFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d9a166" />
          <stop offset="100%" stopColor="#aa713b" />
        </linearGradient>
        <linearGradient id="kraftSide" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c48a4f" />
          <stop offset="100%" stopColor="#8c5829" />
        </linearGradient>
        <linearGradient id="kraftFlap" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f0c38e" />
          <stop offset="100%" stopColor="#c78b4f" />
        </linearGradient>
      </defs>

      {/* Light cone bursting upward from open parcel */}
      <polygon points="82,92 42,6 238,6 198,92" fill="url(#boxRay)" />
      <ellipse cx="140" cy="76" rx="115" ry="64" fill="url(#boxLightBurst)" />

      {/* Sparkle stars */}
      <g fill="#fef08a">
        <path d="M58 46l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" opacity="0.9" />
        <path d="M222 38l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" opacity="0.85" />
        <circle cx="88" cy="24" r="2.5" opacity="0.8" />
        <circle cx="195" cy="20" r="2.5" opacity="0.85" />
        <circle cx="212" cy="64" r="2" opacity="0.7" />
        <circle cx="68" cy="68" r="2" opacity="0.7" />
      </g>

      {/* Back inner dark cavity */}
      <polygon points="80,90 140,70 200,90 140,110" fill="#7c4a1d" />
      <polygon points="85,89 140,73 195,89 140,104" fill="#fde68a" opacity="0.8" />

      {/* Back flaps */}
      <polygon points="80,90 140,70 124,52 64,72" fill="url(#kraftFlap)" stroke="#925a26" strokeWidth="1.2" />
      <polygon points="200,90 140,70 156,52 216,72" fill="url(#kraftFlap)" stroke="#925a26" strokeWidth="1.2" />

      {/* Box Body Left & Right faces */}
      <polygon points="80,90 140,110 140,168 80,146" fill="url(#kraftFront)" stroke="#7c4a1d" strokeWidth="1.2" />
      <polygon points="200,90 140,110 140,168 200,146" fill="url(#kraftSide)" stroke="#683d16" strokeWidth="1.2" />

      {/* Front Open Flaps */}
      <polygon points="80,90 140,110 122,128 60,106" fill="#f3ca99" stroke="#925a26" strokeWidth="1.2" />
      <polygon points="200,90 140,110 158,128 220,106" fill="#e5b37b" stroke="#854f20" strokeWidth="1.2" />

      {/* White Shipping Label + Barcode on front-left */}
      <g transform="skewY(18)">
        <rect x="92" y="88" width="32" height="24" rx="2.5" fill="#f8fafc" opacity="0.94" />
        <path d="M96 94h24M96 99h18M96 105h2v4M100 105h1v4M103 105h3v4M108 105h1v4M111 105h2v4M115 105h2v4" stroke="#334155" strokeWidth="1.4" />
      </g>
    </svg>
  );
}

export function UnboxingModal({
  itemIds,
  equipped,
  onPlaceOnDesk,
  onKeepInInventory,
}: UnboxingModalProps) {
  const groupedItems = useMemo(() => {
    const map = new Map<string, { item: CatalogItem; quantity: number }>();
    for (const id of itemIds) {
      const found = getCatalogItem(id);
      if (!found) continue;
      const existing = map.get(id);
      if (existing) {
        existing.quantity += 1;
      } else {
        map.set(id, { item: found, quantity: 1 });
      }
    }
    return Array.from(map.values());
  }, [itemIds]);

  const anyCompatible = useMemo(
    () => groupedItems.some(({ item }) => checkCompatibility(equipped, item).compatible),
    [groupedItems, equipped],
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/60 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تم فتح الصندوق"
        className="w-full max-w-2xl flex flex-col items-center text-center space-y-5 animate-[fadeIn_220ms_ease-out]"
      >
        {/* Stylized Gold Game Title */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-extrabold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>طرد جديد وصل إلى الاستوديو</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-[#fde68a] tracking-tight drop-shadow-[0_4px_0_rgba(69,26,3,0.95)]">
            تم فتح الصندوق!
          </h2>
        </div>

        {/* Floating Hardware Items + Glowing Open Parcel */}
        <div className="relative flex flex-col items-center justify-end pt-2">
          {/* Floating Item Showcase Row */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 sm:gap-4 -mb-6 px-2">
            {groupedItems.slice(0, 4).map(({ item, quantity }, idx) => {
              const tiltClass =
                groupedItems.length === 1
                  ? 'rotate-0'
                  : idx % 2 === 0
                    ? '-rotate-3'
                    : 'rotate-3';
              const isCompat = checkCompatibility(equipped, item).compatible;

              return (
                <div
                  key={item.id}
                  className={`relative w-36 sm:w-44 rounded-2xl bg-white border-2 border-amber-200 p-2.5 shadow-[0_14px_32px_rgba(251,191,36,0.45)] transition-transform hover:scale-105 ${tiltClass}`}
                >
                  {quantity > 1 && (
                    <span className="absolute -top-2 -left-2 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-mono-nums font-black shadow">
                      ×{quantity}
                    </span>
                  )}
                  <ProductArtwork
                    item={item}
                    variant="light"
                    className="h-24 sm:h-28 w-full rounded-xl mb-2"
                  />
                  <div className="text-xs font-extrabold text-slate-900 line-clamp-1">
                    {item.nameAr}
                  </div>
                  <div className="flex items-center justify-center gap-1 mt-0.5 text-[10px] font-bold text-slate-500">
                    <span>{SLOT_LABELS_AR[item.category]}</span>
                    {isCompat && <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />}
                  </div>
                </div>
              );
            })}
            {groupedItems.length > 4 && (
              <div className="px-3 py-1.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-extrabold shadow">
                + {groupedItems.length - 4} قطع أخرى
              </div>
            )}
          </div>

          <GlowingOpenParcelSvg />
        </div>

        {/* Two Tactile 3D Beveled Action Buttons matching screenshot */}
        <div className="flex flex-wrap items-center justify-center gap-3.5 pt-1">
          <button
            type="button"
            onClick={() => onPlaceOnDesk(itemIds)}
            className="inline-flex items-center justify-center gap-2.5 min-w-[190px] px-7 py-3.5 rounded-2xl bg-gradient-to-b from-[#fcd07c] to-[#efa13b] border border-[#fde4a8] text-[#4e2a04] font-black text-base shadow-[0_10px_24px_rgba(15,23,42,0.5),inset_0_-4px_0_rgba(194,114,14,0.7)] hover:brightness-105 active:translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
          >
            <LampDesk className="w-5 h-5" />
            <span>{anyCompatible ? 'ضعه على المكتب' : 'فحص التركيب'}</span>
          </button>

          <button
            type="button"
            onClick={onKeepInInventory}
            className="inline-flex items-center justify-center gap-2.5 min-w-[190px] px-7 py-3.5 rounded-2xl bg-gradient-to-b from-[#89c4f4] to-[#4f97de] border border-[#b9defb] text-[#0f294a] font-black text-base shadow-[0_10px_24px_rgba(15,23,42,0.5),inset_0_-4px_0_rgba(29,94,166,0.7)] hover:brightness-105 active:translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
          >
            <Backpack className="w-5 h-5" />
            <span>إلى المخزون</span>
          </button>
        </div>
      </div>
    </div>
  );
}
