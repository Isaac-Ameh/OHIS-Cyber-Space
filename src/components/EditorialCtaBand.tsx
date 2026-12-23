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
    <section className="bg-white py-14 sm:py-20 lg:py-24 border-t border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-[#F6F8FA] border border-slate-200/90 px-5 py-9 sm:px-10 sm:py-12 lg:px-16 lg:py-16">
          {/* Subtle architectural hairline grid */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.45]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(15,23,42,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.04) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }}
            aria-hidden="true"
          />
          {/* Subtle top structural rule */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#0B192C] via-[#00668A] to-transparent"
            aria-hidden="true"
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-3.5">
              <p className="text-xs font-semibold tracking-[0.16em] text-[#00668A]">
                {eyebrow}
              </p>
              <h2 className="font-display text-2xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-[#0B192C] leading-[1.08] [text-wrap:balance]">
                {headline}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-slate-600 max-w-2xl">
                {description}
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-col items-stretch sm:items-start lg:items-end gap-4">
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 w-full lg:w-auto lg:justify-end">
                <button
                  type="button"
                  onClick={onPrimaryClick}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[10px] bg-[#0B192C] text-white text-sm font-semibold whitespace-nowrap shadow-[0_10px_24px_-10px_rgba(11,25,44,0.35)] hover:bg-[#00668A] hover:-translate-y-0.5 transition-all duration-200"
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onSecondaryClick}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[10px] bg-white border border-slate-300 text-[#0B192C] text-sm font-semibold whitespace-nowrap hover:border-[#0B192C] hover:bg-slate-50 transition-colors duration-200"
                >
                  {secondaryIcon === 'headset' && (
                    <Headset className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
                  )}
                  <span>{secondaryLabel}</span>
                  {secondaryIcon === 'arrow' && (
                    <ArrowRight className="w-4 h-4 text-[#00668A]" aria-hidden="true" />
                  )}
                </button>
              </div>

              {showWhatsAppNote && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>Need a quick clarification?</span>
                  <a
                    href={buildWhatsAppSupportUrl(
                      'Hello OHIS Cyber Space, I would like to enquire about a digital service.'
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono font-medium text-[#0B192C] hover:text-[#00668A] transition-colors tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#00668A]" aria-hidden="true" />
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
