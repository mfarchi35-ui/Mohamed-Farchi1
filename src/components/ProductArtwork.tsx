import { useEffect, useState } from 'react';
import { getCachedItemThumbnail, requestItemThumbnail } from '../game/thumbRenderer3d';
import type { CatalogItem, SlotType } from '../types/game';

interface ProductArtworkProps {
  item: CatalogItem;
  className?: string;
  variant?: 'light' | 'dark';
}

function EmergencyFallbackSvg({
  category,
  primary,
  accent,
  isLight,
}: {
  category: SlotType;
  primary: string;
  accent: string;
  isLight: boolean;
}) {
  switch (category) {
    case 'cpu':
      return (
        <svg viewBox="0 0 80 80" className="w-16 h-16" aria-hidden="true">
          <rect x="16" y="16" width="48" height="48" rx="6" fill={primary} stroke={accent} strokeWidth="2.5" />
          <rect
            x="26"
            y="26"
            width="28"
            height="28"
            rx="3"
            fill={isLight ? '#1e3a8a' : '#0f172a'}
            stroke={accent}
            strokeWidth="1.5"
          />
          <path
            d="M24 10v6M34 10v6M46 10v6M56 10v6M24 64v6M34 64v6M46 64v6M56 64v6M10 24h6M10 34h6M10 46h6M10 56h6M64 24h6M64 34h6M64 46h6M64 56h6"
            stroke={accent}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 80 80" className="w-16 h-16" aria-hidden="true">
          <polygon points="40,12 64,28 56,64 24,64 16,28" fill={primary} stroke={accent} strokeWidth="2.5" />
          <polygon points="35,34 35,50 49,42" fill={accent} />
        </svg>
      );
  }
}

export function ProductArtwork({ item, className = '', variant = 'dark' }: ProductArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [thumbUrl, setThumbUrl] = useState<string | null>(() => getCachedItemThumbnail(item.id) ?? null);
  const [thumbFailed, setThumbFailed] = useState(false);

  const isLight = variant === 'light';
  const needs3dThumb = !item.image || imgFailed;

  useEffect(() => {
    setImgFailed(false);
  }, [item.id, item.image]);

  useEffect(() => {
    if (!needs3dThumb) return;

    const cached = getCachedItemThumbnail(item.id);
    if (cached) {
      setThumbUrl(cached);
      setThumbFailed(false);
      return;
    }

    const controller = new AbortController();
    setThumbUrl(null);
    setThumbFailed(false);

    void requestItemThumbnail(item, controller.signal).then((url) => {
      if (controller.signal.aborted) return;
      if (url) {
        setThumbUrl(url);
      } else {
        setThumbFailed(true);
      }
    });

    return () => {
      controller.abort();
    };
  }, [item, needs3dThumb]);

  if (item.image && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden ${
          isLight ? 'bg-slate-100 rounded-xl p-1.5 flex items-center justify-center' : 'bg-slate-900'
        } ${className}`}
      >
        <img
          src={item.image}
          alt={item.nameAr}
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover ${isLight ? 'rounded-lg shadow-sm' : ''}`}
        />
      </div>
    );
  }

  if (thumbUrl && !thumbFailed) {
    return (
      <div
        className={`relative overflow-hidden flex items-center justify-center ${
          isLight ? 'bg-white rounded-xl' : 'bg-slate-900'
        } ${className}`}
        style={{
          backgroundImage: isLight
            ? 'radial-gradient(circle at 50% 45%, rgba(219, 234, 254, 0.72), rgba(248, 250, 252, 0.95) 75%)'
            : `radial-gradient(circle at 50% 40%, ${item.visual.accentColor}2e, #0f172a 78%)`,
        }}
      >
        <img
          src={thumbUrl}
          alt={item.nameAr}
          decoding="async"
          onError={() => setThumbFailed(true)}
          className={`w-full h-full object-contain p-1.5 ${
            isLight
              ? 'drop-shadow-[0_10px_14px_rgba(30,58,138,0.18)]'
              : 'drop-shadow-[0_8px_14px_rgba(0,0,0,0.65)]'
          }`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center ${
        isLight
          ? 'bg-slate-50 border border-slate-200/80 rounded-xl'
          : 'bg-slate-900/90 border border-slate-800/80'
      } ${className}`}
      style={{
        backgroundImage: isLight
          ? 'radial-gradient(circle at 50% 35%, rgba(59, 130, 246, 0.10), transparent 70%)'
          : `radial-gradient(circle at 50% 35%, ${item.visual.accentColor}22, transparent 70%)`,
      }}
    >
      {thumbFailed ? (
        <EmergencyFallbackSvg
          category={item.category}
          primary={item.visual.primaryColor}
          accent={item.visual.accentColor}
          isLight={isLight}
        />
      ) : (
        <div
          className={`w-10 h-10 rounded-xl animate-pulse border ${
            isLight ? 'bg-blue-100/70 border-blue-200' : 'bg-slate-800/80 border-slate-700/60'
          }`}
        />
      )}
      <span
        className={`mt-1.5 text-[11px] font-semibold tracking-wide ${
          isLight ? 'text-slate-500' : 'text-slate-400'
        }`}
      >
        {item.brand}
      </span>
    </div>
  );
}
