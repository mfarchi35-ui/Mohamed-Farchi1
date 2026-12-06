import {
  Backpack,
  BarChart3,
  Bell,
  Box,
  Calendar,
  Eye,
  Mail,
  Pause,
  Play,
  ShoppingCart,
  Star,
  Video,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { getCatalogItem } from '../data/catalog';
import {
  computeSetupMetrics,
  formatCompactArabicNumber,
} from '../game/economy';
import { SLOT_LABELS_AR, type ActiveEvent, type GameState, type SlotType } from '../types/game';

interface GameHudProps {
  state: GameState;
  muted: boolean;
  nearbyBoxOrderId: string | null;
  nearDesk: boolean;
  hoverHint: { labelAr: string; slot?: SlotType; orderId?: string } | null;
  milestoneBanner: string | null;
  onOpenProduce: () => void;
  onOpenShop: () => void;
  onOpenInventory: () => void;
  onOpenMail: () => void;
  onOpenChannel: () => void;
  onTogglePcPanel: () => void;
  onUnboxOrder: (orderId: string) => void;
  onToggleMute: () => void;
  onPause: () => void;
  onResolveEvent: (action: 'accept' | 'repair' | 'dismiss') => void;
}

const WHITE_PILLOW_CARD =
  'bg-gradient-to-b from-white to-slate-100 border border-white/95 text-slate-900 shadow-[0_8px_20px_rgba(15,23,42,0.34),inset_0_-3px_0_rgba(203,213,225,0.9)]';

export function GameHud({
  state,
  muted,
  nearbyBoxOrderId,
  nearDesk,
  hoverHint,
  milestoneBanner,
  onOpenProduce,
  onOpenShop,
  onOpenInventory,
  onOpenMail,
  onOpenChannel,
  onTogglePcPanel,
  onUnboxOrder,
  onToggleMute,
  onPause,
  onResolveEvent,
}: GameHudProps) {
  const metrics = computeSetupMetrics(state.equipped, state.brokenSlots, state.studioLevel);
  const deliveredCount = state.orders.filter((o) => o.status === 'delivered').length;
  const shippingOrders = state.orders.filter(
    (o) => o.status === 'placed' || o.status === 'shipped' || o.status === 'out_for_delivery',
  );
  const hasUnreadAlert =
    deliveredCount > 0 ||
    metrics.compatibilityWarningsAr.length > 0 ||
    Boolean(state.activeEvent && !state.activeEvent.resolved);

  // Career level & XP bar derived from videos published, subscribers, and PC score
  const xpTotal =
    state.videos.length * 45 +
    Math.floor(Math.log10(Math.max(10, state.subscribers)) * 55) +
    Math.floor(metrics.pcScore * 0.6);
  const creatorLevel = Math.max(1, 1 + Math.floor(xpTotal / 100));
  const levelProgress = Math.max(12, xpTotal % 100);

  const renderEventBanner = (evt: ActiveEvent) => (
    <div className="pointer-events-auto max-w-md mx-auto mt-3 p-3.5 rounded-2xl bg-white border border-amber-300 shadow-2xl text-xs space-y-2 text-slate-900">
      <div className="font-extrabold text-amber-700 text-sm">{evt.titleAr}</div>
      <p className="text-slate-600 leading-relaxed">{evt.descriptionAr}</p>
      <div className="flex items-center justify-end gap-2">
        {evt.type === 'sponsor' && (
          <button
            type="button"
            onClick={() => onResolveEvent('accept')}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
          >
            قبول الرعاية (+${evt.sponsorPayout})
          </button>
        )}
        {evt.type === 'hardware_break' && (
          <button
            type="button"
            disabled={state.balance < (evt.repairCost ?? 0)}
            onClick={() => onResolveEvent('repair')}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white font-bold cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>إصلاح (${evt.repairCost})</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onResolveEvent('dismiss')}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
        >
          تجاهل
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-4 md:p-5">
      {/* Top Floating Pillowy Stat Cards + Notification Bell */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Center-Right Top Metrics Group */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 sm:gap-3">
            {/* 1. Balance Card (Gold Coin + Balance) */}
            <div
              className={`inline-flex items-center gap-2.5 px-3.5 sm:px-4 py-2 rounded-2xl ${WHITE_PILLOW_CARD}`}
            >
              <span
                aria-hidden="true"
                className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 border-2 border-amber-200 text-amber-950 font-extrabold text-sm flex items-center justify-center shadow-sm shrink-0"
              >
                $
              </span>
              <span
                data-testid="hud-balance"
                className="text-sm sm:text-base md:text-lg font-mono-nums font-extrabold text-slate-900 whitespace-nowrap"
              >
                {state.balance.toLocaleString('en-US')}
              </span>
            </div>

            {/* 2. Subscribers Card (YouTube Red Badge + Count) */}
            <div
              className={`inline-flex items-center gap-2.5 px-3.5 sm:px-4 py-2 rounded-2xl ${WHITE_PILLOW_CARD}`}
            >
              <span
                aria-hidden="true"
                className="w-8 h-6 rounded-lg bg-red-600 text-white flex items-center justify-center shadow-sm shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
              </span>
              <span
                data-testid="hud-subs"
                className="text-sm sm:text-base md:text-lg font-mono-nums font-extrabold text-slate-900 whitespace-nowrap"
              >
                {formatCompactArabicNumber(state.subscribers)}
              </span>
            </div>

            {/* 3. Level Progress & Day Card */}
            <div
              className={`inline-flex items-center gap-3 px-3.5 sm:px-4 py-2 rounded-2xl ${WHITE_PILLOW_CARD}`}
            >
              <div className="flex items-center gap-2">
                <Star className="w-6 h-6 text-amber-400 fill-amber-400 drop-shadow-sm shrink-0" />
                <div className="leading-tight">
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900 whitespace-nowrap">
                    المستوى {creatorLevel}
                  </div>
                  <div className="w-16 sm:w-20 h-2 rounded-full bg-slate-200 overflow-hidden mt-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-sky-400"
                      style={{ width: `${levelProgress}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="hidden sm:block h-6 w-px bg-slate-200" aria-hidden="true" />

              <div className="hidden sm:flex items-center gap-1.5 text-slate-800 font-extrabold text-xs sm:text-sm whitespace-nowrap">
                <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
                <span>اليوم {state.day}</span>
              </div>
            </div>
          </div>

          {/* Corner Utility Buttons (Bell + PC Cover + Mute + Pause) */}
          <div className="pointer-events-auto flex items-center gap-2">
            {shippingOrders.length > 0 && (
              <div
                className={`hidden md:inline-flex items-center px-3 py-2 rounded-2xl text-xs font-extrabold text-amber-700 ${WHITE_PILLOW_CARD}`}
              >
                {shippingOrders.some((o) => o.shippingMethod === 'express')
                  ? 'شحن سريع في الطريق...'
                  : 'طلب في الطريق...'}
              </div>
            )}

            {deliveredCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  const first = state.orders.find((o) => o.status === 'delivered');
                  if (first) onUnboxOrder(first.id);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-gradient-to-b from-amber-400 to-amber-500 border border-amber-300 text-slate-950 text-xs font-extrabold shadow-[0_8px_18px_rgba(245,158,11,0.35),inset_0_-3px_0_rgba(180,83,9,0.35)] cursor-pointer whitespace-nowrap"
              >
                <Box className="w-4 h-4" />
                <span>طرد عند الباب ({deliveredCount})</span>
              </button>
            )}

            {/* Open/Close PC Glass Side Panel */}
            <button
              type="button"
              onClick={onTogglePcPanel}
              aria-label={state.pcSidePanelOpen ? 'إغلاق غطاء PC' : 'فتح غطاء PC'}
              title={state.pcSidePanelOpen ? 'إغلاق غطاء الصندوق' : 'معاينة داخل الصندوق'}
              className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-transform active:translate-y-0.5 cursor-pointer ${
                state.pcSidePanelOpen
                  ? 'bg-gradient-to-b from-cyan-400 to-sky-500 border border-cyan-300 text-slate-950 shadow-[0_8px_18px_rgba(14,165,233,0.35),inset_0_-3px_0_rgba(3,105,161,0.4)]'
                  : `${WHITE_PILLOW_CARD} hover:brightness-98`
              }`}
            >
              <Eye className="w-5 h-5" />
            </button>

            {/* Mute Toggle */}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-transform active:translate-y-0.5 cursor-pointer ${WHITE_PILLOW_CARD} hover:brightness-98`}
            >
              {muted ? <VolumeX className="w-5 h-5 text-rose-600" /> : <Volume2 className="w-5 h-5" />}
            </button>

            {/* Pause Button */}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="إيقاف مؤقت"
              className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-transform active:translate-y-0.5 cursor-pointer ${WHITE_PILLOW_CARD} hover:brightness-98`}
            >
              <Pause className="w-5 h-5" />
            </button>

            {/* Notification Bell matching reference image */}
            <button
              type="button"
              onClick={onOpenMail}
              aria-label="الإشعارات والبريد"
              className={`relative w-11 h-11 rounded-2xl flex items-center justify-center transition-transform active:translate-y-0.5 cursor-pointer ${WHITE_PILLOW_CARD} hover:brightness-98`}
            >
              <Bell className="w-5 h-5 fill-slate-900 text-slate-900" />
              {hasUnreadAlert && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-[11px] font-extrabold flex items-center justify-center border-2 border-white shadow">
                  !
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Milestone celebration toast */}
        {milestoneBanner && (
          <div className="pointer-events-auto max-w-md mx-auto mt-3 px-4 py-2.5 rounded-2xl bg-emerald-600 border border-emerald-400 text-white text-xs font-extrabold text-center shadow-xl">
            {milestoneBanner}
          </div>
        )}

        {/* Active Random Event */}
        {state.activeEvent && !state.activeEvent.resolved && renderEventBanner(state.activeEvent)}
      </div>

      {/* Bottom Dock + Contextual World Prompts */}
      <div className="flex flex-col items-center gap-2.5">
        {hoverHint && (
          <div className="px-4 py-1.5 rounded-xl bg-slate-900/90 border border-white/20 text-xs text-white font-bold shadow-lg">
            {hoverHint.slot ? (
              <span>
                {SLOT_LABELS_AR[hoverHint.slot]}:{' '}
                <strong className="text-amber-400">
                  {getCatalogItem(state.equipped[hoverHint.slot])?.nameAr ?? 'فارغ'}
                </strong>{' '}
                (انقر للترقية)
              </span>
            ) : (
              <span className="text-amber-300">انقر أو اضغط E لفتح الطرد</span>
            )}
          </div>
        )}

        {nearbyBoxOrderId && (
          <button
            type="button"
            onClick={() => onUnboxOrder(nearbyBoxOrderId)}
            className="pointer-events-auto inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-b from-[#fcd07c] to-[#efa13b] border border-[#fde4a8] text-[#4e2a04] font-black text-sm shadow-[0_10px_24px_rgba(15,23,42,0.45),inset_0_-4px_0_rgba(194,114,14,0.65)] hover:brightness-105 active:translate-y-0.5 transition-all cursor-pointer"
          >
            <Box className="w-4 h-4" />
            <span>اضغط E أو انقر هنا لفتح الطرد</span>
          </button>
        )}

        {!nearbyBoxOrderId && nearDesk && (
          <div className="text-[11px] text-slate-100 bg-slate-900/80 px-3.5 py-1 rounded-xl border border-white/15 shadow">
            انقر على أي قطعة فوق المكتب لترقيتها أو اضغط «صنع فيديو»
          </div>
        )}

        {/* Unified 5-Button White Pillowy Bottom Dock (mirrors reference layout) */}
        <nav
          aria-label="أدوات الاستوديو"
          className="pointer-events-auto flex items-stretch justify-center gap-1 sm:gap-1.5 p-1.5 rounded-[24px] bg-gradient-to-b from-white to-slate-100 border border-white/95 shadow-[0_14px_32px_rgba(15,23,42,0.45),inset_0_-3px_0_rgba(203,213,225,0.95)]"
        >
          {/* 1. المتجر (Shop) */}
          <button
            type="button"
            onClick={onOpenShop}
            className="flex flex-col items-center justify-center gap-1 px-3.5 sm:px-6 py-2 rounded-2xl text-slate-900 hover:bg-slate-200/70 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.2]" />
            <span className="text-[11px] sm:text-xs font-extrabold">المتجر</span>
          </button>

          {/* 2. المخزون (Inventory) */}
          <button
            type="button"
            onClick={onOpenInventory}
            className="flex flex-col items-center justify-center gap-1 px-3.5 sm:px-6 py-2 rounded-2xl text-slate-900 hover:bg-slate-200/70 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Backpack className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.2]" />
            <span className="text-[11px] sm:text-xs font-extrabold">المخزون</span>
          </button>

          {/* 3. صنع فيديو (Center Highlighted Primary Action) */}
          <button
            type="button"
            onClick={onOpenProduce}
            className="flex flex-col items-center justify-center gap-1 px-5 sm:px-8 py-2 rounded-2xl bg-slate-200/95 hover:bg-slate-300/80 text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_6px_rgba(15,23,42,0.1)] active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Video className="w-6 h-6 sm:w-7 sm:h-7 fill-slate-950 text-slate-950" />
            <span className="text-[11px] sm:text-xs font-extrabold">صنع فيديو</span>
          </button>

          {/* 4. البريد (Mail / Inbox) */}
          <button
            type="button"
            onClick={onOpenMail}
            className="relative flex flex-col items-center justify-center gap-1 px-3.5 sm:px-6 py-2 rounded-2xl text-slate-900 hover:bg-slate-200/70 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Mail className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.2]" />
            <span className="text-[11px] sm:text-xs font-extrabold">البريد</span>
            {hasUnreadAlert && (
              <span className="absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center border border-white">
                {deliveredCount > 0 ? deliveredCount : '!'}
              </span>
            )}
          </button>

          {/* 5. الإحصائيات (Channel & Studio Stats) */}
          <button
            type="button"
            onClick={onOpenChannel}
            className="flex flex-col items-center justify-center gap-1 px-3.5 sm:px-6 py-2 rounded-2xl text-slate-900 hover:bg-slate-200/70 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.4]" />
            <span className="text-[11px] sm:text-xs font-extrabold">الإحصائيات</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
