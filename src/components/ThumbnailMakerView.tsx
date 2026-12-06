import { useMemo, useState } from 'react';
import { Save, Sparkles } from 'lucide-react';
import type { VideoTopic } from '../types/game';

export type ThumbnailTemplateId = 'shock' | 'versus' | 'build' | 'alert' | 'record' | 'live';
export type ThumbnailFontId = 'bold' | 'italic' | 'tech';

export interface ThumbnailConfig {
  templateId: ThumbnailTemplateId;
  accentColor: string;
  headline: string;
  subHeadline: string;
  badgeText: string;
  sticker: string;
  fontId: ThumbnailFontId;
  ctrPercent: number;
}

interface ThumbnailMakerViewProps {
  topic: VideoTopic;
  onSave: (ctrBoostMultiplier: number, config: ThumbnailConfig) => void;
}

const TEMPLATES: Array<{
  id: ThumbnailTemplateId;
  labelAr: string;
  defaultHeadline: string;
  defaultSub: string;
  defaultBadge: string;
  bgClass: string;
  expression: 'shock' | 'hype' | 'alert';
  ctrBonus: number;
}> = [
  {
    id: 'shock',
    labelAr: 'صدمة!',
    defaultHeadline: 'صدمة!',
    defaultSub: 'لا يصدق!',
    defaultBadge: 'أسرار الأداء!',
    bgClass: 'from-[#1e1b4b] via-[#311c5e] to-[#0f172a]',
    expression: 'shock',
    ctrBonus: 2.2,
  },
  {
    id: 'versus',
    labelAr: 'مقارنة نار',
    defaultHeadline: 'الأقوى؟',
    defaultSub: 'مواجهة نارية!',
    defaultBadge: 'نتيجة مفاجئة!',
    bgClass: 'from-[#3b0764] via-[#1e1b4b] to-[#0c4a6e]',
    expression: 'hype',
    ctrBonus: 1.9,
  },
  {
    id: 'build',
    labelAr: 'تجميعة',
    defaultHeadline: 'تجميعة',
    defaultSub: 'الأحلام!',
    defaultBadge: 'أقوى قطع PC!',
    bgClass: 'from-[#0f172a] via-[#164e63] to-[#1e1b4b]',
    expression: 'hype',
    ctrBonus: 1.8,
  },
  {
    id: 'alert',
    labelAr: 'تحذير!',
    defaultHeadline: 'انتبه!',
    defaultSub: 'خطأ قاتل!',
    defaultBadge: 'لا تشتري قبل المشاهدة',
    bgClass: 'from-[#450a0a] via-[#7f1d1d] to-[#1e1b4b]',
    expression: 'alert',
    ctrBonus: 2.1,
  },
  {
    id: 'record',
    labelAr: 'رقم قياسي',
    defaultHeadline: 'مستحيل!',
    defaultSub: 'كسرنا الرقم!',
    defaultBadge: 'تحدي الأبطال!',
    bgClass: 'from-[#422006] via-[#713f12] to-[#1e1b4b]',
    expression: 'hype',
    ctrBonus: 2.0,
  },
  {
    id: 'live',
    labelAr: 'بث مباشر',
    defaultHeadline: 'مباشر!',
    defaultSub: 'اللحظة الحاسمة',
    defaultBadge: 'تجربة حقيقية!',
    bgClass: 'from-[#0f172a] via-[#3b0764] to-[#020617]',
    expression: 'shock',
    ctrBonus: 1.6,
  },
];

const PALETTE_SWATCHES: string[] = [
  '#ffffff',
  '#facc15',
  '#fb923c',
  '#ef4444',
  '#ec4899',
  '#a855f7',
  '#38bdf8',
  '#22d3ee',
  '#34d399',
  '#84cc16',
  '#f43f5e',
  '#6366f1',
  '#f59e0b',
  '#14b8a6',
];

const EMOJI_STICKERS = ['😱', '🤯', '🔥', '⚡', '💎', '🚀', '🤩', '😂', '👀', '💯', '🎮', '👑'];

const FONT_OPTIONS: Array<{
  id: ThumbnailFontId;
  labelAr: string;
  previewName: string;
  className: string;
}> = [
  { id: 'bold', labelAr: 'الخط العريض الحماسي', previewName: 'Bold Impact', className: 'font-black' },
  {
    id: 'italic',
    labelAr: 'الخط السريع المائل',
    previewName: 'Dynamic Italic',
    className: 'font-black italic',
  },
  {
    id: 'tech',
    labelAr: 'الخط التقني الحديث',
    previewName: 'Modern Tech',
    className: 'font-extrabold tracking-wide',
  },
];

function getDefaultBadgeForTopic(topic: VideoTopic): string {
  if (topic.id.includes('gaming')) return 'جيم بلاي أسطوري!';
  if (topic.id === 'tech_review') return 'أسرار GPUs!';
  if (topic.id === 'pc_build') return 'تجميعة خارقة!';
  if (topic.id === 'podcast_collab') return 'تصريحات خطيرة!';
  if (topic.id === 'cinematic_doc') return 'بدقة 4K سينمائية!';
  if (topic.id === 'world_record') return 'رقم قياسي عالمي!';
  if (topic.id === 'challenge_24h') return '24 ساعة متواصلة!';
  return 'جولة الاستوديو!';
}

export function ThumbnailArtCanvas({
  config,
  compact = false,
}: {
  config: ThumbnailConfig;
  compact?: boolean;
}) {
  const tmpl = TEMPLATES.find((t) => t.id === config.templateId) ?? TEMPLATES[0];
  const fontOpt = FONT_OPTIONS.find((f) => f.id === config.fontId) ?? FONT_OPTIONS[0];

  return (
    <div
      dir="rtl"
      className={`relative w-full h-full overflow-hidden bg-gradient-to-br ${tmpl.bgClass} select-none`}
    >
      {/* Atmospheric Radial Glows */}
      <div
        className="absolute -top-10 -left-10 w-44 h-44 rounded-full blur-2xl opacity-45"
        style={{ backgroundColor: config.accentColor }}
      />
      <div className="absolute -bottom-12 right-12 w-48 h-48 rounded-full bg-cyan-400/25 blur-2xl" />

      {/* Hardware Box & Floating GPU Prop on Right/Center */}
      <svg
        viewBox="0 0 220 150"
        className="absolute bottom-0 right-1/4 w-[52%] h-[78%] opacity-90 pointer-events-none"
      >
        {/* Box 1 */}
        <rect x="44" y="64" width="66" height="78" rx="6" fill="#1e293b" stroke="#475569" strokeWidth="2" />
        <rect x="52" y="74" width="50" height="22" rx="4" fill={config.accentColor} opacity="0.85" />
        {/* Box 2 */}
        <rect x="102" y="82" width="56" height="60" rx="6" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
        {/* Floating Triple-Fan GPU */}
        <g transform="translate(60, 26) rotate(-14)">
          <rect x="0" y="0" width="96" height="40" rx="7" fill="#09090b" stroke="#94a3b8" strokeWidth="2" />
          <circle cx="22" cy="20" r="11" fill="#1e293b" stroke={config.accentColor} strokeWidth="2" />
          <circle cx="48" cy="20" r="11" fill="#1e293b" stroke="#22d3ee" strokeWidth="2" />
          <circle cx="74" cy="20" r="11" fill="#1e293b" stroke={config.accentColor} strokeWidth="2" />
        </g>
      </svg>

      {/* Expressive 3D-Style YouTuber Character on Left Side (visual right/left balanced) */}
      <svg
        viewBox="0 0 180 190"
        className="absolute bottom-0 right-0 w-[44%] h-[92%] pointer-events-none drop-shadow-[0_8px_16px_rgba(0,0,0,0.6)]"
      >
        {/* Purple Hoodie */}
        <path d="M22 190 C28 134 52 120 90 120 C128 120 152 134 158 190 Z" fill="#6d28d9" />
        <path d="M62 122 L90 146 L118 122" fill="#8b5cf6" />
        {/* Neck */}
        <rect x="78" y="102" width="24" height="22" rx="8" fill="#f1c09d" />
        {/* Head */}
        <rect x="52" y="34" width="76" height="76" rx="30" fill="#f7cfb2" />
        {/* Hair */}
        <path
          d="M48 62 C48 24 72 14 96 16 C122 18 134 36 130 62 C118 46 102 42 86 44 C70 46 58 52 48 62 Z"
          fill="#5c3a24"
        />
        {/* Eyebrows */}
        <path d="M64 56 Q72 50 80 55" stroke="#3e2723" strokeWidth="4" strokeLinecap="round" fill="none" />
        <path d="M100 55 Q108 50 116 56" stroke="#3e2723" strokeWidth="4" strokeLinecap="round" fill="none" />
        {/* Eyes */}
        {tmpl.expression === 'shock' ? (
          <>
            <circle cx="73" cy="70" r="8.5" fill="#ffffff" />
            <circle cx="107" cy="70" r="8.5" fill="#ffffff" />
            <circle cx="73" cy="70" r="3.5" fill="#0f172a" />
            <circle cx="107" cy="70" r="3.5" fill="#0f172a" />
            {/* Shocked Open Mouth */}
            <ellipse cx="90" cy="93" rx="11" ry="13" fill="#450a0a" stroke="#dc2626" strokeWidth="2.5" />
            <ellipse cx="90" cy="100" rx="6.5" ry="4.5" fill="#fb7185" />
          </>
        ) : tmpl.expression === 'alert' ? (
          <>
            <circle cx="73" cy="70" r="7" fill="#ffffff" />
            <circle cx="107" cy="70" r="7" fill="#ffffff" />
            <circle cx="73" cy="70" r="3.2" fill="#0f172a" />
            <circle cx="107" cy="70" r="3.2" fill="#0f172a" />
            <path d="M77 95 Q90 86 103 95" stroke="#7f1d1d" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            <circle cx="73" cy="70" r="7" fill="#ffffff" />
            <circle cx="107" cy="70" r="7" fill="#ffffff" />
            <circle cx="73" cy="70" r="3.2" fill="#0f172a" />
            <circle cx="107" cy="70" r="3.2" fill="#0f172a" />
            <path d="M75 88 Q90 104 105 88 Z" fill="#ffffff" stroke="#7c2d12" strokeWidth="2.5" />
          </>
        )}
      </svg>

      {/* Curved Red YouTube Arrow Pointing to Badge */}
      <svg
        viewBox="0 0 120 90"
        className={`absolute left-[18%] top-[34%] pointer-events-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)] ${
          compact ? 'w-14 h-10' : 'w-20 h-16 sm:w-24 sm:h-20'
        }`}
      >
        <path
          d="M95 10 Q48 22 30 62"
          fill="none"
          stroke="#ffffff"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M95 10 Q48 22 30 62"
          fill="none"
          stroke="#ef4444"
          strokeWidth="7.5"
          strokeLinecap="round"
        />
        <polygon points="14,54 44,68 24,78" fill="#ef4444" stroke="#ffffff" strokeWidth="2.5" />
      </svg>

      {/* Left-Side Text Stack (Headline + Subheadline + Glowing Tag Pill) */}
      <div
        className={`absolute left-3 sm:left-5 inset-y-3 w-[56%] flex flex-col justify-between items-end text-left pointer-events-none ${
          compact ? 'py-1' : 'py-2'
        }`}
      >
        <div className="space-y-0.5 text-left">
          <div
            className={`${fontOpt.className} ${
              compact ? 'text-base leading-tight' : 'text-2xl sm:text-4xl leading-none'
            } drop-shadow-[0_4px_0_rgba(15,23,42,0.95)]`}
            style={{ color: config.accentColor }}
          >
            {config.headline}
          </div>
          <div
            className={`${fontOpt.className} ${
              compact ? 'text-sm leading-tight' : 'text-xl sm:text-3xl leading-tight'
            } text-cyan-300 drop-shadow-[0_4px_0_rgba(15,23,42,0.95)]`}
          >
            {config.subHeadline}
          </div>
        </div>

        {/* Glowing Bottom Callout Pill */}
        <div
          className={`px-3 sm:px-4 py-1 sm:py-1.5 rounded-full bg-gradient-to-r from-cyan-100 via-white to-sky-100 border-2 border-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.85)] text-slate-900 ${
            fontOpt.className
          } ${compact ? 'text-[10px]' : 'text-xs sm:text-base'}`}
        >
          {config.badgeText}
        </div>
      </div>

      {/* Expressive Emoji Sticker */}
      {config.sticker && (
        <div
          className={`absolute top-2.5 right-2.5 drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)] ${
            compact ? 'text-xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          {config.sticker}
        </div>
      )}
    </div>
  );
}

export function ThumbnailMakerView({ topic, onSave }: ThumbnailMakerViewProps) {
  const [templateId, setTemplateId] = useState<ThumbnailTemplateId>('shock');
  const [accentColor, setAccentColor] = useState<string>('#facc15');
  const [headline, setHeadline] = useState<string>('صدمة!');
  const [subHeadline, setSubHeadline] = useState<string>('لا يصدق!');
  const [badgeText, setBadgeText] = useState<string>(() => getDefaultBadgeForTopic(topic));
  const [sticker, setSticker] = useState<string>('😱');
  const [fontId, setFontId] = useState<ThumbnailFontId>('bold');

  const ctrPercent = useMemo(() => {
    const tmpl = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0];
    let score = 4.6 + tmpl.ctrBonus;
    if (accentColor !== '#ffffff') score += 0.9;
    if (sticker) score += 0.8;
    if (headline.trim().length >= 3) score += 0.5;
    if (badgeText.trim().length >= 4) score += 0.4;
    if (fontId === 'bold' || fontId === 'italic') score += 0.3;
    return Number(Math.min(11.9, Math.max(4.2, score)).toFixed(1));
  }, [templateId, accentColor, sticker, headline, badgeText, fontId]);

  const ctrQuality =
    ctrPercent >= 8.2
      ? { label: 'مرتفعة', colorClass: 'text-emerald-400', needleDeg: 58 }
      : ctrPercent >= 6.4
        ? { label: 'متوسطة', colorClass: 'text-amber-300', needleDeg: 5 }
        : { label: 'منخفضة', colorClass: 'text-rose-400', needleDeg: -50 };

  const currentConfig: ThumbnailConfig = {
    templateId,
    accentColor,
    headline: headline || 'صدمة!',
    subHeadline: subHeadline || 'لا يصدق!',
    badgeText: badgeText || getDefaultBadgeForTopic(topic),
    sticker,
    fontId,
    ctrPercent,
  };

  const handleSelectTemplate = (tmpl: (typeof TEMPLATES)[number]) => {
    setTemplateId(tmpl.id);
    setHeadline(tmpl.defaultHeadline);
    setSubHeadline(tmpl.defaultSub);
  };

  const handleSave = () => {
    // Converts 4.2%..11.9% CTR into a meaningful 0.96x..1.34x view boost
    const ctrBoost = Number((0.88 + ctrPercent * 0.038).toFixed(2));
    onSave(ctrBoost, currentConfig);
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="صانع الصورة المصغرة"
      className="fixed inset-0 z-30 flex items-center justify-center pt-20 pb-4 px-3 md:px-6 pointer-events-auto bg-slate-950/55 overflow-y-auto"
    >
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-[275px_minmax(0,1fr)] gap-4 items-center my-auto">
        {/* Right Column (Col 1 in RTL): Thumbnail Tools Sidebar */}
        <div className="order-2 lg:order-1 rounded-3xl bg-slate-900/80 border border-white/25 shadow-2xl p-3.5 space-y-3 text-white max-h-[76vh] overflow-y-auto">
          <div className="text-sm font-black text-center text-white border-b border-white/15 pb-2">
            أدوات الصورة المصغرة
          </div>

          {/* 1. Templates Grid (قوالب) */}
          <div className="space-y-1.5">
            <div className="text-xs font-black text-slate-200">قوالب</div>
            <div className="grid grid-cols-3 gap-1.5">
              {TEMPLATES.map((t) => {
                const active = templateId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTemplate(t)}
                    className={`rounded-xl overflow-hidden border-2 transition-all cursor-pointer text-center ${
                      active
                        ? 'border-white shadow-[0_0_12px_rgba(255,255,255,0.45)] scale-[1.02]'
                        : 'border-white/20 opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div className={`h-10 bg-gradient-to-br ${t.bgClass} flex items-center justify-center`}>
                      <span className="text-[10px] font-black text-amber-200 drop-shadow">
                        {t.labelAr}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Color Palettes (لوحات الألوان) */}
          <div className="space-y-1.5">
            <div className="text-xs font-black text-slate-200">لوحات الألوان</div>
            <div className="grid grid-cols-7 gap-1.5">
              {PALETTE_SWATCHES.map((hex) => {
                const active = accentColor === hex;
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`لون ${hex}`}
                    onClick={() => setAccentColor(hex)}
                    className={`w-full aspect-square rounded-md border transition-transform cursor-pointer ${
                      active
                        ? 'border-white scale-110 ring-2 ring-cyan-300'
                        : 'border-white/25 hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
          </div>

          {/* 3. Emoji Stickers (ملصقات إيموجي) */}
          <div className="space-y-1.5">
            <div className="text-xs font-black text-slate-200">ملصقات إيموجي</div>
            <div className="grid grid-cols-6 gap-1">
              {EMOJI_STICKERS.map((em) => {
                const active = sticker === em;
                return (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setSticker(active ? '' : em)}
                    className={`h-8 rounded-lg text-lg flex items-center justify-center transition-all cursor-pointer ${
                      active
                        ? 'bg-white/25 border border-amber-300 scale-105'
                        : 'bg-slate-800/70 hover:bg-slate-700/80 border border-transparent'
                    }`}
                  >
                    {em}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Font Styles (الخطوط) */}
          <div className="space-y-1.5">
            <div className="text-xs font-black text-slate-200">الخطوط</div>
            <div className="space-y-1.5">
              {FONT_OPTIONS.map((f) => {
                const active = fontId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFontId(f.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-xs transition-all cursor-pointer border-b-2 ${
                      active
                        ? 'bg-amber-300 border-amber-600 text-slate-950 font-black'
                        : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100 font-bold'
                    }`}
                  >
                    <span className="truncate">{f.labelAr}</span>
                    <span dir="ltr" className={`text-[10px] opacity-70 ${f.className}`}>
                      {f.previewName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. Custom Hook Text Inputs */}
          <div className="space-y-1.5 pt-1 border-t border-white/15">
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                maxLength={14}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="العنوان الأول"
                className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950/80 border border-white/20 text-xs font-bold text-white focus:outline-none focus:border-cyan-300"
              />
              <input
                type="text"
                maxLength={16}
                value={subHeadline}
                onChange={(e) => setSubHeadline(e.target.value)}
                placeholder="التكملة"
                className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950/80 border border-white/20 text-xs font-bold text-white focus:outline-none focus:border-cyan-300"
              />
            </div>
            <input
              type="text"
              maxLength={24}
              value={badgeText}
              onChange={(e) => setBadgeText(e.target.value)}
              placeholder="الشارة الجذابة"
              className="w-full px-2.5 py-1.5 rounded-xl bg-slate-950/80 border border-white/20 text-xs font-bold text-cyan-200 focus:outline-none focus:border-cyan-300"
            />
          </div>
        </div>

        {/* Left Column (Col 2 in RTL): CTR Gauge + Live 16:9 Canvas + Purple Save Button */}
        <div className="order-1 lg:order-2 flex flex-col items-center gap-3.5">
          {/* Top Bar: Predicted CTR Speedometer + Video Title */}
          <div className="w-full max-w-2xl flex flex-wrap items-center justify-between gap-3 px-2">
            {/* Semicircular CTR Speedometer */}
            <div className="inline-flex items-center gap-3 px-4 py-2 rounded-2xl bg-slate-900/75 border border-white/20 shadow-xl">
              <svg viewBox="0 0 90 54" className="w-16 h-10 shrink-0 overflow-visible">
                <defs>
                  <linearGradient id="ctrArcGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#ef4444" />
                    <stop offset="50%" stopColor="#facc15" />
                    <stop offset="100%" stopColor="#22c55e" />
                  </linearGradient>
                </defs>
                <path
                  d="M10 46 A 35 35 0 0 1 80 46"
                  fill="none"
                  stroke="rgba(148,163,184,0.25)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <path
                  d="M10 46 A 35 35 0 0 1 80 46"
                  fill="none"
                  stroke="url(#ctrArcGrad)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <g transform={`translate(45, 46) rotate(${ctrQuality.needleDeg})`}>
                  <line x1="0" y1="0" x2="0" y2="-28" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
                  <circle cx="0" cy="0" r="4" fill="#ffffff" />
                </g>
              </svg>

              <div className="text-right">
                <div className="text-[11px] font-bold text-slate-300">نسبة النقر المتوقعة</div>
                <div className="flex items-center gap-2">
                  <span dir="ltr" className="text-base font-mono-nums font-black text-white">
                    {ctrPercent}%
                  </span>
                  <span className={`text-xs font-black ${ctrQuality.colorClass}`}>
                    {ctrQuality.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Topic Hint Pill */}
            <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-slate-900/75 border border-white/20 text-xs font-bold text-amber-200 shadow-lg">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate max-w-[240px]">{topic.titleAr}</span>
            </div>
          </div>

          {/* Main 16:9 Interactive Thumbnail Canvas */}
          <div className="w-full max-w-2xl aspect-video rounded-2xl border-[3px] border-white shadow-[0_18px_42px_rgba(0,0,0,0.6)] overflow-hidden">
            <ThumbnailArtCanvas config={currentConfig} />
          </div>

          {/* Primary Purple 3D Beveled Save Button */}
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center justify-center gap-3 px-14 py-3 rounded-2xl bg-gradient-to-b from-fuchsia-400 via-purple-500 to-violet-600 hover:brightness-105 border-b-[5px] border-purple-900 shadow-[0_12px_28px_rgba(147,51,234,0.5)] text-white text-lg font-black cursor-pointer transition-transform active:translate-y-0.5"
          >
            <Save className="w-5 h-5" />
            <span>حفظ</span>
          </button>
        </div>
      </div>
    </div>
  );
}
