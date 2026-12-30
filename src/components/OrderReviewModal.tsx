import React, { useRef, useState } from 'react';
import { Camera, CheckCircle2, Star, Trash2, X } from 'lucide-react';
import type { CustomerReview } from '../data/types';
import { SafeImage } from './SafeImage';

interface OrderReviewModalProps {
  orderId: string;
  serviceTitle: string;
  existingReview?: CustomerReview;
  onClose: () => void;
  onUploadPhoto: (file: File) => Promise<{ ok: boolean; photoUrl?: string; error?: string }>;
  onSubmit: (payload: {
    orderId: string;
    rating: number;
    comment: string;
    customerRole?: string;
    photoUrl?: string;
    allowPublicTestimonial: boolean;
  }) => Promise<{ ok: boolean; review?: CustomerReview; error?: string }>;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Needs improvement',
  2: 'Below expectations',
  3: 'Good service',
  4: 'Very good service',
  5: 'Excellent experience',
};

export function OrderReviewModal({
  orderId,
  serviceTitle,
  existingReview,
  onClose,
  onUploadPhoto,
  onSubmit,
}: OrderReviewModalProps) {
  const [rating, setRating] = useState<number>(existingReview?.rating ?? 5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState<string>(existingReview?.comment ?? '');
  const [customerRole, setCustomerRole] = useState<string>(existingReview?.customerRole ?? '');
  const [photoUrl, setPhotoUrl] = useState<string>(existingReview?.photoUrl ?? '');
  const [allowPublicTestimonial, setAllowPublicTestimonial] = useState<boolean>(
    existingReview?.allowPublicTestimonial ?? false
  );
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedDone, setSubmittedDone] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please choose a PNG, JPG, or WebP picture.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Picture must be 2 MB or smaller.');
      return;
    }
    setUploadingPhoto(true);
    try {
      const result = await onUploadPhoto(file);
      if (result.ok && result.photoUrl) {
        setPhotoUrl(result.photoUrl);
      } else {
        setError(result.error || 'Could not upload your picture right now.');
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (comment.trim().length < 5) {
      setError('Please tell us a few words about how the service went.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await onSubmit({
        orderId,
        rating,
        comment: comment.trim(),
        customerRole: customerRole.trim() || undefined,
        photoUrl: photoUrl.trim() || undefined,
        allowPublicTestimonial,
      });
      if (res.ok) {
        setSubmittedDone(true);
      } else {
        setError(res.error || 'Could not submit your review right now.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeStar = hoverRating || rating;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-review-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#F8FBFE] border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00668A]">
              Order Completed · {orderId}
            </p>
            <h2
              id="order-review-modal-title"
              className="font-display text-lg font-bold text-[#0B192C] mt-0.5"
            >
              How was your experience?
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 truncate">{serviceTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review window"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedDone ? (
          <div className="p-7 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-bold text-[#0B192C]">
                Thank you for sharing your feedback
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
                {allowPublicTestimonial
                  ? 'Your review has been sent to the OHIS Cyber Space team and may be featured in our Testimonials section once approved.'
                  : 'Your feedback has been sent privately to the OHIS Cyber Space team to help us keep improving.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-[10px] bg-[#0B192C] text-white text-sm font-semibold hover:bg-[#00668A] transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleFormSubmit} className="p-6 space-y-5 overflow-y-auto">
            {/* Star Rating */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#0B192C]">
                Rate this service
              </label>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      aria-label={`${star} star${star === 1 ? '' : 's'}`}
                      aria-checked={rating === star}
                      role="radio"
                      className="p-1 rounded-md focus:outline-none focus:ring-2 focus:ring-[#00668A]"
                    >
                      <Star
                        className={`w-7 h-7 transition-colors ${
                          star <= activeStar
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <span className="text-xs font-semibold text-[#00668A]">
                  {RATING_LABELS[activeStar]}
                </span>
              </div>
            </div>

            {/* Comment */}
            <div className="space-y-1.5">
              <label htmlFor="review-comment" className="block text-xs font-semibold text-[#0B192C]">
                Tell us how the service went <span className="text-red-500">*</span>
              </label>
              <textarea
                id="review-comment"
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={1000}
                placeholder="Share what stood out — turnaround speed, accuracy, communication, or anything we can do even better..."
                className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#F8FBFE] border border-slate-200 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#00668A] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Role / Subtitle + Optional Photo */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-7 space-y-1.5">
                <label htmlFor="review-role" className="block text-xs font-semibold text-[#0B192C]">
                  Your role or city <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="review-role"
                  type="text"
                  value={customerRole}
                  onChange={(e) => setCustomerRole(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. Final-Year Student · Lagos"
                  className="w-full px-3.5 py-2 rounded-[10px] bg-[#F8FBFE] border border-slate-200 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#00668A] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="sm:col-span-5 space-y-1.5">
                <span className="block text-xs font-semibold text-[#0B192C]">
                  Your picture <span className="text-slate-400 font-normal">(optional)</span>
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handlePhotoChange}
                />
                <div className="flex items-center gap-2.5">
                  {photoUrl ? (
                    <>
                      <SafeImage
                        src={photoUrl}
                        alt="Your uploaded review picture"
                        className="w-10 h-10 rounded-full object-cover border border-sky-300 shrink-0"
                        fallbackLabel="You"
                      />
                      <button
                        type="button"
                        onClick={() => setPhotoUrl('')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:text-red-700 hover:border-red-200"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[10px] bg-[#F8FBFE] border border-dashed border-slate-300 text-xs font-semibold text-[#00668A] hover:border-[#00668A] hover:bg-sky-50/50 disabled:opacity-55 transition-colors"
                    >
                      <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{uploadingPhoto ? 'Uploading...' : 'Add Photo'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Subtle Public Testimonial Permission Opt-In */}
            <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 cursor-pointer hover:border-sky-300 transition-colors">
              <input
                type="checkbox"
                checked={allowPublicTestimonial}
                onChange={(e) => setAllowPublicTestimonial(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#00668A] focus:ring-[#00668A]"
              />
              <span className="space-y-0.5">
                <span className="block text-xs font-semibold text-[#0B192C]">
                  Allow OHIS Cyber Space to feature my review (and photo, if attached) publicly in the Testimonials section
                </span>
                <span className="block text-[11px] text-slate-500 leading-relaxed">
                  Optional — if left unchecked, your review stays private and is shared only with the OHIS Cyber Space team.
                </span>
              </span>
            </label>

            {error && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-[10px] text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Maybe Later
              </button>
              <button
                type="submit"
                disabled={submitting || uploadingPhoto}
                className="px-5 py-2.5 rounded-[10px] bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#00668A] disabled:opacity-55 transition-colors"
              >
                {submitting ? 'Sending review...' : 'Submit Review'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
