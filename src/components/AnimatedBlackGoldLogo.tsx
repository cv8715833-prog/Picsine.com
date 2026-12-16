import React from 'react';
import { PicsineHeartEnvelopeSvg } from './PicsineHeartEnvelopeSplash.tsx';

interface AnimatedBlackGoldLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  mode?: 'loader' | 'intro';
  onClick?: () => void;
  className?: string;
}

/**
 * Renders the official animated Picsine Gold Envelope + Beating Heart + PICSINE emblem
 * set on a pure jet-black (#000000) luxury seal badge for headers, album covers/colophons,
 * QR passes, and modal headers.
 */
export const AnimatedBlackGoldLogo: React.FC<AnimatedBlackGoldLogoProps> = ({
  size = 'md',
  mode = 'loader',
  onClick,
  className = '',
}) => {
  const sizeClasses = {
    xs: 'h-9 w-10 p-1 rounded-lg',
    sm: 'h-14 w-16 p-1.5 rounded-xl',
    md: 'h-24 w-28 p-2 rounded-2xl',
    lg: 'h-40 sm:h-52 w-48 sm:w-60 p-3 sm:p-4 rounded-2xl',
    xl: 'h-52 sm:h-64 w-60 sm:w-72 p-4 sm:p-5 rounded-3xl',
  }[size];

  return (
    <div
      onClick={onClick}
      className={`relative inline-flex items-center justify-center overflow-hidden bg-[#000000] border border-[#D4AF37]/55 shadow-[0_0_24px_rgba(212,175,55,0.28)] select-none shrink-0 ${sizeClasses} ${className}`}
    >
      {/* Subtle radial golden halo behind the animated heart-envelope emblem */}
      <div className="pointer-events-none absolute inset-0 bg-radial from-[#D4AF37]/16 via-transparent to-transparent" />

      <PicsineHeartEnvelopeSvg
        mode={mode}
        className="relative z-10 h-full w-full overflow-visible"
      />
    </div>
  );
};
