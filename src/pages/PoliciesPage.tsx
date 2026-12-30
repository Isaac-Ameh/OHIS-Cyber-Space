import { ArrowRight, CreditCard, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { EditorialCtaBand } from '../components/EditorialCtaBand';
import { PublicLayout } from '../components/PublicLayout';
import { useApp } from '../context/AppContext';

const POLICY_SECTIONS = [
  {
    number: '01',
    title: 'Document Privacy & Account Isolation',
    Icon: Lock,
    points: [
      'Every customer account on OHIS Cyber Space is private. Uploaded exam slips, transcripts, identification documents, drafts, and finished deliverables are stored in private, access-controlled storage tied strictly to your account.',
      'No customer can ever view another customer’s orders, uploaded files, messages, or payment receipts. Access to private downloads uses short-lived authenticated links.',
      'Files uploaded for a service request are used strictly to complete your order and are never shared publicly or sold to third parties.',
    ],
  },
  {
    number: '02',
    title: 'Quotations, Approvals & Deposit Policy',
    Icon: CreditCard,
    points: [
      'OHIS Cyber Space operates three transparent quotation modes: Automatic Instant Quotations, Quotations Requiring Approval, and Owner-Managed Custom Quotations.',
      'OHIS (our AI assistant) never invents prices. All estimates strictly obey the owner-approved pricing rules configured in our catalogue.',
      'You are never charged without approving your quotation first. You may approve, decline, or discuss adjustments directly inside your portal before paying.',
      'Eligible larger projects (as indicated on each service page) support upfront deposit payments with the remaining balance settled prior to final delivery.',
    ],
  },
  {
    number: '03',
    title: 'Revision Conditions & Quality Review',
    Icon: RefreshCw,
    points: [
      'Each service specifies its included number of revision rounds and revision conditions right on the service detail and request review screens.',
      'When your order reaches Awaiting Customer Review, inspect the delivered files calmly. Requesting brief-aligned corrections within your included rounds incurs no extra charge.',
      'Requests that introduce entirely new scope beyond the originally approved brief may require a supplementary quotation approved by you before work proceeds.',
    ],
  },
  {
    number: '04',
    title: 'Turnaround, Support & Escalations',
    Icon: ShieldCheck,
    points: [
      'Standard and Express delivery windows begin once quotation approval and payment confirmation are complete and all required documents have been supplied.',
      'If OHIS Cyber Space requires missing information or clearer documents, your order is flagged under Action Needed in your portal so turnaround pauses fairly until you reply.',
      'You can reach our human team anytime via your order thread, our Contact Support screen (which notifies the owner directly), email at ohisexceptionals@gmail.com, or our verified WhatsApp lines: 0911 338 0413 / 0903 979 9238.',
    ],
  },
];

export function PoliciesPage() {
  const { navigate, openContactSupport, legalDocuments } = useApp();

  return (
    <PublicLayout>
      <section className="bg-gradient-to-b from-[#CBE7FD] to-[#DFF2FE] border-b border-sky-300/80 py-16 sm:py-20">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 space-y-5">
          <nav
            aria-label="Legal documents"
            className="flex flex-wrap items-center gap-2 border-b border-sky-300/70 pb-4"
          >
            <button
              type="button"
              onClick={() => navigate('privacy')}
              className="px-3.5 py-2 rounded-[10px] text-xs sm:text-sm font-semibold bg-white/80 text-[#0B1F3A] border border-sky-300/80 hover:border-[#0369A1] hover:text-[#0369A1] transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => navigate('terms')}
              className="px-3.5 py-2 rounded-[10px] text-xs sm:text-sm font-semibold bg-white/80 text-[#0B1F3A] border border-sky-300/80 hover:border-[#0369A1] hover:text-[#0369A1] transition-colors"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => navigate('policies')}
              className="px-3.5 py-2 rounded-[10px] text-xs sm:text-sm font-semibold bg-[#0B1F3A] text-white"
            >
              Service Standards
            </button>
          </nav>

          <p className="text-xs font-semibold tracking-[0.16em] text-[#0369A1]">
            Policies &amp; Service Standards
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#0B1F3A] leading-[1.08] [text-wrap:balance]">
            Clear rules for privacy, quotations, payments, and revisions.
          </h1>
          <p className="text-base sm:text-lg text-[#1E3A5F] max-w-2xl leading-relaxed">
            Every order placed on OHIS Cyber Space follows transparent terms so you always know how
            your files are protected, how prices are calculated, and how revisions work.
          </p>
        </div>
      </section>

      <section className="py-16 sm:py-20 bg-[#DFF2FE]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 divide-y divide-sky-300/75 border-t border-b border-sky-300/75">
          {POLICY_SECTIONS.map(({ number, title, Icon, points }) => (
            <article
              key={number}
              className="py-10 sm:py-12 grid grid-cols-1 md:grid-cols-12 gap-6 items-start"
            >
              <div className="md:col-span-4 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0B1F3A] text-[#38BDF8]">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#0369A1] tabular-nums">
                    Policy {number}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#0B1F3A] leading-snug">
                  {title}
                </h2>
              </div>

              <div className="md:col-span-8 space-y-3.5">
                {points.map((pt) => (
                  <p key={pt} className="text-sm sm:text-[15px] leading-relaxed text-[#1E3A5F]">
                    {pt}
                  </p>
                ))}
              </div>
            </article>
          ))}
        </div>

        <div className="max-w-5xl mx-auto px-5 sm:px-8 mt-10 flex flex-wrap items-center justify-between gap-4 text-sm text-[#1E3A5F]">
          <p>
            Have a specific policy or confidentiality question? Email{' '}
            <a
              href={`mailto:${legalDocuments.privacy.contactEmail}`}
              className="font-medium text-[#0369A1] hover:underline"
            >
              {legalDocuments.privacy.contactEmail}
            </a>
            .
          </p>
          <button
            type="button"
            onClick={() => navigate('catalogue')}
            className="inline-flex items-center gap-1.5 font-semibold text-[#0B1F3A] hover:text-[#0369A1] transition-colors"
          >
            <span>Return to Service Catalogue</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      <EditorialCtaBand
        eyebrow="Transparent Service Delivery"
        headline="Ready to start with full peace of mind?"
        description="Explore our services or speak directly with OHIS Cyber Space support if you have special confidentiality or turnaround requirements."
        primaryLabel="Start a Service Request"
        onPrimaryClick={() => navigate('request')}
        secondaryLabel="Contact Support"
        onSecondaryClick={() => openContactSupport({ topic: 'Policy & Privacy Question' })}
        secondaryIcon="headset"
      />
    </PublicLayout>
  );
}
