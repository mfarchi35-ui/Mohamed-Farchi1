import { useMemo, useState } from 'react';
import {
  Award,
  BarChart2,
  Building2,
  Check,
  Crown,
  DollarSign,
  Eye,
  Film,
  Filter,
  HardDrive,
  Heart,
  Play,
  Search,
  Sparkles,
  Star,
  ThumbsUp,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { getCatalogItem, MILESTONES, STUDIO_LEVELS } from '../data/catalog';
import { computeSetupMetrics, formatCompactArabicNumber } from '../game/economy';
import type { GameState, PublishedVideo } from '../types/game';

interface ChannelModalProps {
  state: GameState;
  onUpgradeStudio: () => { ok: true } | { ok: false; errorAr: string };
  onClose: () => void;
}

type ChannelTab = 'overview' | 'library' | 'milestones' | 'studio';
type LibrarySort = 'newest' | 'views' | 'rating';

function LibraryThumbArt({ video }: { video: PublishedVideo }) {
  const cat = video.categoryAr;
  const isAudio = cat.includes('بودكاست');
  const isGaming = cat.includes('ألعاب') || cat.includes('تحديات');
  const isTech = cat.includes('تقنية') || cat.includes('تجميعات');

  return (
    <svg viewBox="0 0 240 135" className="w-full h-full object-cover" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`libBg_${video.id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={isAudio ? '#1e293b' : isGaming ? '#1e1b4b' : '#0f172a'} />
          <stop offset="100%" stopColor={isAudio ? '#334155' : isGaming ? '#312e81' : '#1e293b'} />
        </linearGradient>
      </defs>
      <rect width="240" height="135" fill={`url(#libBg_${video.id})`} />
      {isAudio ? (
        <>
          <rect x="64" y="34" width="26" height="44" rx="13" fill="#94a3b8" stroke="#cbd5e1" strokeWidth="2" />
          <rect x="148" y="34" width="26" height="44" rx="13" fill="#94a3b8" stroke="#cbd5e1" strokeWidth="2" />
          <rect x="108" y="24" width="24" height="48" rx="12" fill="#cbd5e1" />
          <rect x="40" y="96" width="160" height="39" fill="#0f172a" />
        </>
      ) : (
        <>
          <rect x="150" y="22" width="70" height="44" rx="6" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
          <rect x="156" y="28" width="58" height="32" rx="3" fill={isGaming ? '#4c1d95' : '#164e63'} />
          <rect x="14" y="26" width="56" height="36" rx="6" fill="#09090b" stroke={isTech ? '#22d3ee' : '#a855f7'} strokeWidth="2" />
          <circle cx="30" cy="44" r="8" fill="#1e293b" stroke="#22d3ee" strokeWidth="2" />
          <circle cx="54" cy="44" r="8" fill="#1e293b" stroke="#ec4899" strokeWidth="2" />
          {/* Creator */}
          <path d="M84 135 C88 94 102 84 120 84 C138 84 152 94 156 135 Z" fill="#7c3aed" />
          <rect x="102" y="36" width="36" height="38" rx="15" fill="#f7cfb2" />
          <path d="M99 52 C99 28 114 22 126 23 C138 24 142 36 140 50 C134 39 124 37 114 38 C108 39 103 44 99 52 Z" fill="#5c3a24" />
          <circle cx="114" cy="54" r="2.4" fill="#0f172a" />
          <circle cx="127" cy="54" r="2.4" fill="#0f172a" />
          <path d="M114 63 Q120 68 127 63" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </>
      )}
    </svg>
  );
}

export function ChannelModal({ state, onUpgradeStudio, onClose }: ChannelModalProps) {
  const [tab, setTab] = useState<ChannelTab>('overview');
  const [libSearch, setLibSearch] = useState('');
  const [libCategory, setLibCategory] = useState<string>('all');
  const [libSort, setLibSort] = useState<LibrarySort>('newest');
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const totalLikes = useMemo(
    () => state.videos.reduce((sum, v) => sum + v.likes, 0),
    [state.videos],
  );
  const totalRevenue = useMemo(
    () => state.videos.reduce((sum, v) => sum + v.revenue, 0),
    [state.videos],
  );

  const nextMilestone = useMemo(
    () => MILESTONES.find((m) => state.subscribers < m.subs) ?? MILESTONES[MILESTONES.length - 1],
    [state.subscribers],
  );
  const goalPct = useMemo(() => {
    if (!nextMilestone) return 100;
    return Math.min(100, Math.max(4, Math.round((state.subscribers / nextMilestone.subs) * 100)));
  }, [state.subscribers, nextMilestone]);

  const gpuItem = getCatalogItem(state.equipped.gpu);
  const storageItem = getCatalogItem(state.equipped.storage);
  const metrics = useMemo(
    () => computeSetupMetrics(state.equipped, state.brokenSlots, state.studioLevel),
    [state.equipped, state.brokenSlots, state.studioLevel],
  );
  const topVideo = useMemo(() => {
    if (state.videos.length === 0) return null;
    return [...state.videos].sort((a, b) => b.views - a.views)[0];
  }, [state.videos]);

  const libraryCategories = useMemo(() => {
    const set = new Set<string>();
    for (const v of state.videos) set.add(v.categoryAr);
    return ['all', ...Array.from(set)];
  }, [state.videos]);

  const filteredLibraryVideos = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    const list = state.videos.filter((v) => {
      if (libCategory !== 'all' && v.categoryAr !== libCategory) return false;
      if (q && !v.titleAr.toLowerCase().includes(q) && !v.categoryAr.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    if (libSort === 'views') {
      return [...list].sort((a, b) => b.views - a.views);
    }
    if (libSort === 'rating') {
      return [...list].sort((a, b) => b.qualityScore - a.qualityScore || b.views - a.views);
    }
    return [...list].reverse();
  }, [state.videos, libSearch, libCategory, libSort]);

  const selectedLibraryVideo = useMemo(
    () => filteredLibraryVideos.find((v) => v.id === selectedVideoId) ?? null,
    [filteredLibraryVideos, selectedVideoId],
  );

  // Build chart points from up to last 7 videos (or gentle baseline)
  const chartData = useMemo(() => {
    const recent = state.videos.slice(-7);
    if (recent.length === 0) {
      return [
        { label: `يوم ${Math.max(1, state.day)}`, views: 0, isPeak: false },
      ];
    }
    const maxV = Math.max(...recent.map((v) => v.views), 1);
    return recent.map((v) => ({
      label: `يوم ${v.day}`,
      views: v.views,
      isPeak: v.views === maxV && v.views > 0,
    }));
  }, [state.videos, state.day]);

  const chartSvg = useMemo(() => {
    const w = 440;
    const h = 115;
    const padX = 16;
    const padY = 18;
    const maxV = Math.max(...chartData.map((d) => d.views), 100);
    const stepX = chartData.length > 1 ? (w - padX * 2) / (chartData.length - 1) : 0;

    const pts = chartData.map((d, i) => {
      const x = chartData.length === 1 ? w / 2 : padX + i * stepX;
      const ratio = d.views / maxV;
      const y = h - padY - ratio * (h - padY * 2);
      return { x, y, ...d };
    });

    const linePath =
      pts.length === 1
        ? `M ${padX} ${pts[0].y} L ${w - padX} ${pts[0].y}`
        : pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

    const areaPath =
      pts.length === 1
        ? `M ${padX} ${pts[0].y} L ${w - padX} ${pts[0].y} L ${w - padX} ${h - 6} L ${padX} ${h - 6} Z`
        : `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${h - 6} L ${pts[0].x.toFixed(1)} ${h - 6} Z`;

    const peakPoint = pts.find((p) => p.isPeak) ?? null;
    return { w, h, maxV, pts, linePath, areaPath, peakPoint };
  }, [chartData]);

  const handleUpgrade = () => {
    const res = onUpgradeStudio();
    if (!res.ok) {
      setMsg(res.errorAr);
    } else {
      setMsg('مبارك! تم الانتقال إلى الاستوديو الأكبر وتجهيزه!');
    }
  };

  const ringRadius = 46;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - goalPct / 100);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-30 flex items-center justify-center pt-20 pb-5 px-3 md:px-6 bg-slate-950/50 pointer-events-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="لوحة تحكم القناة"
        className="w-full max-w-5xl max-h-full flex flex-col rounded-3xl bg-slate-800/80 border border-white/30 text-white shadow-[0_24px_60px_rgba(15,23,42,0.6)] overflow-hidden p-4 sm:p-5 gap-3.5"
      >
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-black text-amber-200">
              {state.channelName}
            </span>
          </div>

          <h2 className="text-lg sm:text-xl font-black text-white drop-shadow">
            {tab === 'library'
              ? 'مكتبة الفيديوهات'
              : tab === 'milestones'
                ? 'الدروع والإنجازات'
                : tab === 'studio'
                  ? 'ترقية الاستوديو'
                  : 'لوحة تحكم القناة'}
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                tab === 'overview'
                  ? 'bg-white text-slate-900 shadow'
                  : 'bg-slate-900/60 text-slate-200 border border-white/20 hover:bg-slate-900/80'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>الإحصائيات</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('library')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                tab === 'library'
                  ? 'bg-white text-slate-900 shadow'
                  : 'bg-slate-900/60 text-slate-200 border border-white/20 hover:bg-slate-900/80'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>المكتبة ({state.videos.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('milestones')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                tab === 'milestones'
                  ? 'bg-white text-slate-900 shadow'
                  : 'bg-slate-900/60 text-slate-200 border border-white/20 hover:bg-slate-900/80'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>الدروع</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('studio')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                tab === 'studio'
                  ? 'bg-white text-slate-900 shadow'
                  : 'bg-slate-900/60 text-slate-200 border border-white/20 hover:bg-slate-900/80'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>الاستوديو</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق لوحة تحكم القناة"
              className="w-9 h-9 rounded-xl bg-gradient-to-b from-white to-slate-100 hover:from-red-50 hover:to-red-100 border-b-4 border-slate-300 text-slate-700 hover:text-red-600 flex items-center justify-center shadow cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3.5 pr-0.5">
          {tab === 'overview' && (
            <>
              {/* 4 Top White Pillowy KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {/* 1. Revenue */}
                <div className="rounded-2xl bg-gradient-to-b from-white to-slate-100 border-b-4 border-slate-300 shadow-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-slate-900">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                    <DollarSign className="w-5 h-5" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-[11px] font-bold text-slate-500">الأرباح</div>
                    <div dir="ltr" className="text-base sm:text-lg font-mono-nums font-black text-slate-900 truncate">
                      ${totalRevenue.toLocaleString('en-US')}
                    </div>
                  </div>
                </div>

                {/* 2. Subscribers */}
                <div className="rounded-2xl bg-gradient-to-b from-white to-slate-100 border-b-4 border-slate-300 shadow-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-slate-900">
                  <div className="w-10 h-10 rounded-xl bg-rose-100 border border-rose-200 text-rose-500 flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-[11px] font-bold text-slate-500">المشتركين</div>
                    <div dir="ltr" className="text-base sm:text-lg font-mono-nums font-black text-slate-900 truncate">
                      {state.subscribers.toLocaleString('en-US')}
                    </div>
                  </div>
                </div>

                {/* 3. Likes */}
                <div className="rounded-2xl bg-gradient-to-b from-white to-slate-100 border-b-4 border-slate-300 shadow-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-slate-900">
                  <div className="w-10 h-10 rounded-xl bg-sky-100 border border-sky-200 text-sky-600 flex items-center justify-center shrink-0">
                    <ThumbsUp className="w-5 h-5" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-[11px] font-bold text-slate-500">الإعجابات</div>
                    <div dir="ltr" className="text-base sm:text-lg font-mono-nums font-black text-slate-900 truncate">
                      {formatCompactArabicNumber(totalLikes)}
                    </div>
                  </div>
                </div>

                {/* 4. Views */}
                <div className="rounded-2xl bg-gradient-to-b from-white to-slate-100 border-b-4 border-slate-300 shadow-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-slate-900">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
                    <Eye className="w-5 h-5" />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-[11px] font-bold text-slate-500">المشاهدات</div>
                    <div dir="ltr" className="text-base sm:text-lg font-mono-nums font-black text-slate-900 truncate">
                      {formatCompactArabicNumber(state.totalViews)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Middle Row: Next Goal Ring (Right in RTL) + Views Over Time Chart (Left in RTL) */}
              <div className="grid grid-cols-1 lg:grid-cols-[235px_minmax(0,1fr)] gap-3.5">
                {/* Right Card: Next Goal Circular Progress */}
                <div className="rounded-2xl bg-slate-900/60 border border-white/20 p-4 flex flex-col items-center justify-center gap-2 text-center">
                  <div className="text-xs font-black text-slate-100">
                    {state.subscribers >= nextMilestone.subs
                      ? 'تم تحقيق جميع الأهداف!'
                      : `الهدف القادم: ${formatCompactArabicNumber(nextMilestone.subs)} مشترك`}
                  </div>

                  <div className="relative w-28 h-28 flex items-center justify-center">
                    <svg viewBox="0 0 116 116" className="w-full h-full -rotate-90">
                      <defs>
                        <linearGradient id="goalRingGrad" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#67e8f9" />
                          <stop offset="100%" stopColor="#22d3ee" />
                        </linearGradient>
                      </defs>
                      <circle
                        cx="58"
                        cy="58"
                        r={ringRadius}
                        fill="rgba(15,23,42,0.45)"
                        stroke="rgba(148,163,184,0.22)"
                        strokeWidth="8"
                      />
                      <circle
                        cx="58"
                        cy="58"
                        r={ringRadius}
                        fill="none"
                        stroke="url(#goalRingGrad)"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={ringCirc}
                        strokeDashoffset={ringOffset}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span dir="ltr" className="text-base font-mono-nums font-black text-white">
                        {formatCompactArabicNumber(state.subscribers)}
                      </span>
                      <span dir="ltr" className="text-[11px] font-mono-nums font-bold text-slate-300">
                        / {formatCompactArabicNumber(nextMilestone.subs)}
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] font-bold text-cyan-200 truncate max-w-full">
                    {nextMilestone.titleAr}
                  </div>
                </div>

                {/* Left Card: Views Over Time Line Chart */}
                <div className="rounded-2xl bg-slate-900/60 border border-white/20 p-4 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-white">المشاهدات بمرور الوقت</span>
                    {topVideo && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">
                        <Star className="w-3.5 h-3.5 fill-amber-300" />
                        <span>أعلى فيديو: {formatCompactArabicNumber(topVideo.views)}</span>
                      </span>
                    )}
                  </div>

                  <div className="w-full" dir="ltr">
                    <svg viewBox={`0 0 ${chartSvg.w} ${chartSvg.h}`} className="w-full h-32 overflow-visible">
                      <defs>
                        <linearGradient id="viewsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.38" />
                          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>

                      {/* Horizontal Grid Lines */}
                      {[0.25, 0.5, 0.75].map((t) => {
                        const y = chartSvg.h - 14 - t * (chartSvg.h - 32);
                        return (
                          <line
                            key={t}
                            x1="12"
                            y1={y}
                            x2={chartSvg.w - 12}
                            y2={y}
                            stroke="rgba(255,255,255,0.1)"
                            strokeDasharray="3 3"
                          />
                        );
                      })}

                      <path d={chartSvg.areaPath} fill="url(#viewsAreaGrad)" />
                      <path
                        d={chartSvg.linePath}
                        fill="none"
                        stroke="#67e8f9"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      {chartSvg.pts.map((p, idx) => (
                        <circle
                          key={idx}
                          cx={p.x}
                          cy={p.y}
                          r={p.isPeak ? 5 : 3}
                          fill={p.isPeak ? '#ffffff' : '#22d3ee'}
                          stroke={p.isPeak ? '#22d3ee' : 'none'}
                          strokeWidth="2.5"
                        />
                      ))}

                      {chartSvg.peakPoint && (
                        <g transform={`translate(${chartSvg.peakPoint.x}, ${chartSvg.peakPoint.y - 16})`}>
                          <polygon
                            points="0,-7 2,-2 7,-2 3,1 4.5,6 0,3 -4.5,6 -3,1 -7,-2 -2,-2"
                            fill="#facc15"
                          />
                        </g>
                      )}
                    </svg>

                    <div className="flex items-center justify-between px-2 text-[10px] font-bold text-slate-300">
                      {chartData.map((d, idx) => (
                        <span key={idx}>{d.label}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Row: Latest Videos List (Right in RTL) + Studio Highlight Banner (Left in RTL) */}
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px] gap-3.5 items-stretch">
                {/* Right Column: Latest Videos White Pill Cards */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-black text-white">
                      أحدث الفيديوهات ({state.videos.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('library')}
                      className="text-[11px] font-black text-cyan-300 hover:text-cyan-200 cursor-pointer"
                    >
                      عرض مكتبة الفيديوهات ←
                    </button>
                  </div>

                  {state.videos.length === 0 ? (
                    <div className="rounded-2xl bg-slate-900/60 border border-white/20 p-6 text-center text-xs font-bold text-slate-300">
                      لم تنشر أي فيديو بعد — اضغط على «صنع فيديو» من أسفل الشاشة لتبدأ!
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[190px] overflow-y-auto pr-0.5">
                      {[...state.videos].reverse().map((v) => (
                        <div
                          key={v.id}
                          className="rounded-2xl bg-gradient-to-b from-white to-slate-100 border-b-4 border-slate-300 px-3 py-2 flex items-center justify-between gap-2.5 text-slate-900 shadow"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-14 h-10 rounded-xl bg-gradient-to-br from-purple-700 via-indigo-800 to-slate-900 border border-slate-300 flex items-center justify-center shrink-0 relative overflow-hidden">
                              <span className="text-[10px] font-black text-amber-200">
                                {v.resolution || '720p'}
                              </span>
                              {v.wasViral && (
                                <Sparkles className="w-3 h-3 text-amber-300 absolute top-0.5 right-0.5" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="text-xs font-black text-slate-900 truncate">
                                {v.titleAr}
                              </div>
                              <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600 font-mono-nums mt-0.5">
                                <span className="inline-flex items-center gap-1">
                                  <Eye className="w-3 h-3 text-indigo-500" />
                                  {formatCompactArabicNumber(v.views)}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Heart className="w-3 h-3 text-rose-500" />
                                  {formatCompactArabicNumber(v.likes)}
                                </span>
                                <span className="text-emerald-600 font-black">+${v.revenue}</span>
                              </div>
                            </div>
                          </div>

                          <div className="w-8 h-8 rounded-xl bg-sky-100 border border-sky-200 text-sky-600 flex items-center justify-center shrink-0">
                            <BarChart2 className="w-4 h-4" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Left Column: Studio Showcase Banner */}
                <div className="rounded-2xl overflow-hidden border border-white/25 bg-gradient-to-br from-[#231942] via-[#1e1b4b] to-[#0f172a] relative min-h-[165px] p-4 flex flex-col justify-between shadow-xl">
                  <div className="flex items-center justify-between gap-2 relative z-10">
                    <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10px] font-black text-cyan-200">
                      المستوى {state.studioLevel}
                    </span>
                    {gpuItem && (
                      <span className="text-[10px] font-bold text-amber-200 truncate max-w-[140px]">
                        {gpuItem.nameAr}
                      </span>
                    )}
                  </div>

                  {/* Stylized Studio Creator & Hardware Showcase Art */}
                  <svg
                    viewBox="0 0 260 120"
                    className="w-full h-24 opacity-95 pointer-events-none"
                  >
                    <rect x="135" y="16" width="88" height="54" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
                    <rect x="143" y="24" width="72" height="38" rx="4" fill="#312e81" />
                    <circle cx="179" cy="43" r="13" fill="#a855f7" opacity="0.7" />
                    <rect x="18" y="24" width="66" height="44" rx="7" fill="#18181b" stroke="#22d3ee" strokeWidth="2" />
                    <circle cx="37" cy="46" r="10" fill="#1e293b" stroke="#22d3ee" strokeWidth="2" />
                    <circle cx="65" cy="46" r="10" fill="#1e293b" stroke="#ec4899" strokeWidth="2" />
                    {/* Creator Bust */}
                    <path d="M84 118 C88 84 104 76 122 76 C140 76 156 84 160 118 Z" fill="#7c3aed" />
                    <rect x="103" y="34" width="38" height="38" rx="16" fill="#f7cfb2" />
                    <path d="M100 48 C100 28 114 22 126 23 C138 24 144 33 142 46 C135 37 125 35 115 36 C108 37 104 41 100 48 Z" fill="#5c3a24" />
                    <circle cx="116" cy="51" r="2.6" fill="#0f172a" />
                    <circle cx="129" cy="51" r="2.6" fill="#0f172a" />
                    <path d="M116 60 Q122 66 129 60" stroke="#7c2d12" strokeWidth="2.4" strokeLinecap="round" fill="none" />
                  </svg>

                  <div className="flex items-center justify-between gap-2 relative z-10">
                    <span className="text-xs font-bold text-slate-200">ترقية مساحة الاستوديو</span>
                    <button
                      type="button"
                      onClick={() => setTab('studio')}
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-2 border-amber-700 text-slate-950 text-[11px] font-black cursor-pointer"
                    >
                      إدارة الاستوديو
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'library' && (() => {
            const totalGB = storageItem?.specs.storageGB ?? 250;
            const storagePct = Math.min(
              100,
              Math.round((state.videos.length / Math.max(1, metrics.maxVideosStored)) * 100),
            );
            const usedGB = Math.round((storagePct / 100) * totalGB);

            return (
              <div className="space-y-3.5">
                {/* Search, Filter & Sort White Pillowy Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  {/* Search Input Pill */}
                  <div className="flex-1 min-w-[190px] flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-b from-white to-slate-100 border-b-4 border-slate-300 text-slate-800 shadow">
                    <Search className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={libSearch}
                      onChange={(e) => setLibSearch(e.target.value)}
                      placeholder="ابحث في المكتبة..."
                      className="w-full bg-transparent text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>

                  {/* Category Filter Cycle Pill */}
                  <button
                    type="button"
                    onClick={() => {
                      const idx = libraryCategories.indexOf(libCategory);
                      const next = libraryCategories[(idx + 1) % libraryCategories.length] ?? 'all';
                      setLibCategory(next);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-gradient-to-b from-white to-slate-100 hover:brightness-95 border-b-4 border-slate-300 text-slate-800 text-xs font-black shadow cursor-pointer"
                  >
                    <Filter className="w-3.5 h-3.5 text-slate-600" />
                    <span>{libCategory === 'all' ? 'تصفية: الكل' : `تصفية: ${libCategory}`}</span>
                  </button>

                  {/* Sort White Pill Group */}
                  <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-gradient-to-b from-white to-slate-100 border-b-4 border-slate-300 shadow">
                    {(
                      [
                        { id: 'newest', label: 'الأحدث' },
                        { id: 'views', label: 'الأكثر مشاهدة' },
                        { id: 'rating', label: 'الأعلى تقييماً' },
                      ] as const
                    ).map((s) => {
                      const active = libSort === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setLibSort(s.id)}
                          className={`px-3 py-1 rounded-xl text-[11px] font-black transition-colors cursor-pointer ${
                            active
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Video Detail Strip (if user clicked a card) */}
                {selectedLibraryVideo && (
                  <div className="rounded-2xl bg-slate-900/75 border border-cyan-300/45 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-black text-amber-200">{selectedLibraryVideo.titleAr}</div>
                    <div className="flex flex-wrap items-center gap-3 font-bold text-slate-200 font-mono-nums">
                      <span>الدقة: {selectedLibraryVideo.resolution}</span>
                      <span>الجودة: {selectedLibraryVideo.qualityScore}/100</span>
                      <span>الإعجابات: {formatCompactArabicNumber(selectedLibraryVideo.likes)}</span>
                      <span>المشتركون: +{formatCompactArabicNumber(selectedLibraryVideo.subsGained)}</span>
                      <span className="text-emerald-300">الأرباح: +${selectedLibraryVideo.revenue}</span>
                    </div>
                  </div>
                )}

                {/* 4-Column Video Cards Grid */}
                {filteredLibraryVideos.length === 0 ? (
                  <div className="rounded-2xl bg-slate-900/60 border border-white/20 p-8 text-center text-xs font-bold text-slate-300">
                    {state.videos.length === 0
                      ? 'مكتبة الفيديوهات فارغة حالياً — صوّر أول فيديو لتظهر أعمالك هنا!'
                      : 'لا توجد فيديوهات مطابقة لبحثك في المكتبة.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                    {filteredLibraryVideos.map((v) => {
                      const isTop = topVideo?.id === v.id;
                      const starsCount = Math.max(1, Math.min(5, Math.round(v.qualityScore / 20)));
                      const daysAgo = Math.max(0, state.day - v.day);
                      const isSelected = selectedLibraryVideo?.id === v.id;

                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVideoId(isSelected ? null : v.id)}
                          className={`text-right rounded-2xl bg-gradient-to-b from-white to-slate-100 border-b-4 shadow-lg p-2 text-slate-900 relative flex flex-col gap-1.5 transition-transform hover:-translate-y-0.5 cursor-pointer ${
                            isSelected ? 'border-cyan-500 ring-2 ring-cyan-300' : 'border-slate-300'
                          }`}
                        >
                          {isTop && (
                            <span
                              title="الأكثر مشاهدة في القناة"
                              className="absolute -top-2.5 -right-1.5 z-20 w-7 h-7 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 border-2 border-white shadow-md flex items-center justify-center text-amber-950"
                            >
                              <Crown className="w-4 h-4 fill-amber-950" />
                            </span>
                          )}

                          {/* 16:9 Video Thumbnail */}
                          <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-slate-900">
                            <LibraryThumbArt video={v} />
                            <span className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-950/80 border border-white/30 text-white flex items-center justify-center">
                              <Play className="w-3 h-3 fill-white" />
                            </span>
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-950/75 text-[9px] font-mono-nums font-black text-cyan-200">
                              {v.resolution || '720p'}
                            </span>
                          </div>

                          {/* Card Info */}
                          <div className="px-1 space-y-1">
                            <div className="text-xs font-black text-slate-900 truncate">
                              {v.titleAr}
                            </div>

                            <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                              <span dir="ltr" className="inline-flex items-center gap-1 font-mono-nums">
                                <Eye className="w-3 h-3 text-slate-500" />
                                {formatCompactArabicNumber(v.views)}
                              </span>
                              <span>{daysAgo === 0 ? 'اليوم' : `${daysAgo} أيام مضت`}</span>
                            </div>

                            <div className="flex items-center justify-between gap-1 pt-0.5">
                              <div dir="ltr" className="flex items-center gap-0.5">
                                {[1, 2, 3, 4, 5].map((idx) => (
                                  <Star
                                    key={idx}
                                    className={`w-3 h-3 ${
                                      idx <= starsCount
                                        ? 'text-amber-400 fill-amber-400'
                                        : 'text-slate-300 fill-slate-200'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="text-[10px] font-mono-nums font-black text-emerald-600">
                                +${v.revenue}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Bottom Hard-Drive Storage Usage Bar */}
                <div className="rounded-2xl bg-slate-900/65 border border-white/20 p-3 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-700/80 border border-white/20 flex items-center justify-center text-cyan-300 shrink-0">
                    <HardDrive className="w-5 h-5" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs font-black text-slate-100">
                      <span>المساحة المستخدمة</span>
                      <span dir="ltr" className="font-mono-nums text-cyan-200">
                        {usedGB}GB / {totalGB}GB ({state.videos.length}/{metrics.maxVideosStored})
                      </span>
                    </div>

                    <div
                      dir="ltr"
                      className="relative h-5 w-full rounded-full bg-slate-950/85 border border-white/20 overflow-hidden flex items-center justify-center"
                    >
                      <div
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-cyan-400 via-amber-300 to-orange-400 transition-all duration-300"
                        style={{ width: `${storagePct}%` }}
                      />
                      <span className="relative z-10 text-[11px] font-mono-nums font-black text-white drop-shadow">
                        {storagePct}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {tab === 'milestones' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MILESTONES.map((m) => {
                const reached = state.subscribers >= m.subs;
                return (
                  <div
                    key={m.subs}
                    className={`flex items-center justify-between gap-3 p-4 rounded-2xl border ${
                      reached
                        ? 'bg-emerald-500/20 border-emerald-400/70'
                        : 'bg-slate-900/65 border-white/15'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-black text-white">{m.titleAr}</div>
                      <div className="text-xs text-slate-300 mt-0.5">{m.rewardNoteAr}</div>
                    </div>
                    <div className="shrink-0 text-xs font-black">
                      {reached ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-400/20 text-emerald-300">
                          <Check className="w-4 h-4" />
                          <span>مكتمل</span>
                        </span>
                      ) : (
                        <span dir="ltr" className="font-mono-nums text-slate-300">
                          {formatCompactArabicNumber(state.subscribers)} / {formatCompactArabicNumber(m.subs)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'studio' && (
            <div className="space-y-3">
              {msg && (
                <div className="p-3 rounded-2xl bg-amber-500/20 border border-amber-300/60 text-xs font-bold text-amber-200">
                  {msg}
                </div>
              )}
              {STUDIO_LEVELS.map((st) => {
                const isCurrent = state.studioLevel === st.level;
                const isOwned = state.studioLevel >= st.level;
                const isNext = state.studioLevel + 1 === st.level;
                return (
                  <div
                    key={st.level}
                    className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 ${
                      isCurrent
                        ? 'bg-amber-400/15 border-amber-300/80'
                        : 'bg-slate-900/65 border-white/15'
                    }`}
                  >
                    <div className="space-y-1 max-w-md">
                      <div className="text-sm font-black text-white">
                        المستوى {st.level}: {st.nameAr}
                      </div>
                      <div className="text-xs text-slate-300">{st.descriptionAr}</div>
                      {st.upgradeCost > 0 && (
                        <div className="text-xs text-amber-200 font-mono-nums font-bold">
                          التكلفة: ${st.upgradeCost.toLocaleString('en-US')} · يتطلب{' '}
                          {formatCompactArabicNumber(st.requiredSubs)} مشترك
                        </div>
                      )}
                    </div>
                    <div>
                      {isCurrent ? (
                        <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-xs font-black text-emerald-300">
                          الاستوديو الحالي
                        </span>
                      ) : isOwned ? (
                        <span className="text-xs font-bold text-slate-400">تم التجاوز</span>
                      ) : isNext ? (
                        <button
                          type="button"
                          onClick={handleUpgrade}
                          className="px-5 py-2.5 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 hover:brightness-105 border-b-4 border-amber-700 text-slate-950 font-black text-xs cursor-pointer active:translate-y-0.5"
                        >
                          الانتقال للاستوديو (${st.upgradeCost.toLocaleString('en-US')})
                        </button>
                      ) : (
                        <span className="text-xs font-bold text-slate-400">افتح المستوى السابق أولاً</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
