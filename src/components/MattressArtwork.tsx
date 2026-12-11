import React from 'react';

export interface MattressTheme {
  colorName: string;
  heightLabel: string;
  primary: string;
  secondary: string;
  topSurface: string;
  coreColor: string;
  baseColor: string;
  tintBg: string;
  borderHex: string;
  badgeBg: string;
  badgeText: string;
  hasQuilting: boolean;
  hasVents: boolean;
  hasPillowTop: boolean;
  hasCoils: boolean;
  hasCrown: boolean;
  layers: number;
}

const VIP_MATTRESS_THEMES: Record<string, MattressTheme> = {
  'vip-starter-10k': {
    colorName: 'Sky Mist',
    heightLabel: '3" Topper',
    primary: '#0284C7',
    secondary: '#7DD3FC',
    topSurface: '#F0F9FF',
    coreColor: '#E0F2FE',
    baseColor: '#0C4A6E',
    tintBg: '#F0F9FF',
    borderHex: '#BAE6FD',
    badgeBg: '#E0F2FE',
    badgeText: '#0369A1',
    hasQuilting: false,
    hasVents: false,
    hasPillowTop: false,
    hasCoils: false,
    hasCrown: false,
    layers: 2,
  },
  'vip-1': {
    colorName: 'Cerulean Blue',
    heightLabel: '4" Classic',
    primary: '#0369A1',
    secondary: '#38BDF8',
    topSurface: '#F8FAFC',
    coreColor: '#DBEAFE',
    baseColor: '#1E3A8A',
    tintBg: '#EFF6FF',
    borderHex: '#BFDBFE',
    badgeBg: '#DBEAFE',
    badgeText: '#1D4ED8',
    hasQuilting: false,
    hasVents: true,
    hasPillowTop: false,
    hasCoils: false,
    hasCrown: false,
    layers: 2,
  },
  'vip-2': {
    colorName: 'Teal Lagoon',
    heightLabel: '6" Ortho',
    primary: '#0D9488',
    secondary: '#5EEAD4',
    topSurface: '#F0FDFA',
    coreColor: '#CCFBF1',
    baseColor: '#134E4A',
    tintBg: '#F0FDFA',
    borderHex: '#99F6E4',
    badgeBg: '#CCFBF1',
    badgeText: '#0F766E',
    hasQuilting: true,
    hasVents: true,
    hasPillowTop: false,
    hasCoils: false,
    hasCrown: false,
    layers: 3,
  },
  'vip-3': {
    colorName: 'Emerald Mint',
    heightLabel: '8" EuroTop',
    primary: '#059669',
    secondary: '#6EE7B7',
    topSurface: '#ECFDF5',
    coreColor: '#D1FAE5',
    baseColor: '#064E3B',
    tintBg: '#ECFDF5',
    borderHex: '#A7F3D0',
    badgeBg: '#D1FAE5',
    badgeText: '#047857',
    hasQuilting: true,
    hasVents: true,
    hasPillowTop: true,
    hasCoils: false,
    hasCrown: false,
    layers: 3,
  },
  'vip-4': {
    colorName: 'Indigo Cobalt',
    heightLabel: '10" Memory',
    primary: '#4338CA',
    secondary: '#818CF8',
    topSurface: '#EEF2FF',
    coreColor: '#E0E7FF',
    baseColor: '#1E1B4B',
    tintBg: '#EEF2FF',
    borderHex: '#C7D2FE',
    badgeBg: '#E0E7FF',
    badgeText: '#3730A3',
    hasQuilting: true,
    hasVents: true,
    hasPillowTop: true,
    hasCoils: false,
    hasCrown: false,
    layers: 4,
  },
  'vip-4-plus': {
    colorName: 'Royal Violet',
    heightLabel: '11" Luxe',
    primary: '#7C3AED',
    secondary: '#C4B5FD',
    topSurface: '#F5F3FF',
    coreColor: '#EDE9FE',
    baseColor: '#4C1D95',
    tintBg: '#F5F3FF',
    borderHex: '#DDD6FE',
    badgeBg: '#EDE9FE',
    badgeText: '#6D28D9',
    hasQuilting: true,
    hasVents: true,
    hasPillowTop: true,
    hasCoils: false,
    hasCrown: false,
    layers: 4,
  },
  'vip-5': {
    colorName: 'Amber Saffron',
    heightLabel: '12" Hybrid',
    primary: '#D97706',
    secondary: '#FCD34D',
    topSurface: '#FFFBEB',
    coreColor: '#FEF3C7',
    baseColor: '#78350F',
    tintBg: '#FFFBEB',
    borderHex: '#FDE68A',
    badgeBg: '#FEF3C7',
    badgeText: '#B45309',
    hasQuilting: true,
    hasVents: true,
    hasPillowTop: true,
    hasCoils: true,
    hasCrown: false,
    layers: 4,
  },
  'vip-6': {
    colorName: 'Crimson Rose',
    heightLabel: '13" Exec',
    primary: '#E11D48',
    secondary: '#FDA4AF',
    topSurface: '#FFF1F2',
    coreColor: '#FFE4E6',
    baseColor: '#881337',
    tintBg: '#FFF1F2',
    borderHex: '#FECDD3',
    badgeBg: '#FFE4E6',
    badgeText: '#BE123C',
    hasQuilting: true,
    hasVents: true,
    hasPillowTop: true,
    hasCoils: true,
    hasCrown: false,
    layers: 4,
  },
  'vip-7': {
    colorName: 'Coral Terracotta',
    heightLabel: '14" Resort',
    primary: '#EA580C',
    secondary: '#FDBA74',
    topSurface: '#FFF7ED',
    coreColor: '#FFEDD5',
    baseColor: '#7C2D12',
    tintBg: '#FFF7ED',
    borderHex: '#FED7AA',
    badgeBg: '#FFEDD5',
    badgeText: '#C2410C',
    hasQuilting: true,
    hasVents: true,
    hasPillowTop: true,
    hasCoils: true,
    hasCrown: false,
    layers: 5,
  },
  'vip-8': {
    colorName: 'Magenta Orchid',
    heightLabel: '15" Depot',
    primary: '#C026D3',
    secondary: '#F0ABFC',
    topSurface: '#FDF4FF',
    coreColor: '#FAE8FF',
    baseColor: '#701A75',
    tintBg: '#FDF4FF',
    borderHex: '#F5D0FE',
    badgeBg: '#FAE8FF',
    badgeText: '#A21CAF',
    hasQuilting: true,
    hasVents: true,
    hasPillowTop: true,
    hasCoils: true,
    hasCrown: true,
    layers: 5,
  },
  'vip-9': {
    colorName: 'Sapphire Gold',
    heightLabel: '16" National',
    primary: '#1D4ED8',
    secondary: '#F59E0B',
    topSurface: '#EFF6FF',
    coreColor: '#DBEAFE',
    baseColor: '#0F172A',
    tintBg: '#EFF6FF',
    borderHex: '#93C5FD',
    badgeBg: '#FEF3C7',
    badgeText: '#1E40AF',
    hasQuilting: true,
    hasVents: true,
    hasPillowTop: true,
    hasCoils: true,
    hasCrown: true,
    layers: 5,
  },
  'vip-10': {
    colorName: 'Obsidian Gold',
    heightLabel: '18" Master',
    primary: '#0F172A',
    secondary: '#F59E0B',
    topSurface: '#FFFBEB',
    coreColor: '#FDE68A',
    baseColor: '#020617',
    tintBg: '#F8FAFC',
    borderHex: '#FCD34D',
    badgeBg: '#0F172A',
    badgeText: '#FCD34D',
    hasQuilting: true,
    hasVents: true,
    hasPillowTop: true,
    hasCoils: true,
    hasCrown: true,
    layers: 5,
  },
};

const TIER_NUMBER_FALLBACK: Record<number, string> = {
  0: 'vip-starter-10k',
  1: 'vip-1',
  2: 'vip-2',
  3: 'vip-3',
  4: 'vip-4',
  5: 'vip-5',
  6: 'vip-6',
  7: 'vip-7',
  8: 'vip-8',
  9: 'vip-9',
  10: 'vip-10',
};

export const CREST_MATTRESS_IMAGE_PATH = '/assets/aistudio/IMG-20261211-WA1848_02120c31.jpg';

export interface MattressCardClasses {
  cardBorder: string;
  stripBg: string;
  badgeClasses: string;
  levelText: string;
  buttonBg: string;
  solidPillBg: string;
  photoRing: string;
  photoTintBg: string;
  photoGlazeBg: string;
  photoFilter: string;
}

const VIP_CARD_CLASSES: Record<string, MattressCardClasses> = {
  'vip-starter-10k': {
    cardBorder: 'border-sky-200 hover:border-sky-400',
    stripBg: 'bg-sky-50',
    badgeClasses: 'bg-sky-100 text-sky-800',
    levelText: 'text-sky-700',
    buttonBg: 'bg-sky-600 hover:bg-sky-700',
    solidPillBg: 'bg-sky-600 text-white',
    photoRing: 'ring-sky-300',
    photoTintBg: 'bg-sky-400/55 mix-blend-color',
    photoGlazeBg: 'bg-gradient-to-tr from-sky-500/35 via-sky-200/10 to-transparent',
    photoFilter: 'brightness-105 saturate-110',
  },
  'vip-1': {
    cardBorder: 'border-blue-200 hover:border-blue-400',
    stripBg: 'bg-blue-50',
    badgeClasses: 'bg-blue-100 text-blue-800',
    levelText: 'text-blue-700',
    buttonBg: 'bg-blue-600 hover:bg-blue-700',
    solidPillBg: 'bg-blue-600 text-white',
    photoRing: 'ring-blue-400',
    photoTintBg: 'bg-blue-600/60 mix-blend-color',
    photoGlazeBg: 'bg-gradient-to-tr from-blue-600/35 via-blue-400/10 to-transparent',
    photoFilter: 'saturate-125 contrast-105',
  },
  'vip-2': {
    cardBorder: 'border-teal-200 hover:border-teal-400',
    stripBg: 'bg-teal-50',
    badgeClasses: 'bg-teal-100 text-teal-800',
    levelText: 'text-teal-700',
    buttonBg: 'bg-teal-600 hover:bg-teal-700',
    solidPillBg: 'bg-teal-600 text-white',
    photoRing: 'ring-teal-400',
    photoTintBg: 'bg-teal-500/80 mix-blend-color',
    photoGlazeBg: 'bg-gradient-to-tr from-teal-600/35 via-teal-300/10 to-transparent',
    photoFilter: 'saturate-125',
  },
  'vip-3': {
    cardBorder: 'border-emerald-200 hover:border-emerald-400',
    stripBg: 'bg-emerald-50',
    badgeClasses: 'bg-emerald-100 text-emerald-800',
    levelText: 'text-emerald-700',
    buttonBg: 'bg-emerald-600 hover:bg-emerald-700',
    solidPillBg: 'bg-emerald-600 text-white',
    photoRing: 'ring-emerald-400',
    photoTintBg: 'bg-emerald-600/80 mix-blend-color',
    photoGlazeBg: 'bg-gradient-to-tr from-emerald-600/35 via-emerald-300/10 to-transparent',
    photoFilter: 'saturate-125',
  },
  'vip-4': {
    cardBorder: 'border-indigo-200 hover:border-indigo-400',
    stripBg: 'bg-indigo-50',
    badgeClasses: 'bg-indigo-100 text-indigo-800',
    levelText: 'text-indigo-700',
    buttonBg: 'bg-indigo-600 hover:bg-indigo-700',
    solidPillBg: 'bg-indigo-600 text-white',
    photoRing: 'ring-indigo-400',
    photoTintBg: 'bg-indigo-600/80 mix-blend-color',
    photoGlazeBg: 'bg-gradient-to-tr from-indigo-700/35 via-indigo-400/10 to-transparent',
    photoFilter: 'saturate-125 contrast-105',
  },
  'vip-4-plus': {
    cardBorder: 'border-violet-200 hover:border-violet-400',
    stripBg: 'bg-violet-50',
    badgeClasses: 'bg-violet-100 text-violet-800',
    levelText: 'text-violet-700',
    buttonBg: 'bg-violet-600 hover:bg-violet-700',
    solidPillBg: 'bg-violet-600 text-white',
    photoRing: 'ring-violet-400',
    photoTintBg: 'bg-violet-600/85 mix-blend-color',
    photoGlazeBg: 'bg-gradient-to-tr from-violet-700/35 via-purple-400/10 to-transparent',
    photoFilter: 'saturate-130',
  },
  'vip-5': {
    cardBorder: 'border-amber-200 hover:border-amber-400',
    stripBg: 'bg-amber-50',
    badgeClasses: 'bg-amber-100 text-amber-900',
    levelText: 'text-amber-700',
    buttonBg: 'bg-amber-600 hover:bg-amber-700',
    solidPillBg: 'bg-amber-600 text-white',
    photoRing: 'ring-amber-400',
    photoTintBg: 'bg-amber-500/85 mix-blend-color',
    photoGlazeBg: 'bg-gradient-to-tr from-amber-600/35 via-yellow-300/15 to-transparent',
    photoFilter: 'saturate-135 brightness-105',
  },
  'vip-6': {
    cardBorder: 'border-rose-200 hover:border-rose-400',
    stripBg: 'bg-rose-50',
    badgeClasses: 'bg-rose-100 text-rose-800',
    levelText: 'text-rose-700',
    buttonBg: 'bg-rose-600 hover:bg-rose-700',
    solidPillBg: 'bg-rose-600 text-white',
    photoRing: 'ring-rose-400',
    photoTintBg: 'bg-rose-600/85 mix-blend-color',
    photoGlazeBg: 'bg-gradient-to-tr from-rose-700/35 via-rose-400/10 to-transparent',
    photoFilter: 'saturate-125',
  },
  'vip-7': {
    cardBorder: 'border-orange-200 hover:border-orange-400',
    stripBg: 'bg-orange-50',
    badgeClasses: 'bg-orange-100 text-orange-800',
    levelText: 'text-orange-700',
    buttonBg: 'bg-orange-600 hover:bg-orange-700',
    solidPillBg: 'bg-orange-600 text-white',
    photoRing: 'ring-orange-400',
    photoTintBg: 'bg-orange-600/85 mix-blend-color',
    photoGlazeBg: 'bg-gradient-to-tr from-orange-600/35 via-orange-300/10 to-transparent',
    photoFilter: 'saturate-135',
  },
  'vip-8': {
    cardBorder: 'border-fuchsia-200 hover:border-fuchsia-400',
    stripBg: 'bg-fuchsia-50',
    badgeClasses: 'bg-fuchsia-100 text-fuchsia-800',
    levelText: 'text-fuchsia-700',
    buttonBg: 'bg-fuchsia-600 hover:bg-fuchsia-700',
    solidPillBg: 'bg-fuchsia-600 text-white',
    photoRing: 'ring-fuchsia-400',
    photoTintBg: 'bg-fuchsia-600/85 mix-blend-color',
    photoGlazeBg: 'bg-gradient-to-tr from-fuchsia-700/35 via-pink-400/10 to-transparent',
    photoFilter: 'saturate-130',
  },
  'vip-9': {
    cardBorder: 'border-blue-300 hover:border-amber-400',
    stripBg: 'bg-blue-50',
    badgeClasses: 'bg-amber-100 text-blue-900',
    levelText: 'text-blue-800',
    buttonBg: 'bg-blue-700 hover:bg-blue-800',
    solidPillBg: 'bg-blue-800 text-amber-300',
    photoRing: 'ring-amber-400',
    photoTintBg: 'bg-blue-700/75 mix-blend-color',
    photoGlazeBg: 'bg-gradient-to-tr from-blue-900/45 via-amber-400/20 to-transparent',
    photoFilter: 'contrast-110 saturate-125',
  },
  'vip-10': {
    cardBorder: 'border-amber-300 hover:border-amber-500',
    stripBg: 'bg-slate-900/5',
    badgeClasses: 'bg-slate-900 text-amber-300',
    levelText: 'text-slate-900',
    buttonBg: 'bg-slate-900 hover:bg-slate-800',
    solidPillBg: 'bg-slate-950 text-amber-300 border border-amber-400/60',
    photoRing: 'ring-amber-400',
    photoTintBg: 'bg-amber-400/30 mix-blend-color',
    photoGlazeBg: 'bg-gradient-to-tr from-slate-950/55 via-amber-500/20 to-transparent',
    photoFilter: 'grayscale contrast-115',
  },
};

export function getMattressCardClasses(planId?: string, tierNumber = 1): MattressCardClasses {
  if (planId && VIP_CARD_CLASSES[planId]) {
    return VIP_CARD_CLASSES[planId];
  }
  const fallbackId = TIER_NUMBER_FALLBACK[tierNumber] ?? 'vip-1';
  return VIP_CARD_CLASSES[fallbackId];
}

export function getMattressTheme(planId?: string, tierNumber = 1): MattressTheme {
  if (planId && VIP_MATTRESS_THEMES[planId]) {
    return VIP_MATTRESS_THEMES[planId];
  }
  const fallbackId = TIER_NUMBER_FALLBACK[tierNumber] ?? 'vip-1';
  return VIP_MATTRESS_THEMES[fallbackId];
}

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
          Starter 10K – VIP 10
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
            <polygon points="70,210 270,164 470,210 270,256" fill="#334155" />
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
            <polygon points="70,145 270,99 470,145 270,191" fill="#38BDF8" />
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
            <polygon points="356,142 406,130 406,144 356,156" fill="#0284C7" />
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

interface MattressTierIconProps {
  tierNumber?: number;
  planId?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function MattressTierIcon({
  tierNumber = 1,
  planId,
  size = 'md',
}: MattressTierIconProps) {
  const theme = getMattressTheme(planId, tierNumber);
  const classes = getMattressCardClasses(planId, tierNumber);

  const sizeClass =
    size === 'sm'
      ? 'h-11 w-16 rounded-lg'
      : size === 'lg'
      ? 'h-24 w-36 rounded-2xl'
      : 'h-16 w-24 rounded-xl';

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-slate-100 ring-2 shadow-xs ${classes.photoRing} ${sizeClass}`}
      role="img"
      aria-label={`${theme.colorName} ${theme.heightLabel} Crest Foam mattress`}
    >
      <img
        src={CREST_MATTRESS_IMAGE_PATH}
        alt={`${theme.colorName} ${theme.heightLabel} Crest Foam mattress`}
        className={`h-full w-full object-cover object-center ${classes.photoFilter}`}
        loading="lazy"
      />
      <span aria-hidden="true" className={`pointer-events-none absolute inset-0 ${classes.photoTintBg}`} />
      <span aria-hidden="true" className={`pointer-events-none absolute inset-0 ${classes.photoGlazeBg}`} />
    </div>
  );
}

interface VipMattressShowcaseProps {
  planId: string;
  tierNumber: number;
  level: string;
  mattressLine: string;
  densitySpec: string;
}

export function VipMattressShowcase({
  planId,
  tierNumber,
  level,
  mattressLine,
  densitySpec,
}: VipMattressShowcaseProps) {
  const theme = getMattressTheme(planId, tierNumber);
  const classes = getMattressCardClasses(planId, tierNumber);

  return (
    <div className="space-y-3">
      <div
        className={`group relative h-48 w-full overflow-hidden rounded-2xl bg-slate-900 ring-2 shadow-xs sm:h-52 ${classes.photoRing}`}
      >
        <img
          src={CREST_MATTRESS_IMAGE_PATH}
          alt={`${level} — ${mattressLine} (${theme.colorName})`}
          className={`h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03] ${classes.photoFilter}`}
          loading="lazy"
        />
        <span aria-hidden="true" className={`pointer-events-none absolute inset-0 ${classes.photoTintBg}`} />
        <span aria-hidden="true" className={`pointer-events-none absolute inset-0 ${classes.photoGlazeBg}`} />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent"
        />

        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span
            className={`rounded-lg px-2.5 py-1 font-mono text-xs font-extrabold shadow-xs ${classes.solidPillBg}`}
          >
            {level}
          </span>
          <span
            className={`rounded-lg px-2.5 py-1 text-xs font-extrabold shadow-xs ${classes.badgeClasses}`}
          >
            {theme.colorName} · {theme.heightLabel}
          </span>
        </div>

        <div className="absolute inset-x-3.5 bottom-3">
          <h3 className="text-lg font-extrabold leading-snug text-white drop-shadow-xs sm:text-xl">
            {mattressLine}
          </h3>
        </div>
      </div>

      <div className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2 ${classes.stripBg}`}>
        <span className={`text-xs font-extrabold ${classes.levelText}`}>{theme.colorName} Edition</span>
        <span className="truncate text-xs font-bold text-slate-700">{densitySpec}</span>
      </div>
    </div>
  );
}
