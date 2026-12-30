import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Headset,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useApp } from '../context/AppContext';
import { useAppAuth } from '../context/AuthBridge';
import { buildCustomServiceWhatsAppUrl, SUPPORT_EMAIL } from '../data/pricing';

const SUPPORT_TOPICS = [
  'General Support',
  'Help Choosing a Service',
  'Custom Project Quotation',
  'Existing Order Help',
  'Payment & Receipt Inquiry',
  'Technical Assistance',
];

const EMAIL_CHECK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function ContactSupportPage() {
  const {
    currentUserProfile,
    supportContactContext,
    clearSupportContext,
    submitContactSupport,
    navigate,
    openPortal,
    showToast,
  } = useApp();
  const { user, isSignedIn } = useAppAuth();

  const [fullName, setFullName] = useState(
    currentUserProfile?.fullName || user?.fullName || ''
  );
  const [email, setEmail] = useState(currentUserProfile?.email || user?.email || '');
  const [phone, setPhone] = useState('');
  const [topic, setTopic] = useState(supportContactContext?.topic || SUPPORT_TOPICS[0]);
  const [urgency, setUrgency] = useState<'Normal' | 'Urgent'>('Normal');
  const [message, setMessage] = useState('');
  const [attachedOhisSummary, setAttachedOhisSummary] = useState(
    supportContactContext?.ohisSummary || ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<{
    ticketRef: string;
    email: string;
  } | null>(null);

  useEffect(() => {
    if (!fullName && (currentUserProfile?.fullName || user?.fullName)) {
      setFullName(currentUserProfile?.fullName || user?.fullName || '');
    }
    if (!email && (currentUserProfile?.email || user?.email)) {
      setEmail(currentUserProfile?.email || user?.email || '');
    }
  }, [currentUserProfile, user, fullName, email]);

  useEffect(() => {
    if (supportContactContext?.topic) {
      setTopic(supportContactContext.topic);
    }
    if (supportContactContext?.ohisSummary) {
      setAttachedOhisSummary(supportContactContext.ohisSummary);
    }
  }, [supportContactContext]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setFormError('Please enter your full name so our specialist knows who to address.');
      return;
    }
    if (!EMAIL_CHECK.test(trimmedEmail)) {
      setFormError('Please enter a valid email address so we can reply to you.');
      return;
    }
    if (trimmedMessage.length < 8) {
      setFormError('Please write a brief description of how we can help (at least 8 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitContactSupport({
        fullName: trimmedName,
        email: trimmedEmail,
        phone: phone.trim() || undefined,
        topic,
        urgency,
        message: trimmedMessage,
        ohisSummary: attachedOhisSummary.trim() || undefined,
      });

      if (!result.ok) {
        setFormError(
          result.error ||
            'Could not send your support message right now. Please try again, email ohisexceptionals@gmail.com, or call 0911 338 0413.'
        );
        return;
      }

      setSubmittedTicket({
        ticketRef: result.ticketRef || `SUP-${new Date().getFullYear()}`,
        email: trimmedEmail,
      });
      clearSupportContext();
      showToast('Your message has been sent to OHIS Cyber Space human support.', 'success');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="bg-gradient-to-b from-[#CBE7FD] via-[#D8EEFE] to-[#DFF2FE] py-12 sm:py-16">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0369A1] hover:underline mb-6"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left Column: Direct Human Support Information */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-3">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.14em] text-[#0369A1]">
                  <Headset className="w-4 h-4" aria-hidden="true" />
                  <span>Human Support Desk</span>
                </p>
                <h1 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-[#0B1F3A] leading-[1.1] [text-wrap:balance]">
                  Speak directly with the OHIS Cyber Space team
                </h1>
                <p className="text-sm sm:text-base leading-relaxed text-[#1E3A5F]">
                  Send your question, custom quotation inquiry, or escalation below. Your message is
                  delivered straight to the main OHIS Cyber Space admin notification inbox—no
                  account sign-in required.
                </p>
              </div>

              <div className="bg-[#F2F9FF] border border-sky-300/85 rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                  Direct Contact Lines
                </h2>
                <div className="space-y-3 text-sm text-slate-700">
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#00668A] shrink-0 mt-1" aria-hidden="true" />
                    <div className="font-mono text-[13px] tabular-nums space-y-0.5">
                      <p>0911 338 0413</p>
                      <p>0903 979 9238</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-[#00668A] shrink-0" aria-hidden="true" />
                    <a
                      href={`mailto:${SUPPORT_EMAIL}`}
                      className="text-[#00668A] font-medium hover:underline break-all"
                    >
                      {SUPPORT_EMAIL}
                    </a>
                  </div>
                  <div className="pt-1">
                    <a
                      href={buildCustomServiceWhatsAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-[#16A34A] text-white text-xs font-semibold hover:bg-[#15803D] transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Chat on WhatsApp for Custom Enquiries</span>
                    </a>
                  </div>
                  <div className="flex items-start gap-3">
                    <Clock className="w-4 h-4 text-[#00668A] shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Every support submission triggers an instant alert for our main owners so
                      urgent registrations and deadlines get prompt attention.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-xs text-slate-600 px-1">
                <ShieldCheck className="w-4 h-4 text-[#00668A] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isSignedIn
                    ? 'You are signed in—your message will also link to your OHIS Cyber Space support history.'
                    : 'Browsing as a guest? No problem—leave your email or phone number and our team will respond directly.'}
                </span>
              </div>
            </div>

            {/* Right Column: Validated Support Form or Confirmation */}
            <div className="lg:col-span-7">
              {submittedTicket ? (
                <div className="bg-[#F2F9FF] border border-sky-300/90 rounded-2xl p-8 sm:p-10 space-y-6">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#DCFCE7] text-[#15803D]">
                    <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div className="space-y-2">
                    <p className="font-mono text-xs font-semibold text-[#0369A1] tabular-nums">
                      Support Reference · {submittedTicket.ticketRef}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F3A]">
                      Your message has been sent to our human support team
                    </h2>
                    <p className="text-sm sm:text-base text-[#1E3A5F] leading-relaxed">
                      The OHIS Cyber Space main admin has been notified and will follow up with you
                      at <strong className="text-[#0B1F3A]">{submittedTicket.email}</strong> (or on
                      your phone number if provided).
                    </p>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    {isSignedIn && (
                      <button
                        type="button"
                        onClick={() => openPortal()}
                        className="px-5 py-2.5 rounded-[10px] bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#0369A1] transition-colors whitespace-nowrap"
                      >
                        Go to My Portal
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedTicket(null);
                        setMessage('');
                        setAttachedOhisSummary('');
                      }}
                      className="px-5 py-2.5 rounded-[10px] bg-[#E5F4FE] border border-sky-300 text-[#0B1F3A] text-sm font-semibold hover:border-[#0369A1] transition-colors whitespace-nowrap"
                    >
                      Send Another Message
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('catalogue')}
                      className="px-4 py-2.5 text-sm font-semibold text-[#0369A1] hover:underline whitespace-nowrap"
                    >
                      Browse Services
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="bg-[#F2F9FF] border border-sky-300/85 rounded-2xl p-6 sm:p-8 space-y-5 shadow-[0_18px_40px_-24px_rgba(11,31,58,0.2)]"
                >
                  <div className="space-y-1">
                    <h2 className="font-display text-2xl font-bold text-[#0B1F3A]">
                      Send a message to Human Support
                    </h2>
                    <p className="text-xs text-slate-500">
                      Fields marked with * are required so our team can reach back out to you.
                    </p>
                  </div>

                  {attachedOhisSummary && (
                    <div className="rounded-xl bg-[#F0F9FF] border border-sky-200/80 p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00668A]">
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Attached summary from your OHIS chat</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAttachedOhisSummary('');
                            clearSupportContext();
                          }}
                          aria-label="Remove attached OHIS chat summary"
                          className="p-1 rounded-md text-slate-500 hover:text-[#0B192C] hover:bg-white transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {attachedOhisSummary}
                      </p>
                    </div>
                  )}

                  {formError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-950 flex items-start gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-[#0B192C]">Full Name *</span>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Chinedu Okafor"
                        className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] focus:bg-white focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-[#0B192C]">Email Address *</span>
                      <input
                        type="email"
                        required
                        maxLength={160}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] focus:bg-white focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-[#0B192C]">
                        Phone or WhatsApp Number (Optional)
                      </span>
                      <input
                        type="tel"
                        maxLength={32}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. 0803 000 0000"
                        className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#F8FAFC] border border-slate-200 text-sm font-mono text-[#0F172A] focus:bg-white focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-[#0B192C]">Topic</span>
                      <select
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] focus:bg-white focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
                      >
                        {!SUPPORT_TOPICS.includes(topic) && <option value={topic}>{topic}</option>}
                        {SUPPORT_TOPICS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#0B192C]">Priority Level</span>
                    <div
                      className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-[10px] w-fit"
                      role="group"
                      aria-label="Priority Level"
                    >
                      {(['Normal', 'Urgent'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setUrgency(lvl)}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            urgency === lvl
                              ? lvl === 'Urgent'
                                ? 'bg-[#0B192C] text-white'
                                : 'bg-white text-[#0B192C] shadow-xs'
                              : 'text-slate-600 hover:text-[#0B192C]'
                          }`}
                        >
                          {lvl === 'Urgent' ? 'Urgent Deadline' : 'Normal Priority'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#0B192C]">
                      How can our human specialist help you? *
                    </span>
                    <textarea
                      required
                      rows={5}
                      maxLength={2000}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Share your service question, order ID, or deadline details so we can help right away..."
                      className="w-full px-3.5 py-3 rounded-[10px] bg-[#F8FAFC] border border-slate-200 text-sm text-[#0F172A] leading-relaxed focus:bg-white focus:border-[#00668A] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30 resize-y"
                    />
                  </label>

                  <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4">
                    <p className="text-xs text-slate-500">
                      Notifies the OHIS Cyber Space main admin inbox immediately.
                    </p>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[10px] bg-[#00668A] text-white text-sm font-semibold hover:bg-[#00516E] disabled:opacity-55 transition-colors whitespace-nowrap"
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>{submitting ? 'Sending to Human Support...' : 'Send to Human Support'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
