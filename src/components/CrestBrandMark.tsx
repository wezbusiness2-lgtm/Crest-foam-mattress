import React from 'react';

interface CrestBrandMarkProps {
  size?: 'sm' | 'md';
}

export function CrestBrandMark({ size = 'sm' }: CrestBrandMarkProps) {
  const frameClass =
    size === 'md'
      ? 'h-11 w-11 rounded-xl border border-amber-200/80'
      : 'h-8 w-8 rounded-lg border border-amber-200/80';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white shadow-xs ${frameClass}`}
    >
      <img
        src="/assets/aistudio/image_b7938f35_23672b1f.jpg"
        alt="Crest Foam emblem"
        className="h-full w-full origin-[50%_40.5%] scale-[3.35] object-contain select-none"
      />
    </span>
  );
}
