import { useState } from 'react';
import { Compass, Mountain, Waves, Landmark } from 'lucide-react';
import type { Municipality } from '../types/database';

interface MunicipalityArtworkProps {
  municipality: Municipality;
  aspectClass?: string;
}

export function MunicipalityArtwork({
  municipality,
  aspectClass = 'aspect-[4/3]',
}: MunicipalityArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const hasPhoto = Boolean(municipality.image) && !imgFailed;

  const themeMap = {
    coastal: {
      gradient: 'from-sky-900 via-teal-800 to-cyan-700',
      stroke: '#bae6fd',
      Icon: Waves,
    },
    upland: {
      gradient: 'from-emerald-900 via-teal-800 to-green-700',
      stroke: '#a7f3d0',
      Icon: Mountain,
    },
    heritage: {
      gradient: 'from-slate-800 via-sky-900 to-teal-800',
      stroke: '#cbd5e1',
      Icon: Landmark,
    },
    island: {
      gradient: 'from-cyan-900 via-teal-700 to-sky-700',
      stroke: '#99f6e4',
      Icon: Compass,
    },
  };

  const theme = themeMap[municipality.visual_theme];
  const ZoneIcon = theme.Icon;

  if (hasPhoto) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 ${aspectClass}`}>
        <img
          src={municipality.image}
          alt={`${municipality.municipality_name}, Antique Province`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/15 to-transparent"
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 text-white">
          <span className="text-xs font-medium tracking-wide text-slate-100">
            {municipality.district_zone}
          </span>
          {municipality.is_capital && (
            <span className="text-xs font-semibold text-teal-200">
              Provincial Capital
            </span>
          )}
        </div>
      </div>
    );
  }

  // Bespoke topographic coastal/upland artwork for municipalities without a dedicated photo slot
  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${theme.gradient} ${aspectClass}`}
    >
      <svg
        viewBox="0 0 400 300"
        className="absolute inset-0 h-full w-full opacity-25"
        aria-hidden="true"
        preserveAspectRatio="none"
      >
        {municipality.visual_theme === 'upland' ? (
          <>
            <path
              d="M0 240 L85 135 L155 190 L245 95 L335 170 L400 120 L400 300 L0 300 Z"
              fill="none"
              stroke={theme.stroke}
              strokeWidth="1.5"
            />
            <path
              d="M0 270 L110 175 L195 225 L295 140 L400 205"
              fill="none"
              stroke={theme.stroke}
              strokeWidth="1.2"
            />
          </>
        ) : (
          <>
            <path
              d="M0 170 Q 100 130 200 170 T 400 165"
              fill="none"
              stroke={theme.stroke}
              strokeWidth="1.4"
            />
            <path
              d="M0 205 Q 100 165 200 205 T 400 200"
              fill="none"
              stroke={theme.stroke}
              strokeWidth="1.2"
            />
            <path
              d="M0 240 Q 100 205 200 240 T 400 235"
              fill="none"
              stroke={theme.stroke}
              strokeWidth="1"
            />
          </>
        )}
      </svg>

      <div className="relative flex h-full flex-col justify-between p-5 text-white">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono text-white/80 tabular-nums">
            {municipality.municipality_id}
          </span>
          <ZoneIcon className="h-5 w-5 text-teal-200" aria-hidden="true" />
        </div>

        <div>
          <p className="text-xs font-medium text-teal-100">
            {municipality.district_zone}
          </p>
          <p className="mt-1 font-display text-xl font-bold tracking-tight text-white">
            {municipality.municipality_name}
          </p>
        </div>
      </div>
    </div>
  );
}
