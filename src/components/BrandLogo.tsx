import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';

interface BrandLogoProps {
  surface?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  previewSrc?: string | null;
  compact?: boolean;
}

/**
 * Responsive brand identity component for OHIS Cyber Space.
 * Automatically displays the owner-uploaded custom logo across all screens
 * (with smart contrast framing on dark surfaces) and falls back cleanly
 * to the default architectural wordmark if no custom logo is uploaded.
 */
export function BrandLogo({
  surface = 'light',
  size = 'md',
  subtitle,
  previewSrc,
  compact = false,
}: BrandLogoProps) {
  const { brandLogoUrl } = useApp();
  const activeUrl = previewSrc !== undefined ? previewSrc : brandLogoUrl;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [activeUrl]);

  const showCustomImage = Boolean(activeUrl && !imgFailed);

  const imgHeightClass = compact
    ? 'h-6 w-6 object-contain'
    : size === 'sm'
    ? 'h-6 sm:h-7 max-w-[110px] sm:max-w-[140px] w-auto object-contain'
    : size === 'lg'
    ? 'h-9 sm:h-10 max-w-[165px] sm:max-w-[205px] w-auto object-contain'
    : 'h-7 sm:h-8 lg:h-9 max-w-[125px] sm:max-w-[165px] w-auto object-contain';

  if (showCustomImage && activeUrl) {
    return (
      <span className="inline-flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0">
        <span
          className={`inline-flex items-center justify-center rounded-lg overflow-hidden shrink-0 ${
            compact
              ? surface === 'dark'
                ? 'bg-white/95 w-8 h-8 p-1 shadow-xs'
                : 'w-8 h-8 p-0.5'
              : surface === 'dark'
              ? 'bg-white/95 px-2 py-1 shadow-xs'
              : ''
          }`}
        >
          <img
            src={activeUrl}
            alt="OHIS Cyber Space"
            onError={() => setImgFailed(true)}
            className={`${imgHeightClass} block`}
          />
        </span>
        {!compact && subtitle && (
          <span
            className={`text-[11px] font-semibold leading-none whitespace-nowrap ${
              surface === 'dark' ? 'text-[#7DD3FC]' : 'text-[#00668A]'
            }`}
          >
            {subtitle}
          </span>
        )}
      </span>
    );
  }

  // Crisp default OHIS Cyber Space architectural lockup
  const markSizeClass = compact
    ? 'w-8 h-8 text-sm'
    : size === 'sm'
    ? 'w-7 h-7 text-sm'
    : size === 'lg'
    ? 'w-9 h-9 text-base'
    : 'w-7 h-7 sm:w-8 sm:h-8 text-sm sm:text-base';

  const wordmarkSizeClass =
    size === 'sm'
      ? 'text-sm sm:text-base'
      : size === 'lg'
      ? 'text-xl sm:text-2xl'
      : 'text-base sm:text-lg lg:text-xl';

  return (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 text-left whitespace-nowrap shrink-0">
      <span
        className={`inline-flex items-center justify-center ${markSizeClass} rounded-lg font-display font-bold tracking-tight shrink-0 transition-colors ${
          surface === 'dark'
            ? 'bg-[#38BDF8] text-[#08172B] group-hover:bg-[#7DD3FC]'
            : 'bg-[#0B1F3A] text-[#38BDF8] group-hover:bg-[#0369A1] group-hover:text-white'
        }`}
      >
        O
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-display ${wordmarkSizeClass} font-bold tracking-tight whitespace-nowrap ${
              surface === 'dark' ? 'text-white' : 'text-[#0B1F3A]'
            }`}
          >
            OHIS{' '}
            <span
              className={`font-medium ${
                surface === 'dark' ? 'text-[#7DD3FC]' : 'text-[#0369A1]'
              }`}
            >
              Cyber Space
            </span>
          </span>
          {subtitle && (
            <span
              className={`text-[11px] font-medium mt-1 leading-none ${
                surface === 'dark' ? 'text-sky-200' : 'text-[#0369A1]'
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
