import React from 'react';

interface UgandaPhonePrefixProps {
  compact?: boolean;
}

export function UgandaPhonePrefix({ compact = false }: UgandaPhonePrefixProps) {
  return (
    <span
      aria-label="Uganda (+256)"
      className={`inline-flex shrink-0 items-center gap-1.5 border-r border-slate-200 bg-slate-50 text-slate-800 select-none ${
        compact ? 'px-2.5' : 'px-3'
      }`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 16"
        width={compact ? 20 : 24}
        height={compact ? 14 : 16}
        className={`block shrink-0 rounded-[2px] ring-1 ring-slate-900/15 ${
          compact ? 'h-3.5 w-5' : 'h-4 w-6'
        }`}
        aria-hidden="true"
      >
        <rect x="0" y="0" width="24" height="2.67" fill="#000000" />
        <rect x="0" y="2.67" width="24" height="2.67" fill="#FCDC04" />
        <rect x="0" y="5.34" width="24" height="2.66" fill="#D90000" />
        <rect x="0" y="8" width="24" height="2.67" fill="#000000" />
        <rect x="0" y="10.67" width="24" height="2.67" fill="#FCDC04" />
        <rect x="0" y="13.34" width="24" height="2.66" fill="#D90000" />
        <circle cx="12" cy="8" r="2.7" fill="#FFFFFF" />
        <circle cx="12.1" cy="7.1" r="0.6" fill="#D90000" />
        <path
          d="M11.6 7.4 C11.1 7.9, 11.2 9.1, 12.1 9.5 L12.5 9.5 L12.3 8.5 L12.9 8.1 L12.3 7.5 Z"
          fill="#1E293B"
        />
      </svg>
      <span className="font-mono text-xs font-extrabold tracking-tight text-slate-800">
        +256
      </span>
    </span>
  );
}
