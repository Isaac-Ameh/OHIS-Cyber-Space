import React from 'react';

interface OhisMarkProps {
  className?: string;
  tone?: 'brand' | 'light' | 'dark';
}

/**
 * Clean geometric OHIS brand mark (concentric architectural ring + dot).
 * Replaces generic AI sparkle icons across OHIS Cyber Space.
 */
export function OhisMark({ className = 'w-4 h-4', tone = 'brand' }: OhisMarkProps) {
  const strokeClass =
    tone === 'light'
      ? 'stroke-current'
      : tone === 'dark'
      ? 'stroke-[#0B192C]'
      : 'stroke-current';

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`${className} shrink-0 ${strokeClass}`}
    >
      <circle cx="12" cy="12" r="8.25" strokeWidth="2.1" />
      <circle cx="12" cy="12" r="3.1" fill="currentColor" stroke="none" />
      <path d="M12 1.75v2.2M12 20.05v2.2M1.75 12h2.2M20.05 12h2.2" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
