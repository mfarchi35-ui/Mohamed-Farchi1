import { useState } from 'react';
import {
  Award,
  Check,
  FastForward,
  LogOut,
  Play,
  RotateCcw,
  Settings,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MILESTONES } from '../data/catalog';
import { formatCompactArabicNumber } from '../game/economy';
import type { GameState } from '../types/game';

interface TitleScreenProps {
  hasSavedGame: boolean;
  savedState: GameState | null;
  initialChannelName: string;
  muted: boolean;
  onToggleMute: () => void;
  onClearSave: () => void;
  onStartNew: (channelName: string) => void;
  onContinue: () => void;
}

type TitleModal = 'none' | 'new_game' | 'settings' | 'achievements' | 'exit';

const HERO_ARTWORK_URL = '/assets/aistudio/Gemini_Generated_Image_evlz6wevlz6wevlz_747c9ad3.jpg';

export function TitleScreen({
  hasSavedGame,
  savedState,
  initialChannelName,
  muted,
  onToggleMute,
  onClearSave,
  onStartNew,
  onContinue,
}: TitleScreenProps) {
  const [channelName, setChannelName] = useState(initialChannelName || 'استوديو الإبداع');
  const [activeModal, setActiveModal] = useState<TitleModal>('none');
  const [artworkFailed, setArtworkFailed] = useState(false);
  const [studioShowcase, setStudioShowcase] = useState(false);

  const currentSubs = savedState?.subscribers ?? 0;

  const handlePrimaryPlay = () => {
    if (hasSavedGame) {
      setActiveModal('new_game');
    } else {
      onStartNew(channelName.trim() || 'استوديو الإبداع');
    }
  };

  if (studioShowcase) {
    return (
      <div className="fixed inset-0 z-30 pointer-events-none flex items-start justify-end p-6">
        <button
          type="button"
          onClick={() => setStudioShowcase(false)}
          className="pointer-events-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-slate-900/75 hover:bg-slate-800/90 backdrop-blur-md border border-white/25 text-slate-100 text-sm font-bold shadow-xl transition-all cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-cyan-400" />
          <span>العودة للقائمة الرئيسية</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-30 overflow-hidden select-none"
      style={{
        background: artworkFailed
          ? 'linear-gradient(90deg, rgba(10,16,34,0.25) 0%, rgba(10,16,34,0.78) 68%, rgba(10,16,34,0.94) 100%)'
          : 'radial-gradient(circle at 38% 48%, #151e37 0%, #0d1324 58%, #080d1a 100%)',
      }}
    >
      <h1 className="sr-only">حياة يوتيوبر — محاكي استوديو 3D</h1>

      {/* Reference Artwork Layer — anchored physically left (dir="ltr"), masked cleanly before the right menu zone */}
      {!artworkFailed && (
        <div
          dir="ltr"
          className="absolute inset-0 flex items-start md:items-center justify-center md:justify-start pointer-events-none"
        >
          <div
            className="relative w-[132%] sm:w-[115%] md:w-auto md:h-full max-h-[62vh] md:max-h-none aspect-[1376/768] shrink-0 translate-x-[10%] md:translate-x-0"
            style={{
              maskImage:
                'linear-gradient(90deg, transparent 0%, black 3%, black 63.5%, transparent 69.5%)',
              WebkitMaskImage:
                'linear-gradient(90deg, transparent 0%, black 3%, black 63.5%, transparent 69.5%)',
            }}
          >
            <img
              src={HERO_ARTWORK_URL}
              alt="حياة يوتيوبر — مشهد الاستوديو ثلاثي الأبعاد"
              onError={() => setArtworkFailed(true)}
              className="w-full h-full object-cover"
              style={{
                maskImage:
                  'linear-gradient(180deg, transparent 0%, black 3%, black 94%, transparent 100%)',
                WebkitMaskImage:
                  'linear-gradient(180deg, transparent 0%, black 3%, black 94%, transparent 100%)',
              }}
            />
          </div>
        </div>
      )}

      {/* Emergency fallback title when artwork cannot load */}
      {artworkFailed && (
        <div className="absolute top-10 inset-x-0 flex flex-col items-center pointer-events-none px-6 text-center">
          <div className="text-4xl md:text-6xl font-extrabold bg-gradient-to-b from-cyan-300 via-purple-400 to-amber-400 bg-clip-text text-transparent drop-shadow-[0_6px_24px_rgba(56,189,248,0.4)]">
            حياة يوتيوبر
          </div>
        </div>
      )}

      {/* Physical Right-aligned Frosted Glass Capsule Menu (mirrors reference layout) */}
      <nav
        aria-label="القائمة الرئيسية"
        className="relative z-10 h-full w-full md:h-auto md:w-auto md:absolute md:right-8 lg:right-14 md:top-[56%] md:-translate-y-1/2 flex flex-col items-center justify-end md:justify-center px-6 pb-7 md:p-0 pointer-events-none"
      >
        <div className="w-full max-w-[310px] md:w-[320px] lg:w-[340px] flex flex-col gap-3 md:gap-4 pointer-events-auto">
          {/* 1. ابدأ اللعب */}
          <button
            type="button"
            data-start={!hasSavedGame ? 'true' : undefined}
            onClick={handlePrimaryPlay}
            className="group relative w-full h-[54px] md:h-[62px] px-6 rounded-full flex items-center justify-between gap-4 border border-white/40 bg-gradient-to-b from-slate-200/30 via-slate-400/20 to-slate-600/30 hover:from-slate-100/38 hover:to-slate-500/40 backdrop-blur-md shadow-[0_10px_28px_rgba(2,6,23,0.55),inset_0_1px_1px_rgba(255,255,255,0.45)] hover:-translate-x-1 hover:border-cyan-300/75 transition-all duration-200 cursor-pointer"
          >
            <span className="flex items-center justify-center w-9 h-9 rounded-full bg-sky-500/20 text-sky-400 group-hover:scale-110 transition-transform shrink-0">
              <Play className="w-6 h-6 fill-current drop-shadow-[0_0_10px_rgba(56,189,248,0.65)]" />
            </span>
            <span className="flex-1 text-center text-lg md:text-xl font-extrabold text-white tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] whitespace-nowrap">
              ابدأ اللعب
            </span>
            <span className="w-6 shrink-0" aria-hidden="true" />
          </button>

          {/* 2. متابعة */}
          <button
            type="button"
            data-start={hasSavedGame ? 'true' : undefined}
            disabled={!hasSavedGame}
            onClick={onContinue}
            title={hasSavedGame ? `متابعة قناة ${savedState?.channelName ?? ''}` : 'لا يوجد حفظ سابق بعد'}
            className={`group relative w-full h-[54px] md:h-[62px] px-6 rounded-full flex items-center justify-between gap-4 border backdrop-blur-md shadow-[0_10px_28px_rgba(2,6,23,0.55),inset_0_1px_1px_rgba(255,255,255,0.4)] transition-all duration-200 ${
              hasSavedGame
                ? 'border-white/35 bg-gradient-to-b from-slate-200/28 via-slate-400/18 to-slate-600/28 hover:from-slate-100/36 hover:to-slate-500/38 hover:-translate-x-1 hover:border-cyan-300/70 cursor-pointer'
                : 'border-white/20 bg-slate-600/25 opacity-60 cursor-not-allowed'
            }`}
          >
            <span className="flex items-center justify-center w-9 h-9 rounded-full bg-cyan-500/20 text-cyan-300 group-hover:scale-110 transition-transform shrink-0">
              <FastForward className="w-6 h-6 fill-current drop-shadow-[0_0_10px_rgba(34,211,238,0.6)]" />
            </span>
            <span className="flex-1 text-center text-lg md:text-xl font-extrabold text-white tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] whitespace-nowrap">
              متابعة
            </span>
            <span className="w-6 shrink-0" aria-hidden="true" />
          </button>

          {/* 3. الإعدادات */}
          <button
            type="button"
            onClick={() => setActiveModal('settings')}
            className="group relative w-full h-[54px] md:h-[62px] px-6 rounded-full flex items-center justify-between gap-4 border border-white/35 bg-gradient-to-b from-slate-200/28 via-slate-400/18 to-slate-600/28 hover:from-slate-100/36 hover:to-slate-500/38 backdrop-blur-md shadow-[0_10px_28px_rgba(2,6,23,0.55),inset_0_1px_1px_rgba(255,255,255,0.4)] hover:-translate-x-1 hover:border-sky-300/70 transition-all duration-200 cursor-pointer"
          >
            <span className="flex items-center justify-center w-9 h-9 rounded-full bg-blue-500/20 text-sky-400 group-hover:rotate-45 transition-transform duration-300 shrink-0">
              <Settings className="w-6 h-6 drop-shadow-[0_0_10px_rgba(56,189,248,0.6)]" />
            </span>
            <span className="flex-1 text-center text-lg md:text-xl font-extrabold text-white tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] whitespace-nowrap">
              الإعدادات
            </span>
            <span className="w-6 shrink-0" aria-hidden="true" />
          </button>

          {/* 4. الإنجازات */}
          <button
            type="button"
            onClick={() => setActiveModal('achievements')}
            className="group relative w-full h-[54px] md:h-[62px] px-6 rounded-full flex items-center justify-between gap-4 border border-white/35 bg-gradient-to-b from-slate-200/28 via-slate-400/18 to-slate-600/28 hover:from-slate-100/36 hover:to-slate-500/38 backdrop-blur-md shadow-[0_10px_28px_rgba(2,6,23,0.55),inset_0_1px_1px_rgba(255,255,255,0.4)] hover:-translate-x-1 hover:border-amber-300/70 transition-all duration-200 cursor-pointer"
          >
            <span className="flex items-center justify-center w-9 h-9 rounded-full bg-amber-500/20 text-amber-400 group-hover:scale-110 transition-transform shrink-0">
              <Trophy className="w-6 h-6 drop-shadow-[0_0_10px_rgba(251,191,36,0.6)]" />
            </span>
            <span className="flex-1 text-center text-lg md:text-xl font-extrabold text-white tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] whitespace-nowrap">
              الإنجازات
            </span>
            <span className="w-6 shrink-0" aria-hidden="true" />
          </button>

          {/* 5. خروج */}
          <button
            type="button"
            onClick={() => setActiveModal('exit')}
            className="group relative w-full h-[54px] md:h-[62px] px-6 rounded-full flex items-center justify-between gap-4 border border-white/35 bg-gradient-to-b from-slate-200/28 via-slate-400/18 to-slate-600/28 hover:from-rose-900/35 hover:to-slate-600/40 backdrop-blur-md shadow-[0_10px_28px_rgba(2,6,23,0.55),inset_0_1px_1px_rgba(255,255,255,0.4)] hover:-translate-x-1 hover:border-rose-400/70 transition-all duration-200 cursor-pointer"
          >
            <span className="flex items-center justify-center w-9 h-9 rounded-full bg-rose-500/20 text-rose-400 group-hover:scale-110 transition-transform shrink-0">
              <LogOut className="w-6 h-6 drop-shadow-[0_0_10px_rgba(244,63,94,0.6)]" />
            </span>
            <span className="flex-1 text-center text-lg md:text-xl font-extrabold text-white tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] whitespace-nowrap">
              خروج
            </span>
            <span className="w-6 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </nav>

      {/* Modal 1: Start New Career Confirmation + Channel Name */}
      {activeModal === 'new_game' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="بدء مسيرة جديدة"
            className="w-full max-w-md rounded-2xl bg-slate-900/95 border border-white/20 p-6 text-slate-100 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-white">بدء مسيرة يوتيوبر جديدة</h2>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              سيبدأ التحدي من جديد بجهاز مكتبي قديم وميزانية ابتدائية، وسيحل الحفظ الجديد محل المسيرة الحالية.
            </p>
            <div>
              <label htmlFor="new-channel-input" className="block text-xs font-bold text-slate-300 mb-1.5">
                اسم قناتك الجديدة
              </label>
              <input
                id="new-channel-input"
                type="text"
                maxLength={28}
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    onStartNew(channelName.trim() || 'استوديو الإبداع');
                  }
                }}
                placeholder="اكتب اسم القناة..."
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onStartNew(channelName.trim() || 'استوديو الإبداع')}
                className="flex-1 py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-sm cursor-pointer"
              >
                ابدأ المسيرة الآن
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Settings (Channel Name, Sound Toggle, Controls, Clear Save) */}
      {activeModal === 'settings' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إعدادات اللعبة"
            className="w-full max-w-md rounded-2xl bg-slate-900/95 border border-white/20 p-6 text-slate-100 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-sky-400" />
                <h2 className="text-lg font-extrabold text-white">الإعدادات</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                aria-label="إغلاق الإعدادات"
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="settings-channel-input" className="block text-xs font-bold text-slate-300 mb-1.5">
                  اسم القناة الافتراضي
                </label>
                <input
                  id="settings-channel-input"
                  type="text"
                  maxLength={28}
                  value={channelName}
                  onChange={(e) => setChannelName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <div className="flex items-center gap-2.5">
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-emerald-400" />
                  )}
                  <span className="text-sm font-bold text-slate-200">المؤثرات الصوتية</span>
                </div>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    muted
                      ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  }`}
                >
                  {muted ? 'مكتوم' : 'مفعّل'}
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5 text-xs text-slate-300">
                <div className="font-bold text-slate-200 mb-1">أزرار التحكم باللعب</div>
                <div>الحركة داخل الغرفة: WASD أو الأسهم</div>
                <div>ترقية أي قطعة: انقر على القطعة فوق المكتب</div>
                <div>فتح طرد التوصيل: اقترب واضغط E</div>
                <div>إيقاف مؤقت: Esc أو P</div>
              </div>

              {hasSavedGame && (
                <button
                  type="button"
                  onClick={() => {
                    onClearSave();
                    setActiveModal('none');
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-700/60 text-rose-200 text-xs font-bold cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف الحفظ الحالي ({savedState?.channelName})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Achievements / Milestones Preview */}
      {activeModal === 'achievements' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="الإنجازات والدروع"
            className="w-full max-w-lg max-h-[84vh] flex flex-col rounded-2xl bg-slate-900/95 border border-white/20 text-slate-100 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="text-lg font-extrabold text-white">الدروع والإنجازات</h2>
                  <div className="text-xs text-slate-400">
                    المشتركون الحاليون: {formatCompactArabicNumber(currentSubs)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                aria-label="إغلاق الإنجازات"
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {MILESTONES.map((m) => {
                const reached = currentSubs >= m.subs;
                return (
                  <div
                    key={m.subs}
                    className={`flex items-center justify-between gap-3 p-4 rounded-xl border ${
                      reached
                        ? 'bg-emerald-950/35 border-emerald-600/60'
                        : 'bg-slate-950/70 border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-100">{m.titleAr}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{m.rewardNoteAr}</div>
                    </div>
                    <div className="shrink-0 text-xs font-bold">
                      {reached ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Check className="w-4 h-4" />
                          <span>مكتمل</span>
                        </span>
                      ) : (
                        <span className="font-mono-nums text-slate-400">
                          {formatCompactArabicNumber(currentSubs)} / {formatCompactArabicNumber(m.subs)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Exit / Ambient 3D Studio View */}
      {activeModal === 'exit' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="الخروج من القائمة"
            className="w-full max-w-sm rounded-2xl bg-slate-900/95 border border-white/20 p-6 text-center text-slate-100 shadow-2xl space-y-4"
          >
            <h2 className="text-lg font-extrabold text-white">هل تريد مغادرة القائمة؟</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              تقدمك محفوظ تلقائياً في المتصفح. يمكنك معاينة الاستوديو ثلاثي الأبعاد بحرية أو العودة للقائمة.
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setActiveModal('none');
                  setStudioShowcase(true);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm cursor-pointer"
              >
                إخفاء القائمة ومعاينة الاستوديو 3D
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                البقاء في القائمة الرئيسية
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
