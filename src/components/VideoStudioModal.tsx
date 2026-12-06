import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Cpu,
  DollarSign,
  Film,
  Flame,
  Gamepad2,
  GraduationCap,
  HardDrive,
  Heart,
  LayoutGrid,
  Lock,
  Mic,
  MonitorPlay,
  Play,
  Send,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Users,
  Video,
  Wrench,
  X,
} from 'lucide-react';
import { getCatalogItem, VIDEO_TOPICS } from '../data/catalog';
import {
  calculateEditDurationSeconds,
  computeSetupMetrics,
  formatCompactArabicNumber,
  formatRamLabel,
} from '../game/economy';
import type { GameState, PublishedVideo, VideoResolution, VideoTopic } from '../types/game';
import {
  ThumbnailArtCanvas,
  ThumbnailMakerView,
  type ThumbnailConfig,
} from './ThumbnailMakerView';

interface VideoStudioModalProps {
  state: GameState;
  onStartWorking: () => void;
  onFreeStorageSpace: () => void;
  onFinishVideo: (topic: VideoTopic) => PublishedVideo;
  onClose: () => void;
}

type Phase = 'pick' | 'recording' | 'editing' | 'thumbnail' | 'uploading' | 'result';
type TopicFilter = 'all' | 'gaming' | 'tech' | 'vlog' | 'podcast' | 'edu' | 'challenges';
type DurationOption = 'short' | 'normal' | 'long';

const CATEGORY_PILLS: Array<{
  id: TopicFilter;
  labelAr: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  { id: 'all', labelAr: 'الكل', icon: LayoutGrid },
  { id: 'gaming', labelAr: 'ألعاب', icon: Gamepad2 },
  { id: 'tech', labelAr: 'تقنية', icon: Send },
  { id: 'vlog', labelAr: 'فلوق', icon: Video },
  { id: 'podcast', labelAr: 'بودكاست', icon: Mic },
  { id: 'edu', labelAr: 'تعليم وتجميع', icon: GraduationCap },
  { id: 'challenges', labelAr: 'تحديات', icon: Flame },
];

const DURATION_OPTIONS: Array<{
  id: DurationOption;
  labelAr: string;
  effortMult: number;
  trendMult: number;
}> = [
  { id: 'short', labelAr: 'قصير', effortMult: 0.8, trendMult: 0.92 },
  { id: 'normal', labelAr: 'عادي', effortMult: 1.0, trendMult: 1.0 },
  { id: 'long', labelAr: 'طويل', effortMult: 1.25, trendMult: 1.16 },
];

const RESOLUTION_OPTIONS: Array<{
  res: VideoResolution;
  label: string;
  sizeLabel: string;
  speedWeight: number;
}> = [
  { res: '480p', label: '480p (SD)', sizeLabel: '150 MB', speedWeight: 0.7 },
  { res: '720p', label: '720p (HD)', sizeLabel: '500 MB', speedWeight: 0.85 },
  { res: '1080p', label: '1080p (FHD)', sizeLabel: '1.2 GB', speedWeight: 1.0 },
  { res: '2K', label: '2K (QHD)', sizeLabel: '2.4 GB', speedWeight: 1.15 },
  { res: '4K', label: '4K (UHD)', sizeLabel: '4.5 GB', speedWeight: 1.35 },
  { res: '8K', label: '8K (FUHD)', sizeLabel: '15 GB', speedWeight: 1.6 },
];

function getTopicFilterGroup(topic: VideoTopic): TopicFilter {
  if (topic.id.includes('gaming')) return 'gaming';
  if (topic.id === 'tech_review') return 'tech';
  if (topic.id === 'vlog_setup') return 'vlog';
  if (topic.id === 'podcast_collab') return 'podcast';
  if (topic.id === 'pc_build' || topic.id === 'cinematic_doc') return 'edu';
  return 'challenges';
}

function getTopicTrendPct(topic: VideoTopic): number {
  return Math.min(98, Math.max(42, Math.round(45 + (topic.trendMultiplier - 0.9) * 42)));
}

function getTopicCompetitionPct(topic: VideoTopic): number {
  return Math.min(86, Math.max(18, Math.round(15 + topic.minQualityHint * 0.72)));
}

function getTopicIcon(topic: VideoTopic) {
  switch (topic.id) {
    case 'gaming_indie':
      return Gamepad2;
    case 'tech_review':
      return Cpu;
    case 'pc_build':
      return Wrench;
    case 'podcast_collab':
      return Mic;
    case 'cinematic_doc':
      return Film;
    case 'world_record':
      return Trophy;
    case 'challenge_24h':
      return Flame;
    default:
      return MonitorPlay;
  }
}

function TopicBannerArt({ topic }: { topic: VideoTopic }) {
  switch (topic.id) {
    case 'gaming_indie':
      return (
        <svg viewBox="0 0 320 150" className="w-full h-full object-cover" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="g_game" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1e1b4b" />
              <stop offset="55%" stopColor="#4c1d95" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          <rect width="320" height="150" fill="url(#g_game)" />
          <circle cx="58" cy="45" r="36" fill="#ec4899" opacity="0.22" />
          <circle cx="268" cy="48" r="42" fill="#22d3ee" opacity="0.2" />
          <rect x="74" y="28" width="172" height="84" rx="10" fill="#0f172a" stroke="#a855f7" strokeWidth="3" />
          <rect x="82" y="36" width="156" height="66" rx="6" fill="#1e293b" />
          <path d="M96 86 L132 52 L168 74 L212 44 L232 86 Z" fill="#f97316" opacity="0.7" />
          <circle cx="160" cy="64" r="16" fill="#22d3ee" opacity="0.55" />
          <rect x="148" y="112" width="24" height="14" rx="3" fill="#334155" />
          <rect x="260" y="54" width="34" height="72" rx="6" fill="#09090b" stroke="#22d3ee" strokeWidth="2" />
          <circle cx="277" cy="74" r="8" fill="#ec4899" opacity="0.8" />
          <circle cx="277" cy="96" r="8" fill="#22d3ee" opacity="0.8" />
          <rect x="20" y="124" width="280" height="26" fill="#3b2618" />
        </svg>
      );
    case 'tech_review':
    case 'pc_build':
      return (
        <svg viewBox="0 0 320 150" className="w-full h-full object-cover" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="g_tech" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="60%" stopColor="#164e63" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
          </defs>
          <rect width="320" height="150" fill="url(#g_tech)" />
          <rect x="44" y="24" width="232" height="94" rx="12" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
          <rect x="116" y="42" width="88" height="58" rx="8" fill="#1e293b" stroke="#22d3ee" strokeWidth="2" />
          <rect x="138" y="56" width="44" height="30" rx="4" fill="#38bdf8" opacity="0.85" />
          <line x1="66" y1="54" x2="112" y2="54" stroke="#22d3ee" strokeWidth="2" opacity="0.6" />
          <line x1="66" y1="72" x2="112" y2="72" stroke="#22d3ee" strokeWidth="2" opacity="0.6" />
          <line x1="208" y1="54" x2="254" y2="54" stroke="#34d399" strokeWidth="2" opacity="0.6" />
          <line x1="208" y1="72" x2="254" y2="72" stroke="#34d399" strokeWidth="2" opacity="0.6" />
          <circle cx="268" cy="40" r="18" fill="#06b6d4" opacity="0.22" />
          <rect x="18" y="122" width="284" height="28" fill="#1e293b" />
        </svg>
      );
    case 'podcast_collab':
      return (
        <svg viewBox="0 0 320 150" className="w-full h-full object-cover" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="g_pod" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#31102f" />
              <stop offset="60%" stopColor="#701a75" />
              <stop offset="100%" stopColor="#1e1b4b" />
            </linearGradient>
          </defs>
          <rect width="320" height="150" fill="url(#g_pod)" />
          <circle cx="160" cy="68" r="56" fill="#f472b6" opacity="0.16" />
          <rect x="142" y="34" width="36" height="54" rx="18" fill="#e2e8f0" stroke="#f472b6" strokeWidth="3" />
          <line x1="160" y1="88" x2="160" y2="122" stroke="#cbd5e1" strokeWidth="5" />
          <rect x="130" y="118" width="60" height="10" rx="5" fill="#94a3b8" />
          <path d="M56 72 Q76 42 96 72" stroke="#38bdf8" strokeWidth="3" fill="none" opacity="0.7" />
          <path d="M224 72 Q244 42 264 72" stroke="#f472b6" strokeWidth="3" fill="none" opacity="0.7" />
        </svg>
      );
    case 'cinematic_doc':
    case 'world_record':
      return (
        <svg viewBox="0 0 320 150" className="w-full h-full object-cover" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="g_cine" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="50%" stopColor="#1d4ed8" />
              <stop offset="100%" stopColor="#4338ca" />
            </linearGradient>
          </defs>
          <rect width="320" height="150" fill="url(#g_cine)" />
          <polygon points="40,140 160,12 280,140" fill="#fde047" opacity="0.12" />
          <circle cx="160" cy="70" r="38" fill="#0f172a" stroke="#facc15" strokeWidth="3" />
          <circle cx="160" cy="70" r="22" fill="#38bdf8" opacity="0.5" />
          <circle cx="160" cy="70" r="10" fill="#fef08a" />
        </svg>
      );
    case 'challenge_24h':
      return (
        <svg viewBox="0 0 320 150" className="w-full h-full object-cover" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="g_chal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#450a0a" />
              <stop offset="55%" stopColor="#b91c1c" />
              <stop offset="100%" stopColor="#7c2d12" />
            </linearGradient>
          </defs>
          <rect width="320" height="150" fill="url(#g_chal)" />
          <circle cx="160" cy="72" r="42" fill="#fef2f2" stroke="#f59e0b" strokeWidth="4" />
          <line x1="160" y1="72" x2="160" y2="44" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
          <line x1="160" y1="72" x2="184" y2="72" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
          <circle cx="72" cy="40" r="16" fill="#fbbf24" opacity="0.25" />
          <circle cx="248" cy="108" r="22" fill="#fb923c" opacity="0.25" />
        </svg>
      );
    default:
      // Warm cozy studio vlog
      return (
        <svg viewBox="0 0 320 150" className="w-full h-full object-cover" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="g_vlog" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f5e6d3" />
              <stop offset="100%" stopColor="#d6c2a8" />
            </linearGradient>
          </defs>
          <rect width="320" height="150" fill="url(#g_vlog)" />
          <rect x="40" y="20" width="90" height="62" rx="6" fill="#fef3c7" stroke="#92400e" strokeWidth="3" />
          <rect x="160" y="28" width="110" height="62" rx="8" fill="#1e293b" stroke="#475569" strokeWidth="3" />
          <circle cx="115" cy="54" r="20" fill="none" stroke="#f59e0b" strokeWidth="5" />
          <rect x="20" y="106" width="280" height="44" fill="#9a6b42" />
          <rect x="255" y="78" width="22" height="28" rx="4" fill="#15803d" />
        </svg>
      );
  }
}

export function VideoStudioModal({
  state,
  onStartWorking,
  onFreeStorageSpace,
  onFinishVideo,
  onClose,
}: VideoStudioModalProps) {
  const [phase, setPhase] = useState<Phase>('pick');
  const [activeFilter, setActiveFilter] = useState<TopicFilter>('all');
  const [durationOpt, setDurationOpt] = useState<DurationOption>('normal');
  const [pageIdx, setPageIdx] = useState(0);
  const [selectedTopicId, setSelectedTopicId] = useState<string>(VIDEO_TOPICS[1]?.id ?? VIDEO_TOPICS[0].id);
  const [editSpeed, setEditSpeed] = useState<1 | 2 | 5>(2);
  const editSpeedRef = useRef<1 | 2 | 5>(2);
  editSpeedRef.current = editSpeed;
  const [chosenRes, setChosenRes] = useState<VideoResolution | null>(null);
  const [readyToPublish, setReadyToPublish] = useState(false);
  const [ctrBoost, setCtrBoost] = useState(1);
  const [savedThumbnail, setSavedThumbnail] = useState<ThumbnailConfig | null>(null);
  const [progress, setProgress] = useState(0);
  const [resultVideo, setResultVideo] = useState<PublishedVideo | null>(null);

  const metrics = useMemo(
    () => computeSetupMetrics(state.equipped, state.brokenSlots, state.studioLevel),
    [state.equipped, state.brokenSlots, state.studioLevel],
  );
  const maxResIdx = Math.max(
    0,
    RESOLUTION_OPTIONS.findIndex((r) => r.res === metrics.maxResolution),
  );
  const activeResOption = useMemo(() => {
    const idx = chosenRes
      ? RESOLUTION_OPTIONS.findIndex((r) => r.res === chosenRes)
      : maxResIdx;
    const clampedIdx = idx >= 0 && idx <= maxResIdx ? idx : maxResIdx;
    return RESOLUTION_OPTIONS[clampedIdx] ?? RESOLUTION_OPTIONS[0];
  }, [chosenRes, maxResIdx]);
  const storageFull = state.videos.length >= metrics.maxVideosStored;

  const filteredTopics = useMemo(() => {
    if (activeFilter === 'all') return VIDEO_TOPICS;
    return VIDEO_TOPICS.filter((t) => getTopicFilterGroup(t) === activeFilter);
  }, [activeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredTopics.length / 3));
  const safePage = Math.min(pageIdx, totalPages - 1);
  const visibleTopics = filteredTopics.slice(safePage * 3, safePage * 3 + 3);

  const baseSelectedTopic = useMemo(
    () =>
      VIDEO_TOPICS.find((t) => t.id === selectedTopicId) ??
      filteredTopics[0] ??
      VIDEO_TOPICS[0],
    [selectedTopicId, filteredTopics],
  );

  const activeDuration = DURATION_OPTIONS.find((d) => d.id === durationOpt) ?? DURATION_OPTIONS[1];

  const effectiveTopic: VideoTopic = useMemo(
    () => ({
      ...baseSelectedTopic,
      baseEffort: Math.max(3, Math.round(baseSelectedTopic.baseEffort * activeDuration.effortMult)),
      trendMultiplier: Number(
        (baseSelectedTopic.trendMultiplier * activeDuration.trendMult).toFixed(2),
      ),
    }),
    [baseSelectedTopic, activeDuration],
  );

  const editDuration = calculateEditDurationSeconds(effectiveTopic, metrics);

  useEffect(() => {
    if (phase !== 'recording' && phase !== 'editing' && phase !== 'uploading') return;
    if (phase === 'uploading' && readyToPublish) return;

    // Speed 2x corresponds to normal baseline editDuration so 1x is relaxed and 5x is turbo
    const baseTotalMs =
      phase === 'recording'
        ? 2200
        : phase === 'editing'
          ? editDuration * 1000 * 2
          : Math.max(2400, metrics.uploadDurationSeconds * 1300 * activeResOption.speedWeight);

    let pctAccum = 0;
    let lastTime = performance.now();
    let raf = 0;

    const step = (now: number) => {
      const dt = Math.min(100, Math.max(0, now - lastTime));
      lastTime = now;
      const mult = phase === 'editing' ? editSpeedRef.current : 1;
      pctAccum = Math.min(100, pctAccum + ((dt * mult) / baseTotalMs) * 100);
      setProgress(pctAccum);

      if (pctAccum < 100) {
        raf = requestAnimationFrame(step);
      } else if (phase === 'recording') {
        setProgress(0);
        setPhase('editing');
      } else if (phase === 'editing') {
        setProgress(0);
        setPhase('thumbnail');
      } else {
        setProgress(100);
        setReadyToPublish(true);
      }
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [
    phase,
    readyToPublish,
    editDuration,
    metrics.uploadDurationSeconds,
    activeResOption.speedWeight,
  ]);

  const handleSelectFilter = (nextFilter: TopicFilter) => {
    setActiveFilter(nextFilter);
    setPageIdx(0);
    const list =
      nextFilter === 'all'
        ? VIDEO_TOPICS
        : VIDEO_TOPICS.filter((t) => getTopicFilterGroup(t) === nextFilter);
    if (list.length > 0 && !list.some((t) => t.id === selectedTopicId)) {
      setSelectedTopicId(list[0].id);
    }
  };

  const handleStartProduction = () => {
    if (storageFull) return;
    setProgress(0);
    setReadyToPublish(false);
    setCtrBoost(1);
    setSavedThumbnail(null);
    onStartWorking();
    setPhase('recording');
  };

  const handleSaveThumbnail = (boost: number, config: ThumbnailConfig) => {
    setCtrBoost(boost);
    setSavedThumbnail(config);
    setProgress(0);
    setReadyToPublish(false);
    setPhase('uploading');
  };

  const handlePublishNow = () => {
    if (!readyToPublish) return;
    const boostedTopic: VideoTopic = {
      ...effectiveTopic,
      trendMultiplier: Number((effectiveTopic.trendMultiplier * ctrBoost).toFixed(2)),
    };
    const published = onFinishVideo(boostedTopic);
    setResultVideo(published);
    setPhase('result');
  };

  if (phase === 'recording') {
    const pctInt = Math.round(progress);
    const secStr = String(30 + Math.floor((progress / 100) * 18)).padStart(2, '0');
    const frameStr = String(Math.floor((progress * 1.7) % 60)).padStart(2, '0');
    const barHeights = [
      42 + Math.round(Math.abs(Math.sin(progress * 0.28)) * 46),
      54 + Math.round(Math.abs(Math.cos(progress * 0.34 + 0.7)) * 38),
      36 + Math.round(Math.abs(Math.sin(progress * 0.4 + 1.4)) * 52),
      48 + Math.round(Math.abs(Math.cos(progress * 0.31 + 2.1)) * 42),
    ];

    return (
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label="جاري تسجيل الفيديو"
        className="fixed inset-0 z-40 pointer-events-auto bg-slate-950/15 select-none"
      >
        {/* 4 White Camera Viewfinder Corner Brackets */}
        <div className="pointer-events-none absolute top-4 left-4 sm:top-6 sm:left-6 w-9 h-9 border-t-[3px] border-l-[3px] border-white/85 rounded-tl-md" />
        <div className="pointer-events-none absolute top-4 right-4 sm:top-6 sm:right-6 w-9 h-9 border-t-[3px] border-r-[3px] border-white/85 rounded-tr-md" />
        <div className="pointer-events-none absolute bottom-4 left-4 sm:bottom-6 sm:left-6 w-9 h-9 border-b-[3px] border-l-[3px] border-white/85 rounded-bl-md" />
        <div className="pointer-events-none absolute bottom-4 right-4 sm:bottom-6 sm:right-6 w-9 h-9 border-b-[3px] border-r-[3px] border-white/85 rounded-br-md" />

        {/* Top-Left REC + Battery + Running Timecode */}
        <div
          dir="ltr"
          className="pointer-events-none absolute top-8 left-8 sm:top-10 sm:left-11 flex flex-col items-start gap-1"
        >
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="w-4 h-4 rounded-full bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.95)] animate-pulse" />
              <span className="text-2xl sm:text-3xl font-black tracking-wider text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                REC
              </span>
            </div>

            {/* Cyan Battery Badge */}
            <div className="flex items-center">
              <div className="relative px-2 py-0.5 rounded-[5px] border-2 border-cyan-300 bg-slate-900/55 shadow-[0_0_10px_rgba(34,211,238,0.35)]">
                <span className="text-[11px] font-mono-nums font-black text-white">85%</span>
              </div>
              <div className="w-1 h-2.5 bg-cyan-300 rounded-r-sm" />
            </div>
          </div>

          <div className="text-base sm:text-lg font-mono-nums font-black tracking-wider text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
            00:{secStr}:{frameStr}
          </div>
        </div>

        {/* Top-Right Animated Audio VU Meters */}
        <div
          dir="ltr"
          className="pointer-events-none absolute top-8 right-8 sm:top-10 sm:right-11 flex items-end gap-3 h-14"
        >
          {[0, 2].map((pairStart) => (
            <div key={pairStart} className="flex items-end gap-1.5 h-full">
              {[0, 1].map((offset) => {
                const hPct = barHeights[pairStart + offset];
                return (
                  <div
                    key={offset}
                    className="w-2.5 h-full flex flex-col justify-end items-center gap-1"
                  >
                    <span className="w-2.5 h-1.5 rounded-[2px] bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]" />
                    <div
                      className="w-2.5 rounded-t-[2px] bg-gradient-to-t from-teal-500 via-cyan-400 to-cyan-200 transition-all duration-75 shadow-[0_0_8px_rgba(34,211,238,0.45)]"
                      style={{ height: `${hPct}%` }}
                    />
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Bottom Centered Glassy Capsule Progress Bar */}
        <div className="pointer-events-none absolute bottom-7 sm:bottom-9 inset-x-0 flex justify-center px-5">
          <div className="relative w-full max-w-md h-11 sm:h-12 rounded-full bg-slate-900/75 border-2 border-cyan-300/75 shadow-[0_10px_28px_rgba(0,0,0,0.55)] overflow-hidden flex items-center justify-center">
            <div
              dir="ltr"
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 transition-all duration-75"
              style={{ width: `${pctInt}%` }}
            />
            <span className="relative z-10 text-base sm:text-lg font-black text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              التسجيل <span className="font-mono-nums">{pctInt}%</span>
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'editing') {
    const pctInt = Math.round(progress);
    const cpuItem = getCatalogItem(state.equipped.cpu);
    const gpuItem = getCatalogItem(state.equipped.gpu);
    const cpuLoad = Math.min(97, Math.max(24, Math.round(104 - (cpuItem?.stats.performance ?? 30) * 0.78)));
    const ramLoad =
      metrics.totalRamMB <= 512
        ? 94
        : metrics.totalRamMB <= 2048
          ? 78
          : metrics.totalRamMB <= 8192
            ? 58
            : 36;
    const gpuLoad = Math.min(96, Math.max(22, Math.round(102 - (gpuItem?.stats.performance ?? 25) * 0.74)));
    const hasRamOrStabilityWarning =
      metrics.totalRamMB <= 2048 || metrics.crashRiskPercent >= 15 || Boolean(metrics.bottleneckNoteAr);
    const warningText =
      metrics.totalRamMB <= 2048
        ? 'الرام ضعيف - احتمال توقف البرنامج'
        : metrics.bottleneckNoteAr ?? 'حمل مرتفع على المعالج وكرت الشاشة';

    return (
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label="مرحلة المونتاج"
        className="fixed inset-0 z-30 flex items-center justify-center pt-20 pb-20 px-3 md:px-6 pointer-events-auto bg-slate-950/35 overflow-y-auto"
      >
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[205px_minmax(0,1fr)] gap-3.5 items-center my-auto">
          {/* Right Side Panel (Col 1 in RTL): Hardware Consumption & Warning */}
          <div className="order-2 lg:order-1 flex flex-col gap-3">
            <div className="rounded-2xl bg-[#16192e]/95 border border-indigo-400/30 p-3.5 shadow-2xl space-y-3 text-white">
              <div className="text-sm font-black text-center text-white">الاستهلاك</div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                  <span>المعالج</span>
                  <span className="font-mono-nums text-cyan-300">{cpuLoad}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-400 shadow-[0_0_8px_rgba(34,211,238,0.65)]"
                    style={{ width: `${cpuLoad}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                  <span>الذاكرة</span>
                  <span className="font-mono-nums text-amber-300">{ramLoad}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]"
                    style={{ width: `${ramLoad}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                  <span>كرت الشاشة</span>
                  <span className="font-mono-nums text-orange-300">{gpuLoad}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-orange-500 to-rose-500 shadow-[0_0_8px_rgba(249,115,22,0.6)]"
                    style={{ width: `${gpuLoad}%` }}
                  />
                </div>
              </div>
            </div>

            {hasRamOrStabilityWarning ? (
              <div className="rounded-2xl bg-gradient-to-b from-orange-500 to-red-600 border-b-4 border-red-900 px-3.5 py-2.5 text-center text-xs font-black text-white shadow-xl leading-snug">
                {warningText}
              </div>
            ) : (
              <div className="rounded-2xl bg-gradient-to-b from-emerald-500 to-emerald-700 border-b-4 border-emerald-950 px-3.5 py-2 text-center text-xs font-black text-white shadow-xl">
                الأداء مستقر · {metrics.maxResolution}
              </div>
            )}
          </div>

          {/* Left Main Editor Panel (Col 2 in RTL) */}
          <div className="order-1 lg:order-2 rounded-3xl bg-[#16192e]/95 border-2 border-indigo-400/30 shadow-[0_20px_50px_rgba(0,0,0,0.65)] p-4 sm:p-5 space-y-4 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-cyan-300 bg-cyan-500/15 border border-cyan-400/30 px-2.5 py-0.5 rounded-full">
                {metrics.maxResolution}
              </span>
              <h2 className="text-lg sm:text-xl font-black text-white text-center">
                مرحلة المونتاج
              </h2>
              <span className="text-[11px] font-bold text-slate-300 truncate max-w-[140px]">
                {effectiveTopic.categoryAr}
              </span>
            </div>

            {/* NLE Multi-Track Timeline + Center Creator Preview */}
            <div className="relative rounded-2xl overflow-hidden bg-slate-900/75 border border-white/15 p-3">
              {/* Moving White Playhead Line across tracks */}
              <div
                dir="ltr"
                className="pointer-events-none absolute inset-y-2 z-20 flex flex-col items-center transition-all duration-75"
                style={{ left: `${Math.min(96, Math.max(4, pctInt))}%` }}
              >
                <div className="w-3 h-2.5 bg-white [clip-path:polygon(0_0,100%_0,50%_100%)]" />
                <div className="w-0.5 flex-1 bg-white shadow-[0_0_8px_#fff]" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[1fr_205px_1fr] items-center gap-3">
                {/* Right Timeline Clips (in RTL) */}
                <div className="space-y-2 hidden md:block">
                  <div className="h-7 w-[88%] rounded-lg bg-gradient-to-r from-fuchsia-500/90 to-purple-600/90 border border-fuchsia-300/45 shadow-md" />
                  <div className="h-7 w-full rounded-lg bg-gradient-to-r from-sky-500/90 to-blue-600/90 border border-sky-300/45 shadow-md" />
                  <div className="flex gap-2">
                    <div className="h-6 w-[44%] rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 border border-amber-200/40" />
                    <div className="h-6 w-[38%] rounded-lg bg-gradient-to-r from-rose-400 to-orange-500 border border-rose-200/40" />
                  </div>
                  <div className="h-9 w-full rounded-lg bg-emerald-500/20 border border-emerald-400/55 px-1.5 flex items-center">
                    <svg viewBox="0 0 180 28" className="w-full h-6 text-emerald-300" fill="currentColor">
                      {[10, 22, 14, 26, 18, 24, 9, 25, 19, 12, 27, 16, 21, 13, 25, 17, 23, 11].map(
                        (h, idx) => (
                          <rect
                            key={idx}
                            x={idx * 10}
                            y={(28 - h) / 2}
                            width="5"
                            height={h}
                            rx="2"
                            opacity={idx % 2 === 0 ? 0.95 : 0.7}
                          />
                        ),
                      )}
                    </svg>
                  </div>
                </div>

                {/* Center Creator Preview Player */}
                <div className="relative z-10 rounded-2xl bg-[#1d213a] border border-white/25 p-2.5 shadow-2xl flex flex-col items-center gap-2">
                  <div className="w-full h-24 rounded-xl bg-gradient-to-b from-slate-800 to-slate-900 border border-white/10 flex items-end justify-center overflow-hidden">
                    <svg viewBox="0 0 120 100" className="w-24 h-24">
                      {/* Hoodie Shoulders */}
                      <path
                        d="M22 100 C24 72 40 64 60 64 C80 64 96 72 98 100 Z"
                        fill="#7c3aed"
                      />
                      <path d="M44 66 L60 78 L76 66" fill="#a78bfa" />
                      {/* Neck & Face */}
                      <rect x="53" y="54" width="14" height="12" rx="5" fill="#f3c6a5" />
                      <rect x="42" y="22" width="36" height="38" rx="16" fill="#f8d2b4" />
                      {/* Hair */}
                      <path
                        d="M40 36 C40 16 52 12 64 13 C75 14 82 22 80 35 C75 26 67 24 58 25 C50 26 45 29 40 36 Z"
                        fill="#4b3222"
                      />
                      {/* Eyes & Smile */}
                      <circle cx="53" cy="39" r="2.6" fill="#1e293b" />
                      <circle cx="67" cy="39" r="2.6" fill="#1e293b" />
                      <path
                        d="M54 48 Q60 53 66 48"
                        stroke="#7c2d12"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        fill="none"
                      />
                    </svg>
                  </div>

                  {/* Mini Scrubber Bar */}
                  <div dir="ltr" className="w-full h-1.5 rounded-full bg-slate-700 relative overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 transition-all duration-75"
                      style={{ width: `${pctInt}%` }}
                    />
                  </div>

                  {/* Transport Controls */}
                  <div dir="ltr" className="flex items-center justify-center gap-4 text-slate-200">
                    <SkipBack className="w-3.5 h-3.5 opacity-75" />
                    <Play className="w-4 h-4 fill-white text-white" />
                    <SkipForward className="w-3.5 h-3.5 opacity-75" />
                  </div>
                </div>

                {/* Left Timeline Clips (in RTL) */}
                <div className="space-y-2 hidden md:block">
                  <div className="h-7 w-[90%] mr-auto rounded-lg bg-gradient-to-r from-purple-600/90 to-fuchsia-500/90 border border-fuchsia-300/45 shadow-md" />
                  <div className="h-7 w-full rounded-lg bg-gradient-to-r from-blue-600/90 to-sky-500/90 border border-sky-300/45 shadow-md" />
                  <div className="flex justify-end gap-2">
                    <div className="h-6 w-[32%] rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 border border-amber-200/40" />
                    <div className="h-6 w-[48%] rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 border border-rose-200/40" />
                  </div>
                  <div className="h-9 w-full rounded-lg bg-emerald-500/20 border border-emerald-400/55 px-1.5 flex items-center">
                    <svg viewBox="0 0 180 28" className="w-full h-6 text-emerald-300" fill="currentColor">
                      {[14, 24, 10, 22, 26, 15, 19, 25, 12, 27, 16, 20, 11, 24, 18, 26, 13, 21].map(
                        (h, idx) => (
                          <rect
                            key={idx}
                            x={idx * 10}
                            y={(28 - h) / 2}
                            width="5"
                            height={h}
                            rx="2"
                            opacity={idx % 2 === 0 ? 0.95 : 0.7}
                          />
                        ),
                      )}
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Neon Capsule Progress Bar */}
            <div className="flex flex-col items-center gap-3">
              <div className="relative w-full max-w-md h-10 sm:h-11 rounded-full bg-[#101325] border-2 border-cyan-400/75 shadow-[0_0_20px_rgba(168,85,247,0.35)] overflow-hidden flex items-center justify-center">
                <div
                  dir="ltr"
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-400 transition-all duration-75"
                  style={{ width: `${pctInt}%` }}
                />
                <span className="relative z-10 text-sm sm:text-base font-black text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  المونتاج <span className="font-mono-nums">{pctInt}%</span>
                </span>
              </div>

              {/* Speed Multiplier Pill (1x | 2x | 5x) */}
              <div
                dir="ltr"
                className="inline-flex items-center gap-1 p-1 rounded-full bg-[#1e2238] border border-white/20 shadow-lg"
              >
                {([1, 2, 5] as const).map((spd) => {
                  const active = editSpeed === spd;
                  return (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setEditSpeed(spd)}
                      className={`px-4 py-1 rounded-full text-xs font-black transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-b from-amber-400 to-orange-500 text-white shadow-[0_0_12px_rgba(249,115,22,0.55)]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'thumbnail') {
    return <ThumbnailMakerView topic={effectiveTopic} onSave={handleSaveThumbnail} />;
  }

  if (phase === 'uploading') {
    const uploadPct = readyToPublish ? 100 : Math.min(100, Math.round(progress));
    const exportPct = readyToPublish ? 100 : Math.min(100, Math.round(progress * 1.45));
    const ringRadius = 48;
    const ringCirc = 2 * Math.PI * ringRadius;
    const ringOffset = ringCirc * (1 - exportPct / 100);
    const liveMbps = Number(
      (
        metrics.uploadSpeedMbps *
        (readyToPublish ? 1 : 0.88 + Math.sin(progress * 0.25) * 0.12)
      ).toFixed(1),
    );

    return (
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label="مرحلة التصدير والرفع"
        className="fixed inset-0 z-30 flex flex-col items-center justify-center pt-20 pb-20 px-3 md:px-6 pointer-events-auto bg-slate-950/50 overflow-y-auto"
      >
        <div className="w-full max-w-4xl flex flex-col items-center gap-4 my-auto">
          {/* Top Golden Title */}
          <h2 className="text-xl sm:text-2xl font-black text-amber-200 drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)] text-center">
            مرحلة التصدير والرفع
          </h2>

          {/* 3-Column Export & Upload Dashboard */}
          <div className="w-full grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)_200px] items-center gap-4">
            {/* Right Column (Col 1 in RTL): Upload Bar + Upload Speed Card */}
            <div className="order-2 md:order-1 flex flex-col gap-3.5 items-center md:items-stretch">
              <div className="w-full space-y-1.5 text-center">
                <div className="text-sm font-black text-white drop-shadow">
                  {readyToPublish ? 'اكتمل الرفع!' : 'جاري الرفع...'}
                </div>
                <div
                  dir="ltr"
                  className="h-3 w-full rounded-full bg-slate-900/85 border border-white/25 overflow-hidden p-0.5"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-400 shadow-[0_0_10px_rgba(34,211,238,0.65)] transition-all duration-75"
                    style={{ width: `${uploadPct}%` }}
                  />
                </div>
                <div className="text-xs font-mono-nums font-black text-white drop-shadow">
                  {uploadPct}%
                </div>
              </div>

              <div className="w-full rounded-2xl bg-slate-900/80 border border-cyan-300/35 p-3.5 shadow-2xl text-center space-y-2">
                <div className="text-xs font-bold text-slate-200">سرعة الرفع:</div>
                <div dir="ltr" className="text-lg font-mono-nums font-black text-white">
                  {liveMbps} Mbps
                </div>
                <svg viewBox="0 0 160 44" className="w-full h-11 overflow-visible">
                  <defs>
                    <linearGradient id="speedArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.4" />
                      <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M4 38 L24 31 L42 34 L62 24 L82 28 L104 18 L126 22 L152 10 L152 42 L4 42 Z"
                    fill="url(#speedArea)"
                  />
                  <polyline
                    points="4,38 24,31 42,34 62,24 82,28 104,18 126,22 152,10"
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="152" cy="10" r="3.8" fill="#67e8f9" />
                </svg>
              </div>
            </div>

            {/* Center Column: Cyan-Framed Video Thumbnail + Primary Purple Publish Button */}
            <div className="order-1 md:order-2 flex flex-col items-center gap-4">
              <div className="w-full max-w-sm rounded-2xl bg-slate-900/75 border-2 border-cyan-300/80 shadow-[0_0_26px_rgba(34,211,238,0.3)] p-2.5 space-y-2.5">
                <div className="relative w-full h-36 sm:h-40 rounded-xl overflow-hidden bg-slate-950 border border-white/15">
                  {savedThumbnail ? (
                    <ThumbnailArtCanvas config={savedThumbnail} compact />
                  ) : (
                    <TopicBannerArt topic={effectiveTopic} />
                  )}
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/75 border border-cyan-300/40 text-[10px] font-mono-nums font-black text-cyan-200">
                    {activeResOption.res} · {activeResOption.sizeLabel}
                  </span>
                </div>

                <div className="px-1 flex items-center justify-between gap-2 text-xs font-bold text-slate-200">
                  <span className="truncate">{effectiveTopic.titleAr}</span>
                </div>

                <div dir="ltr" className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-300 transition-all duration-75"
                    style={{ width: `${uploadPct}%` }}
                  />
                </div>
              </div>

              {/* Tactile Purple Publish Button */}
              <button
                type="button"
                disabled={!readyToPublish}
                onClick={handlePublishNow}
                className={`px-14 py-3 rounded-2xl border-b-[5px] text-lg font-black transition-all ${
                  readyToPublish
                    ? 'bg-gradient-to-b from-fuchsia-400 via-purple-500 to-violet-600 hover:brightness-105 border-purple-900 shadow-[0_12px_30px_rgba(168,85,247,0.6)] text-white cursor-pointer active:translate-y-0.5'
                    : 'bg-gradient-to-b from-violet-400/60 to-purple-700/60 border-purple-950/70 text-white/75 cursor-wait'
                }`}
              >
                {readyToPublish ? 'نشر' : 'نشر...'}
              </button>
            </div>

            {/* Left Column (Col 3 in RTL): Resolution Radio Selector + Circular Export Ring */}
            <div className="order-3 flex flex-col gap-3.5 items-center">
              <div
                dir="ltr"
                className="w-full rounded-2xl bg-slate-900/75 border border-white/15 p-3 space-y-1.5 shadow-xl"
              >
                {RESOLUTION_OPTIONS.map((opt, idx) => {
                  const unlocked = idx <= maxResIdx;
                  const selected = activeResOption.res === opt.res;
                  return (
                    <button
                      key={opt.res}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => unlocked && setChosenRes(opt.res)}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                        selected
                          ? 'bg-cyan-500/20 text-cyan-200'
                          : unlocked
                            ? 'text-slate-200 hover:bg-white/10 cursor-pointer'
                            : 'text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                            selected
                              ? 'border-cyan-300 bg-cyan-400/25 shadow-[0_0_8px_rgba(34,211,238,0.8)]'
                              : 'border-slate-500'
                          }`}
                        >
                          {selected && <span className="w-2 h-2 rounded-full bg-cyan-300" />}
                        </span>
                        <span>{opt.label}</span>
                      </span>
                      <span className="flex items-center gap-1 font-mono-nums">
                        {!unlocked && <Lock className="w-3 h-3 text-slate-500" />}
                        <span>{opt.sizeLabel}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Circular Export Progress Ring */}
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  <defs>
                    <linearGradient id="exportRingGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#6ee7b7" />
                      <stop offset="50%" stopColor="#22d3ee" />
                      <stop offset="100%" stopColor="#38bdf8" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="60"
                    cy="60"
                    r={ringRadius}
                    fill="rgba(15,23,42,0.7)"
                    stroke="rgba(148,163,184,0.22)"
                    strokeWidth="9"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#exportRingGrad)"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-75"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] font-bold text-slate-200">
                    {exportPct >= 100 ? 'تم التصدير' : 'جاري التصدير...'}
                  </span>
                  <span className="text-xl font-mono-nums font-black text-white">
                    {exportPct}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className={`fixed inset-0 z-30 flex flex-col items-center justify-center pt-20 pb-4 px-3 md:px-6 pointer-events-auto overflow-y-auto transition-colors ${
        phase === 'result' ? 'bg-slate-950/50' : 'bg-slate-950/60'
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="صناعة الفيديو - اختيار الفكرة"
        className="w-full max-w-4xl flex flex-col items-center gap-3.5 my-auto"
      >
        {phase === 'pick' && (
          <>
            {/* Top Title + Close Button */}
            <div className="w-full relative flex items-center justify-center">
              <h2 className="text-lg sm:text-xl md:text-2xl font-black text-amber-200 tracking-tight drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)] text-center">
                صناعة الفيديو - الخطوة 1: اختيار الفكرة
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق استوديو الإنتاج"
                className="absolute left-0 w-9 h-9 rounded-xl bg-gradient-to-b from-white to-slate-100 hover:from-red-50 hover:to-red-100 border-b-4 border-slate-300 text-slate-700 hover:text-red-600 flex items-center justify-center shadow-lg cursor-pointer transition-transform active:translate-y-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Alerts (only when bottleneck or storage full) */}
            {(storageFull || metrics.bottleneckNoteAr) && (
              <div className="w-full flex flex-col gap-2">
                {storageFull && (
                  <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 rounded-2xl bg-red-950/85 border border-red-400/70 text-xs text-red-100 shadow-lg">
                    <div className="flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-red-300 shrink-0" />
                      <span className="font-bold">
                        مساحة التخزين ممتلئة ({state.videos.length}/{metrics.maxVideosStored})! قم بترقية القرص أو أرشفة أقدم فيديو.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onFreeStorageSpace}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-b from-red-400 to-red-600 border-b-4 border-red-800 text-white font-black text-[11px] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>أرشفة أقدم فيديو</span>
                    </button>
                  </div>
                )}

                {metrics.bottleneckNoteAr && (
                  <div className="flex items-center justify-between gap-2 px-4 py-2 rounded-2xl bg-amber-950/80 border border-amber-400/60 text-xs text-amber-100 shadow-md">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                      <span>{metrics.bottleneckNoteAr}</span>
                    </div>
                    <span className="text-[11px] font-mono-nums text-amber-200/90 shrink-0">
                      مخاطرة {metrics.crashRiskPercent}%
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* 3 Idea Cards Row (Selected = Dark Purple + White Glowing Border, Others = White Pillowy) */}
            <div className="w-full relative flex items-center gap-2">
              {totalPages > 1 && (
                <button
                  type="button"
                  onClick={() => setPageIdx((p) => (p - 1 + totalPages) % totalPages)}
                  aria-label="الأفكار السابقة"
                  className="hidden sm:flex w-9 h-9 rounded-full bg-white/90 hover:bg-white border-b-4 border-slate-300 text-slate-800 items-center justify-center shadow-lg shrink-0 cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}

              <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {visibleTopics.map((topic) => {
                  const selected = topic.id === baseSelectedTopic.id;
                  const trendPct = getTopicTrendPct(topic);
                  const compPct = getTopicCompetitionPct(topic);
                  const Icon = getTopicIcon(topic);
                  const highTrend = trendPct >= 65;

                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setSelectedTopicId(topic.id)}
                      className={`group text-right rounded-3xl overflow-hidden transition-all cursor-pointer flex flex-col ${
                        selected
                          ? 'bg-gradient-to-b from-[#3b2063] via-[#2b1749] to-[#1e1035] border-[3px] border-white text-white shadow-[0_0_26px_rgba(168,85,247,0.55),0_14px_28px_rgba(15,23,42,0.45)] -translate-y-0.5'
                          : 'bg-gradient-to-b from-white to-slate-100 border-2 border-white/90 text-slate-900 shadow-[0_12px_26px_rgba(15,23,42,0.35)] hover:-translate-y-0.5'
                      }`}
                    >
                      {/* Top Artwork */}
                      <div className="relative w-full h-28 sm:h-32 overflow-hidden bg-slate-900">
                        <TopicBannerArt topic={topic} />
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-slate-950/65 text-[10px] font-bold text-white border border-white/20">
                          {topic.categoryAr}
                        </span>
                      </div>

                      {/* Overlapping Icon Badge */}
                      <div className="relative z-10 -mt-5 mx-auto w-10 h-10 rounded-xl bg-white border border-slate-200 shadow-md flex items-center justify-center text-slate-800">
                        <Icon className="w-5 h-5" />
                      </div>

                      {/* Title & Trend/Competition Bars */}
                      <div className="px-4 pt-2 pb-4 flex-1 flex flex-col justify-between gap-3">
                        <div
                          className={`text-sm md:text-[15px] font-black text-center leading-snug line-clamp-2 min-h-[2.5rem] flex items-center justify-center ${
                            selected ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {topic.titleAr}
                        </div>

                        <div className="space-y-2 text-xs font-bold">
                          {/* Trend Bar */}
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-14 shrink-0 ${
                                selected ? 'text-slate-200' : 'text-slate-600'
                              }`}
                            >
                              الترند
                            </span>
                            <div
                              className={`flex-1 h-2.5 rounded-full overflow-hidden ${
                                selected ? 'bg-white/20' : 'bg-slate-200'
                              }`}
                            >
                              <div
                                className={`h-full rounded-full ${
                                  highTrend
                                    ? 'bg-gradient-to-r from-emerald-400 to-green-500'
                                    : 'bg-gradient-to-r from-amber-300 to-amber-500'
                                }`}
                                style={{ width: `${trendPct}%` }}
                              />
                            </div>
                            <span
                              dir="ltr"
                              className={`w-9 text-left font-mono-nums font-black ${
                                selected ? 'text-white' : 'text-slate-800'
                              }`}
                            >
                              {trendPct}%
                            </span>
                          </div>

                          {/* Competition Bar */}
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-14 shrink-0 ${
                                selected ? 'text-slate-200' : 'text-slate-600'
                              }`}
                            >
                              المنافسة
                            </span>
                            <div
                              className={`flex-1 h-2.5 rounded-full overflow-hidden ${
                                selected ? 'bg-white/20' : 'bg-slate-200'
                              }`}
                            >
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-rose-400 to-red-500"
                                style={{ width: `${compPct}%` }}
                              />
                            </div>
                            <span
                              dir="ltr"
                              className={`w-9 text-left font-mono-nums font-black ${
                                selected ? 'text-white' : 'text-slate-800'
                              }`}
                            >
                              {compPct}%
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <button
                  type="button"
                  onClick={() => setPageIdx((p) => (p + 1) % totalPages)}
                  aria-label="الأفكار التالية"
                  className="hidden sm:flex w-9 h-9 rounded-full bg-white/90 hover:bg-white border-b-4 border-slate-300 text-slate-800 items-center justify-center shadow-lg shrink-0 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Mobile Page Controls */}
            {totalPages > 1 && (
              <div className="flex sm:hidden items-center gap-3 text-xs text-white font-bold">
                <button
                  type="button"
                  onClick={() => setPageIdx((p) => (p - 1 + totalPages) % totalPages)}
                  className="px-3 py-1 rounded-full bg-slate-900/80 border border-white/25 cursor-pointer"
                >
                  السابق
                </button>
                <span className="font-mono-nums">
                  {safePage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPageIdx((p) => (p + 1) % totalPages)}
                  className="px-3 py-1 rounded-full bg-slate-900/80 border border-white/25 cursor-pointer"
                >
                  التالي
                </button>
              </div>
            )}

            {/* Category Pill Bar */}
            <div className="inline-flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-900/75 border border-white/25 shadow-xl">
              {CATEGORY_PILLS.map((cat) => {
                const Icon = cat.icon;
                const active = activeFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectFilter(cat.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'bg-slate-800/70 text-white border border-white/30 hover:bg-slate-700/85'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{cat.labelAr}</span>
                  </button>
                );
              })}
            </div>

            {/* Duration 3-Way White Pillowy Toggle */}
            <div className="inline-flex items-center p-1 rounded-2xl bg-gradient-to-b from-white to-slate-100 border-b-4 border-slate-300 shadow-[0_8px_20px_rgba(15,23,42,0.3)]">
              {DURATION_OPTIONS.map((opt) => {
                const active = durationOpt === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDurationOpt(opt.id)}
                    className={`px-6 sm:px-8 py-1.5 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                      active
                        ? 'bg-slate-700 text-white shadow-inner'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    {opt.labelAr}
                  </button>
                );
              })}
            </div>

            {/* Compact Live Hardware Readiness Info Line */}
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-bold text-slate-200 bg-slate-950/60 px-4 py-1.5 rounded-full border border-white/15">
              <span>الدقة: {metrics.maxResolution}</span>
              <span>·</span>
              <span>الرام: {formatRamLabel(metrics.totalRamMB)}</span>
              <span>·</span>
              <span>المونتاج: {editDuration.toFixed(1)} ث</span>
              <span>·</span>
              <span>
                التخزين: {state.videos.length}/{metrics.maxVideosStored}
              </span>
            </div>

            {/* Primary Purple 3D Beveled Record Button */}
            <button
              type="button"
              disabled={storageFull}
              onClick={handleStartProduction}
              className="inline-flex items-center justify-center gap-3 px-12 py-3.5 rounded-2xl bg-gradient-to-b from-fuchsia-400 via-purple-500 to-violet-600 hover:brightness-105 disabled:from-slate-600 disabled:to-slate-700 disabled:border-slate-900 disabled:opacity-60 border-b-[5px] border-purple-900 shadow-[0_12px_28px_rgba(147,51,234,0.5)] text-white text-base sm:text-lg font-black cursor-pointer disabled:cursor-not-allowed transition-transform active:translate-y-0.5"
            >
              <Mic className="w-5 h-5" />
              <span>ابدأ التسجيل</span>
            </button>
          </>
        )}

        {/* Published Video Result Summary */}
        {phase === 'result' && resultVideo && (
          <div className="w-full max-w-2xl rounded-3xl bg-gradient-to-b from-white to-slate-100 border-b-4 border-slate-300 shadow-[0_20px_50px_rgba(15,23,42,0.45)] p-6 space-y-5 text-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-mono-nums font-black">
                    {resultVideo.resolution}
                  </span>
                  {resultVideo.wasViral && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-black">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>فيديو رائج!</span>
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-black text-slate-900">{resultVideo.titleAr}</h3>
                <div className="text-xs font-bold text-slate-600 mt-0.5">
                  تقييم جودة الإنتاج: {resultVideo.qualityScore}/100
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 mb-1">
                  <TrendingUp className="w-3.5 h-3.5 text-sky-500" />
                  <span>المشاهدات</span>
                </div>
                <div className="text-lg font-mono-nums font-black text-slate-900">
                  {formatCompactArabicNumber(resultVideo.views)}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 mb-1">
                  <Heart className="w-3.5 h-3.5 text-rose-500" />
                  <span>الإعجابات</span>
                </div>
                <div className="text-lg font-mono-nums font-black text-slate-900">
                  {formatCompactArabicNumber(resultVideo.likes)}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 mb-1">
                  <Users className="w-3.5 h-3.5 text-amber-500" />
                  <span>مشتركون جدد</span>
                </div>
                <div className="text-lg font-mono-nums font-black text-amber-600">
                  +{formatCompactArabicNumber(resultVideo.subsGained)}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 mb-1">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
                  <span>الأرباح</span>
                </div>
                <div className="text-lg font-mono-nums font-black text-emerald-600">
                  +${resultVideo.revenue.toLocaleString('en-US')}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPhase('pick')}
                className="px-5 py-2.5 rounded-2xl bg-gradient-to-b from-sky-300 via-sky-400 to-sky-500 hover:brightness-105 border-b-4 border-sky-700 text-slate-950 text-xs font-black cursor-pointer active:translate-y-0.5"
              >
                تصوير فيديو آخر
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 hover:brightness-105 border-b-4 border-amber-700 text-slate-950 text-xs font-black cursor-pointer active:translate-y-0.5"
              >
                العودة للاستوديو
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
