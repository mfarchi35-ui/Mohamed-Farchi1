import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, PackageCheck, Truck } from 'lucide-react';
import { getCatalogItem } from '../data/catalog';
import type { CatalogItem, DeliveryOrder } from '../types/game';
import { ProductArtwork } from './ProductArtwork';

interface OrderTrackingViewProps {
  orders: DeliveryOrder[];
  selectedOrderId: string | null;
  onSelectOrder: (orderId: string) => void;
  onBackToShop: () => void;
  onReturnToStudio: () => void;
}

function formatTrackingCode(orderId: string): string {
  const cleaned = orderId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const tail = cleaned.slice(-8).padStart(8, '4');
  return `SA${tail}GR`;
}

function BlueDeliveryTruckSvg() {
  return (
    <svg
      viewBox="0 0 130 88"
      className="w-24 h-16 sm:w-28 sm:h-20 drop-shadow-[0_10px_14px_rgba(30,58,138,0.28)]"
      aria-hidden="true"
    >
      {/* Speed lines */}
      <path d="M98 34h24M104 44h22M100 54h18" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />

      {/* Ground shadow */}
      <ellipse cx="56" cy="77" rx="40" ry="6" fill="#94a3b8" opacity="0.35" />

      {/* Cargo box (rear, right side since truck faces left in RTL progress) */}
      <rect x="44" y="25" width="50" height="38" rx="7" fill="#3b82f6" />
      <rect x="47" y="28" width="44" height="32" rx="5" fill="#4f8df7" />

      {/* Parcel sitting on top & side */}
      <g>
        <rect x="55" y="10" width="22" height="18" rx="3" fill="#d9a066" stroke="#b67d46" strokeWidth="1.5" />
        <path d="M66 10v18M55 18h22" stroke="#f3d2a8" strokeWidth="2.5" opacity="0.7" />
        <rect x="61" y="34" width="20" height="16" rx="2.5" fill="#d9a066" stroke="#b67d46" strokeWidth="1.5" />
        <path d="M71 34v16" stroke="#f3d2a8" strokeWidth="2.2" opacity="0.7" />
      </g>

      {/* Cab (front, left side) */}
      <path
        d="M14 44c0-9 6-16 15-16h17v35H14V44z"
        fill="#2563eb"
      />
      {/* Windshield */}
      <path
        d="M18 42c0-6 4-10 10-10h12v14H18v-4z"
        fill="#bfdbfe"
      />
      {/* Headlight */}
      <rect x="12" y="51" width="5" height="6" rx="2" fill="#fde047" />
      {/* Bumper */}
      <rect x="11" y="60" width="84" height="6" rx="3" fill="#1e3a8a" />

      {/* Wheels */}
      <circle cx="29" cy="67" r="9.5" fill="#1e293b" />
      <circle cx="29" cy="67" r="4.5" fill="#cbd5e1" />
      <circle cx="77" cy="67" r="9.5" fill="#1e293b" />
      <circle cx="77" cy="67" r="4.5" fill="#cbd5e1" />
    </svg>
  );
}

export function OrderTrackingView({
  orders,
  selectedOrderId,
  onSelectOrder,
  onBackToShop,
  onReturnToStudio,
}: OrderTrackingViewProps) {
  const activeOrder = useMemo(() => {
    if (orders.length === 0) return null;
    if (selectedOrderId) {
      const match = orders.find((o) => o.id === selectedOrderId);
      if (match) return match;
    }
    return orders[0];
  }, [orders, selectedOrderId]);

  const [now, setNow] = useState(() => Date.now());

  const isInTransit =
    activeOrder !== null &&
    activeOrder.status !== 'delivered' &&
    activeOrder.status !== 'unboxed';

  useEffect(() => {
    if (!isInTransit) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [isInTransit, activeOrder?.id]);

  if (!activeOrder) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-xs">
        <Truck className="w-10 h-10 text-slate-300 mx-auto" />
        <p className="text-sm font-bold text-slate-600">
          لا توجد طلبات نشطة حالياً لتتبعها.
        </p>
        <button
          type="button"
          onClick={onBackToShop}
          className="px-5 py-2 rounded-full bg-gradient-to-b from-[#f6a64c] to-[#e78b2d] text-white font-extrabold text-xs shadow-sm cursor-pointer"
        >
          العودة للتسوق
        </button>
      </div>
    );
  }

  const orderItems = activeOrder.itemIds
    .map((id) => getCatalogItem(id))
    .filter((x): x is CatalogItem => Boolean(x));
  const firstItem = orderItems[0];

  const totalDurationMs = activeOrder.shippingMethod === 'express' ? 5000 : 10000;
  const elapsedMs = Math.max(0, now - activeOrder.createdAt);
  const remainingSec =
    activeOrder.status === 'delivered' || activeOrder.status === 'unboxed'
      ? 0
      : Math.max(1, Math.ceil((totalDurationMs - elapsedMs) / 1000));

  const stepIndex =
    activeOrder.status === 'delivered' || activeOrder.status === 'unboxed'
      ? 2
      : activeOrder.status === 'out_for_delivery' || activeOrder.status === 'shipped'
        ? 1
        : 0;

  // Progress percentage from right (تم الطلب = 12%) -> middle (في الطريق = 50%) -> left (تم التوصيل = 88%)
  const progressPct =
    activeOrder.status === 'delivered' || activeOrder.status === 'unboxed'
      ? 100
      : activeOrder.status === 'out_for_delivery'
        ? 56
        : activeOrder.status === 'shipped'
          ? 36
          : 14;

  const trackingCode = formatTrackingCode(activeOrder.id);

  return (
    <div className="space-y-4">
      {/* Page Title + Order Switcher + Back Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-black text-slate-900">تتبع الطلب</h2>
          {orders.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {orders.map((ord, idx) => {
                const selected = ord.id === activeOrder.id;
                const labelItem = getCatalogItem(ord.itemIds[0]);
                return (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => onSelectOrder(ord.id)}
                    className={`px-3 py-1 rounded-full text-xs font-bold border whitespace-nowrap cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#1e4b94] border-[#1e4b94] text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-[#1e4b94]'
                    }`}
                  >
                    #{idx + 1} · {labelItem?.nameAr ?? 'شحنة'}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onBackToShop}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white border border-slate-200 hover:border-[#1e4b94] text-[#1e4b94] text-xs font-extrabold shadow-xs cursor-pointer"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>العودة للمتجر</span>
        </button>
      </div>

      {/* Two-Column Layout matching reference image */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Right Column in RTL (First child): Shipment Details + Tracking Number */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Card 1: Shipment Details */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-3 flex-1">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">تفاصيل الشحنة</h3>
              <span className="text-xs font-bold text-[#1e4b94]">
                {activeOrder.shippingMethod === 'express' ? 'شحن سريع' : 'شحن عادي'}
              </span>
            </div>

            {firstItem && (
              <div className="rounded-2xl border border-slate-200/80 bg-[#f8fafc]/70 p-3 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 text-right space-y-1">
                  <div className="text-sm font-extrabold text-slate-900 leading-snug line-clamp-2">
                    {firstItem.nameAr}
                  </div>
                  {orderItems.length > 1 && (
                    <div className="text-xs font-bold text-slate-500">
                      + {orderItems.length - 1} قطع أخرى في الطرد
                    </div>
                  )}
                  <div className="text-xs font-mono-nums font-extrabold text-[#1e4b94]">
                    ${activeOrder.totalPaid.toLocaleString('en-US')}
                  </div>
                </div>
                <ProductArtwork
                  item={firstItem}
                  variant="light"
                  className="w-20 h-16 rounded-xl shrink-0"
                />
              </div>
            )}

            {orderItems.length > 1 && (
              <div className="space-y-1.5 pt-1 max-h-28 overflow-y-auto">
                {orderItems.slice(1).map((extra, i) => (
                  <div
                    key={`${extra.id}_${i}`}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                  >
                    <span className="font-bold text-slate-700 truncate">{extra.nameAr}</span>
                    <span className="text-slate-400 shrink-0">{extra.brand}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 2: Tracking Number */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 text-center space-y-1.5">
            <div className="text-xs font-bold text-slate-500">رقم التتبع</div>
            <div className="text-lg font-mono-nums font-black text-slate-900 tracking-wider" dir="ltr">
              {trackingCode}
            </div>
          </div>
        </div>

        {/* Left Column in RTL (Second child): 3-Step Visual Stepper + Expected Delivery Box */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 flex flex-col justify-between gap-6">
          {/* 3-Step Visual Progress Bar with Moving Truck */}
          <div className="pt-8 pb-4 px-2 sm:px-6">
            <div className="relative">
              {/* Background Rail */}
              <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-[#3b82f6] to-[#60a5fa] transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* Moving Blue Truck SVG */}
              <div
                className="absolute -top-12 transition-all duration-700 ease-out pointer-events-none"
                style={{
                  right: `calc(${Math.min(82, Math.max(8, progressPct))}% - 52px)`,
                }}
              >
                <BlueDeliveryTruckSvg />
              </div>

              {/* 3 Step Nodes */}
              <div className="relative -mt-3 flex items-start justify-between">
                {[
                  { label: 'تم الطلب', reached: stepIndex >= 0 },
                  { label: 'في الطريق', reached: stepIndex >= 1 },
                  { label: 'تم التوصيل', reached: stepIndex >= 2 },
                ].map((step) => (
                  <div key={step.label} className="flex flex-col items-center gap-2.5">
                    <span
                      className={`w-5 h-5 rounded-full border-2 transition-all ${
                        step.reached
                          ? 'bg-[#3b82f6] border-white shadow-[0_0_16px_rgba(59,130,246,0.7)]'
                          : 'bg-blue-100 border-white shadow-[0_0_10px_rgba(148,163,184,0.35)]'
                      }`}
                    />
                    <span
                      className={`text-xs sm:text-sm font-extrabold ${
                        step.reached ? 'text-slate-900' : 'text-slate-400'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Expected Delivery Box */}
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 text-right">
              <div className="text-xs font-bold text-slate-500">التوصيل المتوقع</div>
              <div className="text-lg sm:text-xl font-black text-slate-900">
                {activeOrder.status === 'delivered' || activeOrder.status === 'unboxed'
                  ? 'وصل الطرد عند باب الاستوديو!'
                  : activeOrder.shippingMethod === 'express'
                    ? 'توصيل فوري خلال ثوانٍ'
                    : 'توصيل قياسي لباب الاستوديو'}
              </div>
            </div>

            {activeOrder.status === 'delivered' ? (
              <button
                type="button"
                onClick={onReturnToStudio}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-b from-[#f6a64c] to-[#e78b2d] hover:brightness-105 text-white font-extrabold text-xs sm:text-sm shadow-sm cursor-pointer"
              >
                <PackageCheck className="w-4 h-4" />
                <span>استلام الطرد عند الباب</span>
              </button>
            ) : activeOrder.status === 'unboxed' ? (
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold">
                <CheckCircle2 className="w-4 h-4" />
                <span>تم استلام وفتح الطرد</span>
              </span>
            ) : (
              <div className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-700 font-mono-nums">
                <Clock className="w-4 h-4 text-[#1e4b94]" />
                <span>يتبقى: {remainingSec} ثانية</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
