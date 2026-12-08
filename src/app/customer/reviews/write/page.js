
"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock3,
  Hammer,
  Loader2,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  ThumbsUp,
} from "lucide-react";
import { apiClient } from "@/services/api";
import { bookingService } from "@/services/bookingService";

const MAX_REVIEW_LENGTH = 500;
const ID_PATTERN = /^[a-f\d]{24}$/i;

const PRAISE_TAGS = [
  "Punctuality",
  "Quality of work",
  "Cleanliness",
  "Communication",
  "Fair Pricing",
];

const DEMO_BOOKING = {
  booking_status: "Completed",
  booking_reference: "BK-90214",
  service_name: "Plumbing Inspection & Pipe Repair",
  provider_name: "John Doe",
  completed_at: "2026-10-15T12:00:00.000Z",
};

function formatDate(date) {
  if (!date) return null;

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return null;

  return value.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getDisplayValue(booking, keys, fallback) {
  for (const key of keys) {
    const candidate = key
      .split(".")
      .reduce((value, part) => value?.[part], booking);

    if (
      typeof candidate === "string" &&
      candidate.trim()
    ) {
      return candidate;
    }
  }

  return fallback;
}

function ReviewContent() {
  const router = useRouter();
  const params = useSearchParams();

  const bookingId = params.get("bookingId")?.trim() || "";

  const preview =
    process.env.NODE_ENV === "development" && !bookingId;

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(Boolean(bookingId));
  const [loadError, setLoadError] = useState("");

  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [selectedTags, setSelectedTags] = useState([]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // ======================================
  // LOAD BOOKING INFORMATION
  // ======================================

  useEffect(() => {
    if (!bookingId) {
      setBooking(null);
      setLoadError("");
      setLoading(false);
      return;
    }

    if (!ID_PATTERN.test(bookingId)) {
      setBooking(null);
      setLoadError(
        "Invalid booking ID. Open this form from an eligible booking."
      );
      setLoading(false);
      return;
    }

    let active = true;

    setLoading(true);
    setLoadError("");

    bookingService
      .getBookingById(bookingId)
      .then((response) => {
        if (!active) return;

        const result =
          response?.data?.booking ?? response?.data;

        if (!result || typeof result !== "object") {
          throw new Error(
            "Booking information was not available."
          );
        }

        setBooking(result);
      })
      .catch((error) => {
        if (!active) return;

        setBooking(null);

        setLoadError(
          error.message || "Unable to load booking details."
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [bookingId]);

  // ======================================
  // FORM VALUES
  // ======================================

  const shownBooking = preview ? DEMO_BOOKING : booking;

  const completed =
    shownBooking?.booking_status === "Completed";

  const displayRating = hoveredRating || rating;

  const canSubmit =
    !preview &&
    !loading &&
    !loadError &&
    completed &&
    ID_PATTERN.test(bookingId) &&
    rating >= 1 &&
    !submitting;

  const serviceName = getDisplayValue(
    shownBooking,
    ["service_name", "service.title", "service.name"],
    shownBooking?.service_id
      ? `Service ${String(shownBooking.service_id).slice(-6)}`
      : "Booked service"
  );

  const providerName = getDisplayValue(
    shownBooking,
    [
      "provider_name",
      "provider.display_name",
      "provider.name",
    ],
    shownBooking?.provider_id
      ? `Provider ${String(shownBooking.provider_id).slice(-6)}`
      : "Service provider"
  );

  const displayDate = formatDate(
    shownBooking?.completed_at ??
      shownBooking?.updated_at ??
      shownBooking?.requested_at
  );

  // ======================================
  // SELECT FEEDBACK TAGS
  // ======================================

  function toggleTag(tag) {
    setSelectedTags((previous) =>
      previous.includes(tag)
        ? previous.filter((item) => item !== tag)
        : [...previous, tag]
    );
  }

  // ======================================
  // SUBMIT REVIEW
  // ======================================

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError("");

    if (!canSubmit) return;

    setSubmitting(true);

    try {
      await apiClient("/reviews", {
        method: "POST",
        body: {
          booking_id: bookingId,
          rating_value: rating,
          review_text: reviewText.trim() || null,
        },
      });

      // Successful review goes to admin moderation.
      router.push("/customer/reviews");
    } catch (error) {
      setSubmitError(
        error.message ||
          "Could not submit your review. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ======================================
  // PAGE UI
  // ======================================

  return (
    <div className="mx-auto w-full max-w-5xl pb-8">
      {/* BACK LINK */}

      <Link
        href="/customer/reviews"
        className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-[#64748B] transition hover:text-[#EA580C]"
      >
        <ArrowLeft size={17} />
        Back to My Reviews
      </Link>

      {/* DEVELOPMENT PREVIEW */}

      {preview && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-4 text-sm text-[#9A3412]">
          <Sparkles
            className="mt-0.5 shrink-0"
            size={19}
          />

          <p>
            <strong>Design preview only.</strong>{" "}
            Sample booking details are shown. Submission
            is disabled. To use a real booking, open{" "}
            <code>
              /customer/reviews/write?bookingId=REAL_MONGODB_BOOKING_ID
            </code>
            .
          </p>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] border-t-4 border-t-[#F97316] bg-white shadow-sm">
        <div className="p-5 sm:p-8">
          {/* PAGE HEADER */}

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
                How was your service?
              </h1>

              <p className="mt-1 text-sm text-[#64748B]">
                {loading
                  ? "Loading service details..."
                  : shownBooking
                    ? serviceName
                    : "Choose a completed booking to write your review"}

                {shownBooking && (
                  <>
                    {" "}
                    <span className="mx-1">•</span>{" "}
                    {providerName}
                  </>
                )}
              </p>

              {displayDate && (
                <p className="mt-1 text-sm text-[#64748B]">
                  {displayDate}
                </p>
              )}
            </div>

            {shownBooking && (
              <span
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
                  completed
                    ? "bg-[#DCFCE7] text-[#15803D]"
                    : "bg-[#FFEDD5] text-[#B45309]"
                }`}
              >
                {completed ? (
                  <CheckCircle2 size={14} />
                ) : (
                  <Clock3 size={14} />
                )}

                {completed
                  ? "Status: Completed"
                  : `Status: ${
                      shownBooking.booking_status || "Unknown"
                    }`}
              </span>
            )}
          </div>

          {/* PROVIDER INFORMATION */}

          {shownBooking && (
            <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#EA580C]">
                <Hammer size={24} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="font-bold text-[#0F172A]">
                  {providerName}
                </p>

                <p className="text-xs text-[#64748B]">
                  {shownBooking.booking_reference ||
                    "Service booking"}
                </p>
              </div>

              <div className="flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                <ShieldCheck size={16} />
                Verified booking required
              </div>
            </div>
          )}

          {/* BOOKING LOADING */}

          {loading && (
            <div className="mt-5 flex items-center gap-2 text-sm text-[#64748B]">
              <Loader2
                className="animate-spin"
                size={18}
              />

              Loading booking...
            </div>
          )}

          {/* MISSING BOOKING */}

          {!loading && !shownBooking && (
            <div className="mt-5 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4 text-sm text-[#9A3412]">
              <p className="font-semibold">
                No eligible booking selected.
              </p>

              <p className="mt-1">
                {loadError ||
                  "This form needs a booking ID. Open it from a completed booking when the booking integration is ready."}
              </p>

              <Link
                href="/customer/reviews"
                className="mt-3 inline-block font-semibold underline"
              >
                Return to My Reviews
              </Link>
            </div>
          )}

          {/* INCOMPLETE BOOKING */}

          {shownBooking &&
            !completed &&
            !preview && (
              <div className="mt-4 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-3 text-sm text-[#9A3412]">
                Reviews can only be submitted after
                service completion.
              </div>
            )}

          {/* REVIEW FORM */}

          <form
            onSubmit={handleSubmit}
            className="mt-7 space-y-7"
          >
            {/* STAR RATING */}

            <div className="border-t border-[#E2E8F0] pt-7">
              <div className="rounded-xl border border-[#FFEDD5] bg-[#FFFBF7] px-4 py-6 text-center sm:py-8">
                <p className="text-xs font-extrabold uppercase tracking-widest text-[#0F172A]">
                  Overall Rating{" "}
                  <span className="text-[#DC2626]">
                    *
                  </span>
                </p>

                <div
                  className="mt-4 flex justify-center gap-2 sm:gap-4"
                  onMouseLeave={() =>
                    setHoveredRating(0)
                  }
                >
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      type="button"
                      key={value}
                      onMouseEnter={() =>
                        setHoveredRating(value)
                      }
                      onFocus={() =>
                        setHoveredRating(value)
                      }
                      onBlur={() =>
                        setHoveredRating(0)
                      }
                      onClick={() =>
                        setRating(value)
                      }
                      aria-label={`Rate ${value} ${
                        value === 1 ? "star" : "stars"
                      }`}
                      aria-pressed={rating === value}
                      className="rounded-lg p-1 transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F97316]"
                    >
                      <Star
                        size={39}
                        strokeWidth={1.6}
                        className={
                          value <= displayRating
                            ? "fill-[#F97316] text-[#F97316]"
                            : "fill-white text-[#CBD5E1]"
                        }
                      />
                    </button>
                  ))}
                </div>

                <p className="mt-4 text-sm font-medium text-[#64748B]">
                  {rating
                    ? `${rating}.0 / 5.0 — ${
                        [
                          "",
                          "Poor",
                          "Fair",
                          "Good",
                          "Very good",
                          "Excellent!",
                        ][rating]
                      }`
                    : "Tap a star to rate"}
                </p>
              </div>
            </div>

            {/* REVIEW HIGHLIGHTS */}

            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                What went especially well?
              </h2>

              <div className="mt-3 flex flex-wrap gap-2">
                {PRAISE_TAGS.map((tag) => {
                  const chosen =
                    selectedTags.includes(tag);

                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        toggleTag(tag)
                      }
                      aria-pressed={chosen}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition ${
                        chosen
                          ? "border-[#FDBA74] bg-[#FFEDD5] text-[#9A3412]"
                          : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#FDBA74]"
                      }`}
                    >
                      {tag === "Fair Pricing" ? (
                        <Tag size={14} />
                      ) : tag ===
                        "Communication" ? (
                        <MessageSquare
                          size={14}
                        />
                      ) : (
                        <ThumbsUp size={14} />
                      )}

                      {tag}
                    </button>
                  );
                })}
              </div>

              <p className="mt-2 text-xs text-[#B45309]">
                Tag selections are UI-only for now;
                the backend does not save them yet.
              </p>
            </div>

            {/* REVIEW TEXT */}

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="review-text"
                  className="text-sm font-bold text-[#0F172A]"
                >
                  Write your review{" "}
                  <span className="font-normal text-[#64748B]">
                    (optional)
                  </span>
                </label>

                <span className="text-xs text-[#64748B]">
                  Your feedback helps the community
                </span>
              </div>

              <textarea
                id="review-text"
                value={reviewText}
                onChange={(event) =>
                  setReviewText(
                    event.target.value
                  )
                }
                maxLength={MAX_REVIEW_LENGTH}
                rows={6}
                placeholder="Tell us what went well or what could be improved about the service..."
                className="w-full resize-y rounded-xl border border-[#E2E8F0] bg-white p-4 text-sm leading-7 text-[#0F172A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
              />

              <div className="mt-1 flex items-center justify-between gap-3 text-xs text-[#64748B]">
                <p>
                  <Sparkles
                    className="mr-1 inline text-[#F97316]"
                    size={13}
                  />
                  Be specific, fair and respectful.
                </p>

                <span>
                  {reviewText.length}/
                  {MAX_REVIEW_LENGTH}
                </span>
              </div>
            </div>

            {/* WORK PHOTOS */}

            <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#E2E8F0] text-[#64748B]">
                <Camera size={21} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#0F172A]">
                  Add work photos{" "}
                  <span className="font-normal text-[#64748B]">
                    (optional)
                  </span>
                </p>

                <p className="text-xs text-[#64748B]">
                  Photo uploading will be enabled
                  when the backend upload API is
                  available.
                </p>
              </div>

              <button
                type="button"
                disabled
                className="cursor-not-allowed rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#94A3B8]"
              >
                Upload unavailable
              </button>
            </div>

            {/* ERROR MESSAGE */}

            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]"
              >
                <AlertCircle
                  size={18}
                  className="mt-0.5 shrink-0"
                />

                <span>{submitError}</span>
              </div>
            )}

            {/* FORM ACTIONS */}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-6">
              <p className="text-xs text-[#64748B]">
                Your review will be visible after
                admin approval.
              </p>

              <div className="flex gap-3">
                <Link
                  href="/customer/reviews"
                  className="rounded-lg border border-[#E2E8F0] bg-white px-5 py-3 text-sm font-bold text-[#334155] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </Link>

                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#F97316] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#EA580C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2
                        className="animate-spin"
                        size={17}
                      />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Star size={17} />
                      Submit Review
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function WriteReviewPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-[#64748B]">
          Loading review form...
        </div>
      }
    >
      <ReviewContent />
    </Suspense>
  );
}
