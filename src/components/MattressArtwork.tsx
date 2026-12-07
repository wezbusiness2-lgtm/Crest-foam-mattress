import React from 'react';

export function CrestFoamCrossSectionVisual() {
  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <p className="text-xs font-medium text-sky-700">Production Asset Architecture</p>
          <h3 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
            Crest Foam Multi-Layer Orthopedic Core
          </h3>
        </div>
        <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
          VIP 1–10 Backed
        </span>
      </div>

      {/* Layered Mattress Isometric Cross-Section */}
      <div className="my-6 flex items-center justify-center">
        <svg
          viewBox="0 0 540 310"
          className="h-auto w-full max-w-[500px]"
          role="img"
          aria-label="Crest Foam Mattress four-layer orthopedic foam cross-section diagram"
        >
          <defs>
            <linearGradient id="crestTopSurface" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#F1F5F9" />
            </linearGradient>
            <linearGradient id="crestGelLayer" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#0369A1" />
            </linearGradient>
            <linearGradient id="crestOrthoCore" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </linearGradient>
            <linearGradient id="crestBaseSlate" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <pattern id="quiltedGrid" width="24" height="16" patternUnits="userSpaceOnUse">
              <path
                d="M 12 0 L 24 8 L 12 16 L 0 8 Z"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="0.7"
              />
            </pattern>
          </defs>

          {/* Soft floor shadow */}
          <ellipse cx="270" cy="272" rx="205" ry="22" fill="#E2E8F0" opacity="0.65" />

          {/* Layer 4: High-Density Structural Base */}
          <g transform="translate(0, 12)">
            <polygon
              points="70,210 270,256 470,210 470,238 270,284 70,238"
              fill="url(#crestBaseSlate)"
            />
            <polygon
              points="70,210 270,164 470,210 270,256"
              fill="#334155"
            />
          </g>

          {/* Layer 3: High-Resilience Ortho Foam Core */}
          <g transform="translate(0, -14)">
            <polygon
              points="70,178 270,224 470,178 470,214 270,260 70,214"
              fill="url(#crestOrthoCore)"
              stroke="#94A3B8"
              strokeWidth="1"
            />
            <polygon
              points="70,178 270,132 470,178 270,224"
              fill="#F8FAFC"
              stroke="#CBD5E1"
              strokeWidth="1"
            />
            {/* Airflow ventilation channels */}
            <circle cx="135" cy="206" r="4" fill="#64748B" />
            <circle cx="170" cy="214" r="4" fill="#64748B" />
            <circle cx="205" cy="222" r="4" fill="#64748B" />
            <circle cx="240" cy="230" r="4" fill="#64748B" />
            <circle cx="305" cy="230" r="4" fill="#64748B" />
            <circle cx="340" cy="222" r="4" fill="#64748B" />
            <circle cx="375" cy="214" r="4" fill="#64748B" />
            <circle cx="410" cy="206" r="4" fill="#64748B" />
          </g>

          {/* Layer 2: Cooling Gel Viscoelastic Memory Foam */}
          <g transform="translate(0, -34)">
            <polygon
              points="70,145 270,191 470,145 470,167 270,213 70,167"
              fill="url(#crestGelLayer)"
            />
            <polygon
              points="70,145 270,99 470,145 270,191"
              fill="#38BDF8"
            />
          </g>

          {/* Layer 1: Quilted Crest Top Knit Cover */}
          <g transform="translate(0, -52)">
            <polygon
              points="70,112 270,158 470,112 470,130 270,176 70,130"
              fill="#E2E8F0"
              stroke="#CBD5E1"
              strokeWidth="1"
            />
            <polygon
              points="70,112 270,66 470,112 270,158"
              fill="url(#crestTopSurface)"
              stroke="#CBD5E1"
              strokeWidth="1.2"
            />
            <polygon
              points="70,112 270,66 470,112 270,158"
              fill="url(#quiltedGrid)"
              opacity="0.7"
            />
            {/* Crest Foam woven ribbon badge */}
            <polygon
              points="356,142 406,130 406,144 356,156"
              fill="#0284C7"
            />
            <text
              x="381"
              y="146"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="7.5"
              fontWeight="700"
              transform="skewY(-13)"
            >
              CREST FOAM
            </text>
          </g>

          {/* Technical Callout Lines */}
          <g fontFamily="DM Sans, sans-serif" fontSize="11" fill="#334155">
            <line x1="474" y1="68" x2="500" y2="68" stroke="#94A3B8" strokeWidth="1" />
            <text x="504" y="72" fontWeight="600" fill="#0F172A">01</text>

            <line x1="474" y1="120" x2="500" y2="120" stroke="#0284C7" strokeWidth="1" />
            <text x="504" y="124" fontWeight="600" fill="#0369A1">02</text>

            <line x1="474" y1="180" x2="500" y2="180" stroke="#94A3B8" strokeWidth="1" />
            <text x="504" y="184" fontWeight="600" fill="#0F172A">03</text>

            <line x1="474" y1="236" x2="500" y2="236" stroke="#1E293B" strokeWidth="1" />
            <text x="504" y="240" fontWeight="600" fill="#0F172A">04</text>
          </g>
        </svg>
      </div>

      {/* 4-Layer Legend */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-slate-100 pt-5 text-xs">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-medium text-slate-800">01. Quilted Tencel Knit</span>
          <span className="font-mono text-slate-500 tabular-nums">Top Cover</span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-medium text-sky-800">02. Cooling Gel Memory</span>
          <span className="font-mono text-slate-500 tabular-nums">35 kg/m³</span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-medium text-slate-800">03. Vented Ortho Core</span>
          <span className="font-mono text-slate-500 tabular-nums">45 kg/m³</span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-medium text-slate-800">04. Reinforced Base</span>
          <span className="font-mono text-slate-500 tabular-nums">50 kg/m³</span>
        </div>
      </div>
    </div>
  );
}

export function MattressTierIcon({ tierNumber }: { tierNumber: number }) {
  const layers = tierNumber <= 3 ? 2 : tierNumber <= 7 ? 3 : 4;
  const accent = tierNumber >= 8 ? '#0F172A' : tierNumber >= 5 ? '#0369A1' : '#0284C7';

  return (
    <svg
      viewBox="0 0 88 52"
      className="h-11 w-18 shrink-0"
      aria-hidden="true"
    >
      {/* Base */}
      <rect x="6" y="34" width="76" height="10" rx="2" fill="#1E293B" />
      {/* Core */}
      <rect x="6" y="23" width="76" height="10" rx="2" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1" />
      {/* Gel band */}
      {layers >= 3 && (
        <rect x="6" y="15" width="76" height="7" rx="1.5" fill={accent} />
      )}
      {/* Top quilt */}
      <rect
        x="6"
        y={layers >= 3 ? '7' : '14'}
        width="76"
        height="7"
        rx="2"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="1"
      />
      {layers === 4 && (
        <rect x="10" y="3" width="68" height="4" rx="1.5" fill="#38BDF8" />
      )}
    </svg>
  );
}
