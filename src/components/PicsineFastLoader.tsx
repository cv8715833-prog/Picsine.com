import React from 'react';

interface PicsineFastLoaderProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  label?: string;
  sublabel?: string;
  showBar?: boolean;
  progress?: number | null;
  className?: string;
}

/**
 * Signature Picsine kinetic loader (NO heart):
 * Uses a slow-start -> rapid-whip easing curve so every loading state feels
 * sleek, luxury, and blazing fast. Supports an optional determinate 0-100% bar.
 */
export const PicsineFastLoader: React.FC<PicsineFastLoaderProps> = ({
  size = 'md',
  label,
  sublabel,
  showBar = false,
  progress = null,
  className = '',
}) => {
  const clampedProgress =
    typeof progress === 'number' && Number.isFinite(progress)
      ? Math.max(0, Math.min(100, Math.round(progress)))
      : null;
  const dim = {
    xs: 'h-5 w-5',
    sm: 'h-9 w-9',
    md: 'h-16 w-16',
    lg: 'h-24 w-24',
  }[size];

  const wordSize = {
    xs: 'hidden',
    sm: 'hidden',
    md: 'text-[8px] tracking-[0.22em]',
    lg: 'text-[10px] tracking-[0.28em]',
  }[size];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || 'Loading Picsine'}
      className={`inline-flex flex-col items-center justify-center select-none ${className}`}
    >
      <div className={`relative flex items-center justify-center ${dim}`}>
        {/* Soft ambient speed glow */}
        <div
          aria-hidden="true"
          className="absolute inset-1 rounded-full bg-radial from-[#FFD700]/22 via-[#D4AF37]/8 to-transparent picsine-kinetic-pulse"
        />

        {/* Primary slow-start -> rapid-whip golden ring */}
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 h-full w-full picsine-kinetic-outer"
          fill="none"
        >
          <defs>
            <linearGradient id="pk-gold-arc" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#D4AF37" stopOpacity="0" />
              <stop offset="55%" stopColor="#E5C158" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#FFF6CC" stopOpacity="1" />
            </linearGradient>
          </defs>
          <circle
            cx="50"
            cy="50"
            r="43"
            stroke="#D4AF37"
            strokeOpacity="0.14"
            strokeWidth="4"
          />
          <path
            d="M50 7 A43 43 0 0 1 93 50"
            stroke="url(#pk-gold-arc)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="93" cy="50" r="3.4" fill="#FFF8DC" />
        </svg>

        {/* Secondary counter-accelerating shutter blade arc */}
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 h-full w-full picsine-kinetic-inner"
          fill="none"
        >
          <path
            d="M50 82 A32 32 0 0 1 18 50"
            stroke="#F3D27A"
            strokeOpacity="0.88"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M50 18 A32 32 0 0 1 82 50"
            stroke="#D4AF37"
            strokeOpacity="0.38"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>

        {/* Center crisp geometric diamond-page mark (NO heart) */}
        <div
          aria-hidden="true"
          className="relative z-10 flex items-center justify-center picsine-kinetic-core"
        >
          <span
            className="block rounded-[2px] border border-[#FFF2BE]/90 bg-gradient-to-br from-[#F7DC79] to-[#B88D2A] shadow-[0_0_12px_rgba(255,215,0,0.6)]"
            style={{
              width: size === 'xs' ? 4 : size === 'sm' ? 7 : size === 'md' ? 11 : 16,
              height: size === 'xs' ? 4 : size === 'sm' ? 7 : size === 'md' ? 11 : 16,
              transform: 'rotate(45deg)',
            }}
          />
        </div>
      </div>

      {(size === 'md' || size === 'lg') && (
        <span
          className={`mt-2.5 font-mono font-semibold text-[#F3D27A] uppercase ${wordSize}`}
        >
          PICSINE
        </span>
      )}

      {label && (
        <p className="mt-2 font-editorial text-lg sm:text-xl font-semibold text-[#F8E7B5] text-center">
          {label}
        </p>
      )}

      {sublabel && (
        <p className="mt-0.5 text-xs font-mono text-neutral-400 text-center max-w-xs">
          {sublabel}
        </p>
      )}

      {showBar && (
        clampedProgress !== null ? (
          <div className="mt-3.5 w-56 sm:w-72 space-y-1.5">
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-white/10 border border-[#D4AF37]/35 shadow-inner">
              <div
                className="relative h-full rounded-full bg-gradient-to-r from-[#B88D2A] via-[#F3D27A] to-[#FFF6CC] shadow-[0_0_16px_rgba(255,215,0,0.55)]"
                style={{
                  width: `${clampedProgress}%`,
                  transition:
                    clampedProgress > 75
                      ? 'width 110ms cubic-bezier(0.16, 1, 0.3, 1)'
                      : 'width 320ms linear',
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#F3D27A]/90 px-0.5">
              <span>{clampedProgress >= 100 ? 'Complete!' : 'Processing...'}</span>
              <span className="font-semibold text-[#FFF2B2]">{clampedProgress}%</span>
            </div>
          </div>
        ) : (
          <div className="mt-3 h-1.5 w-48 sm:w-64 overflow-hidden rounded-full bg-white/10 border border-[#D4AF37]/25">
            <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#D4AF37] via-[#FFF2B2] to-[#D4AF37] picsine-kinetic-bar" />
          </div>
        )
      )}
    </div>
  );
};
