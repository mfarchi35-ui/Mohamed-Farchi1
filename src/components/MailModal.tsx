import { AlertTriangle, Box, CheckCircle2, Mail, Package, Sparkles, Wrench, X } from 'lucide-react';
import { computeSetupMetrics } from '../game/economy';
import type { GameState } from '../types/game';

interface MailModalProps {
  state: GameState;
  onResolveEvent: (action: 'accept' | 'repair' | 'dismiss') => void;
  onUnboxOrder: (orderId: string) => void;
  onOpenInventory: () => void;
  onClose: () => void;
}

export function MailModal({
  state,
  onResolveEvent,
  onUnboxOrder,
  onOpenInventory,
  onClose,
}: MailModalProps) {
  const metrics = computeSetupMetrics(state.equipped, state.brokenSlots, state.studioLevel);
  const deliveredOrders = state.orders.filter((o) => o.status === 'delivered');
  const activeOrders = state.orders.filter(
    (o) => o.status === 'placed' || o.status === 'shipped' || o.status === 'out_for_delivery',
  );
  const hasActiveEvent = Boolean(state.activeEvent && !state.activeEvent.resolved);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/70 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="البريد والإشعارات"
        className="w-full max-w-xl max-h-[84vh] flex flex-col rounded-3xl bg-white text-slate-900 border border-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base md:text-lg font-extrabold text-slate-900">البريد والإشعارات</h2>
              <p className="text-xs text-slate-500">عروض الرعاية، حالة الطرود، وتنبيهات الاستوديو</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق البريد"
            className="p-2 rounded-xl hover:bg-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/50">
          {/* Active Random Event / Sponsor Offer */}
          {hasActiveEvent && state.activeEvent && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5">
              <div className="flex items-center gap-2 text-amber-800 font-extrabold text-sm">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>{state.activeEvent.titleAr}</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{state.activeEvent.descriptionAr}</p>
              <div className="flex items-center justify-end gap-2 pt-1">
                {state.activeEvent.type === 'sponsor' && (
                  <button
                    type="button"
                    onClick={() => onResolveEvent('accept')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    قبول الرعاية (+${state.activeEvent.sponsorPayout})
                  </button>
                )}
                {state.activeEvent.type === 'hardware_break' && (
                  <button
                    type="button"
                    disabled={state.balance < (state.activeEvent.repairCost ?? 0)}
                    onClick={() => onResolveEvent('repair')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>إصلاح (${state.activeEvent.repairCost})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onResolveEvent('dismiss')}
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  تجاهل
                </button>
              </div>
            </div>
          )}

          {/* Delivered Boxes */}
          {deliveredOrders.map((order) => (
            <div
              key={order.id}
              className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Box className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">وصل طرد جديد إلى باب الاستوديو</div>
                  <div className="text-xs text-slate-500">
                    يحتوي على {order.itemIds.length} قطعة · الإجمالي ${order.totalPaid}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onUnboxOrder(order.id);
                  onClose();
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer shrink-0"
              >
                فتح الطرد
              </button>
            </div>
          ))}

          {/* Active Shipping */}
          {activeOrders.map((order) => (
            <div
              key={order.id}
              className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {order.shippingMethod === 'express' ? 'طلب شحن سريع في الطريق' : 'طلب شحن عادي في الطريق'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {order.status === 'placed'
                      ? 'تم تجهيز الطلب'
                      : order.status === 'shipped'
                        ? 'تم الشحن'
                        : 'خرج للتوصيل'}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Compatibility / Bottleneck Advisory */}
          {(metrics.compatibilityWarningsAr.length > 0 || metrics.bottleneckNoteAr) && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-rose-900">ملاحظة تقنية حول الجهاز</div>
                  <div className="text-xs text-rose-700 mt-0.5 leading-relaxed">
                    {metrics.compatibilityWarningsAr[0] ?? metrics.bottleneckNoteAr}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenInventory();
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                فحص القطع
              </button>
            </div>
          )}

          {/* Empty Inbox State */}
          {!hasActiveEvent &&
            deliveredOrders.length === 0 &&
            activeOrders.length === 0 &&
            metrics.compatibilityWarningsAr.length === 0 &&
            !metrics.bottleneckNoteAr && (
              <div className="py-10 text-center space-y-2">
                <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto" />
                <div className="text-sm font-bold text-slate-800">صندوق البريد نظيف تماماً</div>
                <p className="text-xs text-slate-500">
                  ستظهر هنا عروض الرعاية، إشعارات التوصيل، وتنبيهات التوافق عند وصولها.
                </p>
              </div>
            )}
        </div>
      </div>
    </div>
  );
}
