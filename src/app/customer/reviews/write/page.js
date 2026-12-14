"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";

import Link from "next/link";
import {
  useRouter,
  useSearchParams,
} from "next/navigation";

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Hammer,
  Loader2,
  RefreshCw,
  Sparkles,
  Star,
} from "lucide-react";

import { apiClient } from "@/services/api";
import { bookingService } from "@/services/bookingService";

const MAX_REVIEW_LENGTH = 500;
const ID_PATTERN = /^[a-f\d]{24}$/i;

const RATING_LABELS = [
  "",
  "Poor",
  "Fair",
  "Good",
  "Very good",
  "Excellent!",
];

// ======================================
// HELPER FUNCTIONS
// ======================================

function formatDate(date) {
  if (!date) return null;

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) {
    return null;
  }

  return value.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getDisplayValue(
  booking,
  keys,
  fallback
) {
  for (const key of keys) {
    const candidate = key
      .split(".")
      .reduce(
        (value, part) => value?.[part],
        booking
      );

    if (
      typeof candidate === "string" &&
      candidate.trim()
    ) {
      return candidate.trim();
    }
  }

  return fallback;
}

// ======================================
// REVIEW FORM CONTENT
// ======================================

function ReviewContent({ bookingId }) {
  const router = useRouter();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] =
    useState(0);

  const [reviewText, setReviewText] =
    useState("");

  const [submitting, setSubmitting] =
    useState(false);

  const [submitError, setSubmitError] =
    useState("");

  const submitLock = useRef(false);

  // ======================================
  // LOAD REAL BOOKING INFORMATION
  // ======================================

  useEffect(() => {
    if (!bookingId) {
      setBooking(null);

      setLoadError(
        "Please select a completed service from My Reviews."
      );

      setLoading(false);
      return;
    }

    if (!ID_PATTERN.test(bookingId)) {
      setBooking(null);

      setLoadError(
        "This booking could not be found. Please select a valid booking."
      );

      setLoading(false);
      return;
    }

    let active = true;

    async function loadBooking() {
      setLoading(true);
      setBooking(null);
      setLoadError("");

      try {
        const response =
          await bookingService.getBookingById(
            bookingId
          );

        const result =
          response?.data?.booking ??
          response?.data;

        if (
          !result ||
          typeof result !== "object" ||
          Array.isArray(result)
        ) {
          throw new Error(
            "Booking information unavailable"
          );
        }

        if (!active) return;

        setBooking(result);

      } catch (error) {
        if (!active) return;

        console.error(
          "Failed to load booking:",
          error
        );

        setBooking(null);

        setLoadError(
          "Unable to load your booking details. Please try again."
        );

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadBooking();

    return () => {
      active = false;
    };
  }, [bookingId, refresh]);

  // ======================================
  // BOOKING INFORMATION
  // ======================================

  const bookingStatus = String(
    booking?.booking_status ??
      booking?.status ??
      ""
  ).trim();

  const completed =
    bookingStatus.toLowerCase() === "completed";

  const serviceName = getDisplayValue(
    booking,
    [
      "service_name",
      "serviceName",
      "service.title",
      "service.name",
      "service_id.title",
      "service_id.name",
    ],
    "Booked service"
  );

  const providerName = getDisplayValue(
    booking,
    [
      "provider_name",
      "providerName",
      "provider.display_name",
      "provider.name",
      "provider_id.display_name",
      "provider_id.name",
    ],
    "Service provider"
  );

  const displayDate = formatDate(
    booking?.completed_at ??
      booking?.completedAt ??
      booking?.updated_at ??
      booking?.updatedAt
  );

  const displayRating =
    hoveredRating || rating;

  const canReview =
    Boolean(booking) &&
    !loading &&
    !loadError &&
    completed &&
    ID_PATTERN.test(bookingId);

  const canSubmit =
    canReview &&
    Number.isInteger(rating) &&
    rating >= 1 &&
    rating <= 5 &&
    reviewText.length <= MAX_REVIEW_LENGTH &&
    !submitting;

  // ======================================
  // RETRY BOOKING REQUEST
  // ======================================

  function retryBooking() {
    setLoading(true);

    setRefresh(
      (previous) => previous + 1
    );
  }

  // ======================================
  // SUBMIT REAL REVIEW
  // ======================================

  async function handleSubmit(event) {
    event.preventDefault();

    if (
      !canSubmit ||
      submitLock.current
    ) {
      return;
    }

    setSubmitError("");
    setSubmitting(true);

    submitLock.current = true;

    try {
      await apiClient("/reviews", {
        method: "POST",

        body: {
          booking_id: bookingId,
          rating_value: rating,
          review_text:
            reviewText.trim() || null,
        },
      });

      // Return to My Reviews after successful submission.

      router.replace("/customer/reviews");

    } catch (error) {
      console.error(
        "Failed to submit review:",
        error
      );

      const status =
        error?.status ??
        error?.response?.status;

      if (status === 409) {
        setSubmitError(
          "You may have already reviewed this service. Please check My Reviews."
        );

      } else if (
        status === 401 ||
        status === 403
      ) {
        setSubmitError(
          "You are not authorized to review this booking. Please check your account and booking details."
        );

      } else {
        setSubmitError(
          "Unable to submit your review. Please try again."
        );
      }

      submitLock.current = false;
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

      {/* MAIN REVIEW CARD */}

      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] border-t-4 border-t-[#F97316] bg-white shadow-sm">

        <div className="p-5 sm:p-8">

          {/* =================================
              PAGE HEADER
          ================================= */}

          <div className="flex flex-wrap items-start justify-between gap-4">

            <div className="min-w-0">

              <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
                How was your{" "}

                <span className="text-[#F97316]">
                  service?
                </span>
              </h1>

              <p className="mt-2 break-words text-sm text-[#64748B]">
                {loading
                  ? "Loading service details..."
                  : booking
                    ? serviceName
                    : "Share your experience with your completed service."}
              </p>

              {booking && (
                <p className="mt-1 break-words text-sm text-[#64748B]">
                  {providerName}

                  {displayDate && (
                    <>
                      {" • "}
                      {displayDate}
                    </>
                  )}
                </p>
              )}
            </div>

            {/* BOOKING STATUS */}

            {booking && !loading && (
              <span
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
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
                  ? "Completed"
                  : bookingStatus ||
                    "Status unavailable"}
              </span>
            )}
          </div>

          {/* =================================
              BOOKING LOADING STATE
          ================================= */}

          {loading && (
            <div
              role="status"
              className="mt-6 flex items-center justify-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-8 text-sm text-[#64748B]"
            >
              <Loader2
                size={20}
                className="animate-spin text-[#F97316]"
              />

              Loading booking details...
            </div>
          )}

          {/* =================================
              BOOKING ERROR STATE
          ================================= */}

          {!loading && loadError && (
            <div
              role="alert"
              className="mt-6 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-5"
            >
              <div className="flex items-start gap-3">

                <AlertCircle
                  size={20}
                  className="mt-0.5 shrink-0 text-[#C2410C]"
                />

                <div>
                  <p className="text-sm font-bold text-[#9A3412]">
                    Booking unavailable
                  </p>

                  <p className="mt-1 text-sm leading-6 text-[#9A3412]">
                    {loadError}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-4">

                    {ID_PATTERN.test(bookingId) && (
                      <button
                        type="button"
                        onClick={retryBooking}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#FFEDD5] px-4 py-2 text-xs font-bold text-[#C2410C] transition hover:bg-[#FED7AA]"
                      >
                        <RefreshCw size={15} />

                        Try again
                      </button>
                    )}

                    <Link
                      href="/customer/reviews"
                      className="text-sm font-semibold text-[#C2410C] hover:underline"
                    >
                      Return to My Reviews
                    </Link>

                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =================================
              PROVIDER INFORMATION
          ================================= */}

          {booking && !loading && !loadError && (
            <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">

              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#EA580C]">
                <Hammer size={24} />
              </div>

              <div className="min-w-0 flex-1">

                <p className="break-words font-bold text-[#0F172A]">
                  {providerName}
                </p>

                <p className="mt-1 text-xs text-[#64748B]">
                  {booking.booking_reference ??
                    booking.bookingReference ??
                    "Service booking"}
                </p>

              </div>

              {completed && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">

                  <CheckCircle2 size={16} />

                  Service completed
                </div>
              )}
            </div>
          )}

          {/* =================================
              INCOMPLETE BOOKING
          ================================= */}

          {booking &&
            !loading &&
            !loadError &&
            !completed && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-3 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4 text-sm text-[#9A3412]"
              >
                <AlertCircle
                  size={19}
                  className="mt-0.5 shrink-0"
                />

                <div>
                  <p className="font-semibold">
                    This service is not completed yet.
                  </p>

                  <p className="mt-1 leading-6">
                    You can submit your review once
                    the service has been completed.
                  </p>

                  <Link
                    href="/customer/reviews"
                    className="mt-3 inline-block font-semibold underline"
                  >
                    Return to My Reviews
                  </Link>
                </div>
              </div>
            )}

          {/* =================================
              REVIEW FORM

              Only available for completed bookings.
          ================================= */}

          {canReview && (
            <form
              onSubmit={handleSubmit}
              className="mt-7 space-y-7"
            >

              <fieldset
                disabled={submitting}
                className="min-w-0 space-y-7 disabled:opacity-70"
              >

                {/* STAR RATING */}

                <div className="border-t border-[#E2E8F0] pt-7">

                  <div className="rounded-xl border border-[#FFEDD5] bg-[#FFFBF7] px-3 py-6 text-center sm:px-4 sm:py-8">

                    <p
                      id="rating-label"
                      className="text-xs font-extrabold uppercase tracking-widest text-[#0F172A]"
                    >
                      Overall Rating{" "}

                      <span className="text-[#DC2626]">
                        *
                      </span>
                    </p>

                    <div
                      role="group"
                      aria-labelledby="rating-label"
                      className="mt-4 flex justify-center gap-1 sm:gap-4"
                      onMouseLeave={() =>
                        setHoveredRating(0)
                      }
                    >
                      {[1, 2, 3, 4, 5].map(
                        (value) => (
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

                            onClick={() => {
                              setRating(value);
                              setSubmitError("");
                            }}

                            aria-label={`Rate ${value} ${
                              value === 1
                                ? "star"
                                : "stars"
                            }`}

                            aria-pressed={
                              rating === value
                            }

                            className="rounded-lg p-1 transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F97316]"
                          >
                            <Star
                              strokeWidth={1.6}
                              aria-hidden="true"
                              className={`h-8 w-8 sm:h-10 sm:w-10 ${
                                value <= displayRating
                                  ? "fill-[#F97316] text-[#F97316]"
                                  : "fill-white text-[#CBD5E1]"
                              }`}
                            />
                          </button>
                        )
                      )}
                    </div>

                    <p
                      aria-live="polite"
                      className={`mt-4 text-sm font-semibold ${
                        displayRating
                          ? "text-[#EA580C]"
                          : "text-[#64748B]"
                      }`}
                    >
                      {displayRating
                        ? `${displayRating}.0 / 5.0 — ${
                            RATING_LABELS[
                              displayRating
                            ]
                          }`
                        : "Select a star to rate your experience"}
                    </p>

                  </div>
                </div>

                {/* =================================
                    WRITTEN REVIEW
                ================================= */}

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
                      Your feedback helps others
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

                    maxLength={
                      MAX_REVIEW_LENGTH
                    }

                    rows={6}

                    aria-describedby="review-help review-count"

                    placeholder="Tell us about your experience. What went well, and what could be improved?"

                    className="w-full resize-y rounded-xl border border-[#E2E8F0] bg-white p-4 text-sm leading-7 text-[#0F172A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15"
                  />

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">

                    <p id="review-help">

                      <Sparkles
                        size={13}
                        className="mr-1 inline text-[#F97316]"
                        aria-hidden="true"
                      />

                      Be specific, fair and respectful.
                    </p>

                    <span
                      id="review-count"
                      className={
                        reviewText.length ===
                        MAX_REVIEW_LENGTH
                          ? "font-semibold text-[#EA580C]"
                          : ""
                      }
                    >
                      {reviewText.length}/
                      {MAX_REVIEW_LENGTH}
                    </span>

                  </div>
                </div>

              </fieldset>

              {/* =================================
                  SUBMISSION ERROR
              ================================= */}

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]"
                >
                  <AlertCircle
                    size={18}
                    className="mt-0.5 shrink-0"
                  />

                  <span>
                    {submitError}
                  </span>

                </div>
              )}

              {/* =================================
                  FORM ACTIONS
              ================================= */}

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6">

                <p className="max-w-sm text-xs leading-5 text-[#64748B]">
                  Your honest feedback helps other
                  customers make informed decisions.
                </p>

                <div className="flex w-full flex-wrap justify-end gap-3 sm:w-auto">

                  {/* CANCEL BUTTON */}

                  {submitting ? (
                    <span
                      aria-disabled="true"
                      className="cursor-not-allowed rounded-lg border border-[#E2E8F0] bg-white px-5 py-3 text-sm font-bold text-[#334155] opacity-50"
                    >
                      Cancel
                    </span>
                  ) : (
                    <Link
                      href="/customer/reviews"
                      className="rounded-lg border border-[#E2E8F0] bg-white px-5 py-3 text-sm font-bold text-[#334155] transition hover:bg-[#F8FAFC]"
                    >
                      Cancel
                    </Link>
                  )}

                  {/* SUBMIT REVIEW BUTTON */}

                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#F97316] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#EA580C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <Loader2
                          size={17}
                          className="animate-spin"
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
          )}

        </div>
      </div>
    </div>
  );
}

// ======================================
// READ BOOKING ID FROM URL
// ======================================

function ReviewRoute() {
  const params = useSearchParams();

  const bookingId =
    params.get("bookingId")?.trim() || "";

  return (
    <ReviewContent
      key={bookingId}
      bookingId={bookingId}
    />
  );
}

// ======================================
// MAIN WRITE REVIEW PAGE
// ======================================

export default function WriteReviewPage() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="flex items-center justify-center gap-3 p-8 text-sm text-[#64748B]"
        >
          <Loader2
            size={20}
            className="animate-spin text-[#F97316]"
          />

          Loading review form...
        </div>
      }
    >
      <ReviewRoute />
    </Suspense>
  );
}