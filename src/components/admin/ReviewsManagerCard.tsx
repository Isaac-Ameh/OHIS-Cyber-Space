import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Lock, Star, Trash2 } from 'lucide-react';
import type { CustomerReview } from '../../data/types';
import { SafeImage } from '../SafeImage';

interface ReviewsManagerCardProps {
  reviews: CustomerReview[];
  isOwner: boolean;
  onToggleApprove: (reviewId: string, approved: boolean) => Promise<boolean>;
  onDelete: (reviewId: string) => Promise<boolean>;
}

type ReviewFilter = 'all' | 'consented' | 'live' | 'private';

function formatReviewDate(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  return new Date(parsed).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function ReviewsManagerCard({
  reviews,
  isOwner,
  onToggleApprove,
  onDelete,
}: ReviewsManagerCardProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = reviews.length;
    const consented = reviews.filter((r) => r.allowPublicTestimonial).length;
    const live = reviews.filter((r) => r.allowPublicTestimonial && r.approvedForPublic).length;
    const privateCount = reviews.filter((r) => !r.allowPublicTestimonial).length;
    const avg =
      total > 0
        ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / total).toFixed(1)
        : '—';
    return { total, consented, live, privateCount, avg };
  }, [reviews]);

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      if (filter === 'consented') return r.allowPublicTestimonial;
      if (filter === 'live') return r.allowPublicTestimonial && r.approvedForPublic;
      if (filter === 'private') return !r.allowPublicTestimonial;
      return true;
    });
  }, [reviews, filter]);

  const handleToggle = async (review: CustomerReview) => {
    setBusyId(review.id);
    try {
      await onToggleApprove(review.id, !review.approvedForPublic);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (review: CustomerReview) => {
    setBusyId(review.id);
    try {
      await onDelete(review.id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Reviews</p>
          <p className="font-display text-2xl font-bold text-[#0B192C] mt-1 tabular-nums">
            {stats.total}
          </p>
          <p className="text-xs text-slate-500 mt-1">All post-order feedback</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Average Rating</p>
          <p className="font-display text-2xl font-bold text-[#0B192C] mt-1 tabular-nums">
            {stats.avg} {stats.total > 0 ? '/ 5' : ''}
          </p>
          <p className="text-xs text-slate-500 mt-1">Verified completed orders</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Live on Homepage</p>
          <p className="font-display text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {stats.live}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {stats.consented} customer-consented total
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500">Private Feedback</p>
          <p className="font-display text-2xl font-bold text-[#00668A] mt-1 tabular-nums">
            {stats.privateCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Visible in admin portal only</p>
        </div>
      </div>

      {/* Main Reviews Inbox */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FBFE] border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B192C]">
              Customer Reviews &amp; Testimonials Inbox
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every customer review arrives here after order completion. Only reviews where the customer ticked public permission can be published to your homepage.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${stats.total})` },
                { id: 'consented', label: `Public Consent (${stats.consented})` },
                { id: 'live', label: `Live (${stats.live})` },
                { id: 'private', label: `Private (${stats.privateCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filter === tab.id
                    ? 'bg-[#0B192C] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-sky-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Star className="w-7 h-7 text-slate-300 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#0B192C]">No reviews in this view yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Whenever a customer confirms delivery on a completed order, they are automatically prompted to rate the service, leave a comment, and optionally upload a picture.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((review) => {
              const isBusy = busyId === review.id;
              const initials = review.customerName
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();

              return (
                <article
                  key={review.id}
                  className="p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-5 hover:bg-[#F8FBFE]/60 transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    {review.photoUrl ? (
                      <SafeImage
                        src={review.photoUrl}
                        alt={review.customerName}
                        className="w-12 h-12 rounded-full object-cover border-2 border-sky-200 shrink-0"
                        fallbackLabel={initials}
                      />
                    ) : (
                      <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#0B192C] text-[#38BDF8] text-xs font-bold shrink-0">
                        {initials}
                      </span>
                    )}

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                        <span className="font-semibold text-sm text-[#0B192C]">
                          {review.customerName}
                        </span>
                        {review.customerRole && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="text-slate-600">{review.customerRole}</span>
                          </>
                        )}
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono text-[#00668A] font-semibold">
                          {review.orderId}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-500">{formatReviewDate(review.createdAt)}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div
                          className="inline-flex items-center gap-0.5"
                          aria-label={`${review.rating} out of 5 stars`}
                        >
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= review.rating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-xs font-medium text-slate-600">
                          {review.serviceTitle}
                        </span>
                      </div>

                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        “{review.comment}”
                      </p>

                      {/* Permission & Publication Status */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs pt-0.5">
                        {review.allowPublicTestimonial ? (
                          review.approvedForPublic ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Published on Homepage Testimonials</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#00668A]">
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Customer allowed public use · Awaiting approval</span>
                            </span>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Private to Admin Portal only (Not for public testimonials)</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Owner Controls */}
                  {isOwner && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {review.allowPublicTestimonial && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggle(review)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-55 ${
                            review.approvedForPublic
                              ? 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                              : 'bg-[#00668A] text-white hover:bg-[#00516E]'
                          }`}
                        >
                          {review.approvedForPublic ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Unpublish</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Publish to Homepage</span>
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRemove(review)}
                        aria-label={`Delete review by ${review.customerName}`}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-500 hover:text-red-700 hover:border-red-200 disabled:opacity-55 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
