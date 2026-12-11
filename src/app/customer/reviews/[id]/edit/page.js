
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  ImagePlus,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Star,
  Wrench,
} from "lucide-react";
import { apiClient } from "@/services/api";

const MAX_LENGTH = 500;
const OBJECT_ID = /^[0-9a-f]{24}$/i;

const TAGS = [
  "Punctuality",
  "Quality of work",
  "Cleanliness",
  "Communication",
  "Fair Pricing",
  "Tool Preparedness",
];

// Development preview data only
const DEMO_REVIEW = {
  id: "demo-review-1",
  bookingId: "507f1f77bcf86cd799439012",
  serviceName: "Plumbing Inspection & Pipe Repair",
  providerName: "John Doe",
  rating: 5,
  text:
    "John was an absolute lifesaver! Arrived within 30 minutes " +
    "of booking, found the concealed leak, repaired the pipe " +
    "joint, and left everything spotless. Highly recommended!",
  status: "Published",
  submittedAt: "2026-10-15T10:30:00.000Z",
  highlights: [
    "Punctuality",
    "Quality of work",
    "Cleanliness",
  ],
};

// ========================================
// HELPERS
// ========================================

function formatDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getId(value) {
  if (value == null) return "";

  if (typeof value === "object") {
    return getId(value._id ?? value.id);
  }

  return String(value);
}

function normalizeReview(value) {
  return {
    id: getId(value.id ?? value._id),

    bookingId: getId(
      value.bookingId ?? value.booking_id
    ),

    serviceName: value.serviceName ?? "",
    providerName: value.providerName ?? "",

    serviceId: getId(
      value.serviceId ?? value.service_id
    ),

    providerId: getId(
      value.providerId ?? value.provider_id
    ),

    rating:
      Number(value.rating ?? value.rating_value) || 0,

    text: value.text ?? value.review_text ?? "",

    status:
      value.status ??
      value.review_status ??
      "Submitted",

    submittedAt:
      value.submittedAt ??
      value.submitted_at ??
      null,

    highlights: Array.isArray(value.highlights)
      ? value.highlights
      : [],
  };
}

// ========================================
// EDIT REVIEW PAGE
// ========================================

export default function EditReviewPage() {
  const params = useParams();

  const reviewId = String(params?.id ?? "");

  const isDemo =
    process.env.NODE_ENV === "development" &&
    reviewId === "demo-review-1";

  // Original review
  const [review, setReview] = useState(null);

  // Editable fields
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [tags, setTags] = useState([]);

  // Page states
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  // ========================================
  // LOAD REVIEW
  // ========================================

  useEffect(() => {
    let active = true;

    function load(data) {
      const normalized = normalizeReview(data);

      setReview(normalized);
      setRating(normalized.rating);
      setReviewText(normalized.text);
      setTags(normalized.highlights);
      setShowPreview(false);
    }

    if (isDemo) {
      load(DEMO_REVIEW);
      setLoading(false);

      return () => {
        active = false;
      };
    }

    if (!OBJECT_ID.test(reviewId)) {
      setReview(null);
      setError(
        "Invalid review ID. Open a review from My Reviews."
      );
      setLoading(false);

      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError("");

    // Existing backend currently provides
    // GET /api/reviews/me, not GET /api/reviews/:id
    apiClient("/reviews/me?limit=50")
      .then((response) => {
        if (!active) return;

        const items = response?.data?.reviews;

        if (!Array.isArray(items)) {
          throw new Error(
            "Unexpected response from reviews API."
          );
        }

        const found = items.find(
          (item) =>
            getId(item.id ?? item._id) === reviewId
        );

        if (!found) {
          throw new Error(
            "Review not found in your recent reviews. " +
            "A single-review API is needed for older reviews."
          );
        }

        load(found);
      })
      .catch((err) => {
        if (!active) return;

        setReview(null);
        setError(
          err.message || "Unable to load your review."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isDemo, reviewId]);

  // ========================================
  // CHECK IF FORM CHANGED
  // ========================================

  const changes = useMemo(() => {
    if (!review) return false;

    return (
      rating !== review.rating ||
      reviewText !== review.text ||
      tags.join("|") !== review.highlights.join("|")
    );
  }, [rating, reviewText, tags, review]);

  // ========================================
  // TAG SELECTION
  // ========================================

  function toggleTag(tag) {
    setTags((existing) =>
      existing.includes(tag)
        ? existing.filter((item) => item !== tag)
        : [...existing, tag]
    );

    setShowPreview(false);
  }

  // ========================================
  // RESET FORM
  // ========================================

  function resetForm() {
    if (!review) return;

    setRating(review.rating);
    setReviewText(review.text);
    setTags(review.highlights);
    setShowPreview(false);
  }

  // ========================================
  // REVIEW STATUS
  // ========================================

  const status =
    review?.status === "Published"
      ? "Published"
      : review?.status === "Hidden"
        ? "Hidden"
        : review?.status === "Rejected"
          ? "Rejected"
          : "Pending approval";

  // ========================================
  // PAGE UI
  // ========================================

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 pb-10">

      {/* BACK BUTTON */}

      <Link
        href="/customer/reviews"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#64748B] hover:text-[#EA580C]"
      >
        <ArrowLeft size={17} />
        Back to My Reviews
      </Link>

      {/* INFORMATION BANNER */}

      <div className="flex items-start gap-3 rounded-xl border border-[#FED7AA] bg-[#FFF0E6] px-4 py-4 text-sm text-[#9A3412]">
        <ShieldCheck
          size={20}
          className="mt-0.5 shrink-0"
        />

        <div>
          <p className="font-extrabold">
            Editing a Review — UI Preview
          </p>

          <p className="mt-1 leading-6">
            You can edit the form and preview changes
            here, but they are <strong>not saved</strong>.
            The backend needs a review-update API and
            a confirmed moderation policy before
            saving is enabled.
          </p>
        </div>
      </div>

      {/* DEVELOPMENT PREVIEW NOTICE */}

      {isDemo && (
        <p className="rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-4 py-3 text-xs font-semibold text-[#9A3412]">
          Development preview — sample review,
          not a real customer review.
        </p>
      )}

      {/* LOADING */}

      {loading ? (
        <div className="flex items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-8 text-sm text-[#64748B]">
          <Loader2
            size={20}
            className="animate-spin"
          />
          Loading review...
        </div>

      ) : error ? (

        /* ERROR */

        <div
          role="alert"
          className="flex gap-3 rounded-xl border border-[#FECACA] bg-white p-5 text-sm text-[#B91C1C]"
        >
          <AlertCircle
            size={20}
            className="shrink-0"
          />

          {error}
        </div>

      ) : review ? (

        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">

          {/* PAGE HEADER */}

          <div className="flex flex-wrap items-center justify-between gap-4 bg-[#FAFAFF] px-5 py-6 sm:px-8">

            <div>
              <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#B45309]">
                <ShieldCheck size={15} />
                Verified Service Feedback
              </p>

              <h1 className="mt-2 text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
                Edit Your Review
              </h1>

              <p className="mt-1 text-sm text-[#64748B]">
                {review.serviceName ||
                  (review.serviceId
                    ? `Service ${review.serviceId.slice(-6)}`
                    : "Service review")}

                {" · "}

                {formatDate(review.submittedAt)}
              </p>
            </div>

            {/* PROVIDER INFO */}

            <div className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
              <span className="rounded-lg bg-[#FFEDD5] p-3 text-[#F97316]">
                <Wrench size={20} />
              </span>

              <div>
                <p className="text-sm font-bold text-[#0F172A]">
                  {review.providerName ||
                    (review.providerId
                      ? `Provider ${review.providerId.slice(-6)}`
                      : "Provider details pending")}
                </p>

                <span
                  className={`text-xs font-bold ${
                    status === "Published"
                      ? "text-[#15803D]"
                      : "text-[#B45309]"
                  }`}
                >
                  {status}
                </span>

                {review.bookingId && (
                  <p className="text-xs text-[#64748B]">
                    Booking #{review.bookingId.slice(-6)}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* FORM CONTENT */}

          <div className="space-y-8 p-5 sm:p-8">

            {/* STAR RATING */}

            <section
              className="rounded-xl bg-[#F7F7FF] p-5 sm:p-6"
              aria-label="Overall rating"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">

                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wide text-[#334155]">
                    Overall Experience Rating
                  </p>

                  <div
                    className="mt-3 flex gap-2"
                    aria-label="Choose rating"
                  >
                    {[1, 2, 3, 4, 5].map((number) => (
                      <button
                        type="button"
                        key={number}
                        onClick={() => {
                          setRating(number);
                          setShowPreview(false);
                        }}
                        aria-label={`Rate ${number} stars`}
                        aria-pressed={rating === number}
                        className="rounded-md p-1 transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-[#F97316]"
                      >
                        <Star
                          size={31}
                          className={
                            number <= rating
                              ? "fill-[#F97316] text-[#F97316]"
                              : "fill-white text-[#CBD5E1]"
                          }
                        />
                      </button>
                    ))}
                  </div>

                  <p className="mt-2 text-xs text-[#64748B]">
                    Click any star to update the draft score
                  </p>
                </div>

                {/* SCORE DISPLAY */}

                <div className="rounded-xl bg-white px-4 py-3 text-right shadow-sm">
                  <span className="text-xl font-extrabold text-[#EA580C]">
                    {rating.toFixed(1)}
                  </span>

                  <span className="text-sm text-[#64748B]">
                    {" "}/ 5.0
                  </span>

                  <p className="text-xs font-semibold text-[#B45309]">
                    {[
                      "",
                      "Poor",
                      "Fair",
                      "Good",
                      "Very Good",
                      "Excellent",
                    ][rating]}
                  </p>
                </div>
              </div>
            </section>

            {/* POSITIVE FEEDBACK TAGS */}

            <section>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-[#0F172A]">
                  What went especially well?
                </h2>

                <span className="text-xs text-[#64748B]">
                  Select all that apply
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {TAGS.map((tag) => {
                  const selected = tags.includes(tag);

                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleTag(tag)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        selected
                          ? "border-[#FDBA74] bg-[#FFDDCA] text-[#9A3412]"
                          : "border-[#E2E8F0] bg-[#F7F7FF] text-[#475569] hover:border-[#FDBA74]"
                      }`}
                    >
                      {selected ? "✓ " : "+ "}
                      {tag}
                    </button>
                  );
                })}
              </div>

              <p className="mt-2 text-xs text-[#B45309]">
                Highlight tags are UI-only until
                backend support is added.
              </p>
            </section>

            {/* DETAILED REVIEW */}

            <section>
              <div className="mb-2 flex flex-wrap items-end justify-between gap-2">

                <div>
                  <label
                    htmlFor="review-text"
                    className="text-sm font-extrabold text-[#0F172A]"
                  >
                    Detailed Review
                  </label>

                  <p className="mt-1 text-xs text-[#64748B]">
                    Share an honest experience with
                    other customers.
                  </p>
                </div>

                <span className="text-xs text-[#64748B]">
                  {reviewText.length} / {MAX_LENGTH} characters
                </span>
              </div>

              <textarea
                id="review-text"
                rows={6}
                maxLength={MAX_LENGTH}
                value={reviewText}
                onChange={(event) => {
                  setReviewText(event.target.value);
                  setShowPreview(false);
                }}
                placeholder="Tell others about your experience..."
                className="w-full resize-y rounded-xl border border-[#E2E8F0] bg-white p-4 text-sm leading-7 text-[#0F172A] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
              />
            </section>

            {/* PHOTOS */}

            <section className="border-t border-[#E2E8F0] pt-7">
              <h2 className="text-sm font-extrabold text-[#0F172A]">
                Attached Work Photos
              </h2>

              <p className="mt-1 text-xs text-[#64748B]">
                Up to five images in the design.
                Photo upload API is not yet implemented.
              </p>

              <div className="mt-4 flex min-h-32 items-center justify-center gap-3 rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F7F7FF] p-5 text-center text-sm text-[#64748B]">
                <ImagePlus
                  size={26}
                  className="text-[#F97316]"
                />

                <span>
                  Photo uploads unavailable until
                  backend integration
                </span>
              </div>
            </section>

            {/* UNSAVED PREVIEW */}

            {showPreview && (
              <section
                className="rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-5"
                aria-live="polite"
              >
                <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#9A3412]">
                  <CheckCircle2 size={18} />
                  Unsaved Changes Preview
                </h2>

                <p className="mt-2 text-sm font-semibold text-[#0F172A]">
                  Rating: {rating}/5
                </p>

                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#334155]">
                  {reviewText.trim() || "No written review"}
                </p>

                <p className="mt-2 text-xs text-[#B45309]">
                  Tags:{" "}
                  {tags.length
                    ? tags.join(", ")
                    : "None"}

                  {" · "}Not saved to MongoDB
                </p>
              </section>
            )}

            {/* ACTION BUTTONS */}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-6">

              <span className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
                <Clock3 size={16} />
                {changes
                  ? "Unsaved local changes"
                  : "No changes yet"}
              </span>

              <div className="flex flex-wrap gap-2">

                <Link
                  href="/customer/reviews"
                  className="rounded-lg border border-[#E2E8F0] px-4 py-2.5 text-sm font-bold text-[#334155] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </Link>

                <button
                  type="button"
                  disabled={!changes}
                  onClick={resetForm}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] px-4 py-2.5 text-sm font-bold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-50"
                >
                  <RotateCcw size={16} />
                  Reset
                </button>

                <button
                  type="button"
                  disabled={!changes}
                  onClick={() => setShowPreview(true)}
                  className="rounded-lg bg-[#F97316] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#EA580C] disabled:opacity-50"
                >
                  Preview Changes
                </button>

                <button
                  type="button"
                  disabled
                  title="Review edit API not implemented"
                  className="cursor-not-allowed rounded-lg bg-[#CBD5E1] px-4 py-2.5 text-sm font-bold text-[#475569]"
                >
                  Save Changes (API pending)
                </button>
              </div>
            </div>
          </div>
        </div>

      ) : null}
    </div>
  );
}
