import { ArrowRight, Headset, Phone } from 'lucide-react';
import { buildWhatsAppSupportUrl } from '../data/pricing';

interface EditorialCtaBandProps {
  eyebrow: string;
  headline: string;
  description: string;
  primaryLabel: string;
  onPrimaryClick: () => void;
  secondaryLabel: string;
  onSecondaryClick: () => void;
  secondaryIcon?: 'headset' | 'arrow' | 'none';
  showWhatsAppNote?: boolean;
}

/**
 * Architectural editorial conversion band.
 * Replaces flat dark-blue gradient rectangles with high-contrast ink typography
 * on a bright framed stone surface so it creates crisp separation above the dark footer.
 */
export function EditorialCtaBand({
  eyebrow,
  headline,
  description,
  primaryLabel,
  onPrimaryClick,
  secondaryLabel,
  onSecondaryClick,
  secondaryIcon = 'none',
  showWhatsAppNote = true,
}: EditorialCtaBandProps) {
  return (
    <section className="bg-[#DFF2FE] py-14 sm:py-20 lg:py-24 border-t border-sky-300/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#0B1F3A] via-[#0F2B4F] to-[#08172B] border border-sky-400/25 shadow-[0_26px_60px_-24px_rgba(8,23,43,0.42)] px-5 py-9 sm:px-10 sm:py-12 lg:px-16 lg:py-16">
          {/* Subtle sky-blue architectural hairline grid */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.45]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(56,189,248,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.09) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }}
            aria-hidden="true"
          />
          {/* Subtle top structural rule */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#38BDF8] via-[#7DD3FC] to-transparent"
            aria-hidden="true"
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-3.5">
              <p className="text-xs font-semibold tracking-[0.16em] text-[#7DD3FC]">
                {eyebrow}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
                {headline}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-sky-100/85 max-w-2xl">
                {description}
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-col items-stretch sm:items-start lg:items-end gap-4">
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 w-full lg:w-auto lg:justify-end">
                <button
                  type="button"
                  onClick={onPrimaryClick}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[10px] bg-[#38BDF8] text-[#08172B] text-sm font-semibold whitespace-nowrap shadow-[0_12px_26px_-10px_rgba(56,189,248,0.55)] hover:bg-[#7DD3FC] hover:-translate-y-0.5 transition-all duration-200"
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onSecondaryClick}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[10px] bg-white/10 border border-sky-300/35 text-white text-sm font-semibold whitespace-nowrap hover:border-[#7DD3FC] hover:bg-white/16 transition-colors duration-200"
                >
                  {secondaryIcon === 'headset' && (
                    <Headset className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                  )}
                  <span>{secondaryLabel}</span>
                  {secondaryIcon === 'arrow' && (
                    <ArrowRight className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                  )}
                </button>
              </div>

              {showWhatsAppNote && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-sky-200/80">
                  <span>Need a quick clarification?</span>
                  <a
                    href={buildWhatsAppSupportUrl(
                      'Hello OHIS Cyber Space, I would like to enquire about a digital service.'
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono font-medium text-white hover:text-[#7DD3FC] transition-colors tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
                    <span>WhatsApp 0911 338 0413</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
