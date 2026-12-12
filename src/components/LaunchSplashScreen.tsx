import React from 'react';

interface LaunchSplashScreenProps {
  fading: boolean;
  onSkip?: () => void;
}

export function LaunchSplashScreen({ fading, onSkip }: LaunchSplashScreenProps) {
  return (
    <div
      role="status"
      aria-label="Loading Crest Foam"
      onClick={onSkip}
      className={`fixed inset-0 z-50 flex min-h-screen flex-col items-center justify-center bg-white px-6 transition-opacity duration-300 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex w-full max-w-xs flex-col items-center sm:max-w-sm">
        <img
          src="/assets/aistudio/image_b7938f35_23672b1f.jpg"
          alt="Crest Foam — Best For Rest"
          className="crest-splash-logo h-auto w-64 object-contain select-none sm:w-80"
        />
        <div
          aria-hidden="true"
          className="mt-4 h-1.5 w-40 overflow-hidden rounded-full bg-slate-100"
        >
          <div className="crest-splash-bar h-full rounded-full bg-gradient-to-r from-[#0F2147] via-[#F2C32A] to-[#0F2147]" />
        </div>
      </div>
    </div>
  );
}
