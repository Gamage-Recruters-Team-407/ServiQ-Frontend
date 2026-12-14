"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import Link from "next/link";
import {
  useParams,
  useRouter,
} from "next/navigation";

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Star,
  Wrench,
} from "lucide-react";

import { apiClient } from "@/services/api";

const MAX_LENGTH = 500;
const OBJECT_ID = /^[0-9a-f]{24}$/i;

const RATING_LABELS = [
  "",
  "Poor",
  "Fair",
  "Good",
  "Very Good",
  "Excellent",
];

// ========================================
// HELPER FUNCTIONS
// ========================================

function formatDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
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
    return getId(
      value._id ?? value.id ?? value.$oid
    );
  }

  const id = String(value).trim();

  return OBJECT_ID.test(id)
    ? id.toLowerCase()
    : id;
}

function getDisplayValue(
  record,
  keys,
  fallback
) {
  for (const key of keys) {
    const value = key
      .split(".")
      .reduce(
        (current, part) => current?.[part],
        record
      );

    if (
      typeof value === "string" &&
      value.trim()
    ) {
      return value.trim();
    }
  }

  return fallback;
}

function getReviewStatus(value) {
  const status = String(value ?? "")
    .trim()
    .toLowerCase();

  if (status === "published") {
    return "Published";
  }

  if (status === "hidden") {
    return "Hidden";
  }

  if (status === "rejected") {
    return "Rejected";
  }

  if (
    status === "submitted" ||
    status === "pending" ||
    status === "pending approval"
  ) {
    return "Pending approval";
  }

  return "Status unavailable";
}

function normalizeReview(value) {
  const rating = Number(
    value.rating ?? value.rating_value
  );

  const text =
    value.text ?? value.review_text ?? "";

  return {
    id: getId(value.id ?? value._id),

    bookingId: getId(
      value.bookingId ?? value.booking_id
    ),

    serviceName: getDisplayValue(
      value,
      [
        "serviceName",
        "service_name",
        "service.name",
        "service.title",
        "service_id.name",
        "service_id.title",
        "serviceId.name",
      ],
      "Service Review"
    ),

    providerName: getDisplayValue(
      value,
      [
        "providerName",
        "provider_name",
        "provider.display_name",
        "provider.name",
        "provider_id.display_name",
        "provider_id.name",
        "providerId.name",
      ],
      "Service Provider"
    ),

    rating:
      Number.isInteger(rating) &&
      rating >= 1 &&
      rating <= 5
        ? rating
        : 0,

    text:
      typeof text === "string" ? text : "",

    status: getReviewStatus(
      value.status ?? value.review_status
    ),

    submittedAt:
      value.submittedAt ??
      value.submitted_at ??
      value.createdAt ??
      value.created_at ??
      null,
  };
}

function unwrapReviews(response) {
  const payload = response?.data;

  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.reviews)) {
    return payload.reviews;
  }

  if (Array.isArray(payload?.items)) {
    return payload.items;
  }

  throw new Error(
    "Unexpected reviews API response"
  );
}

// ========================================
// EDIT REVIEW CONTENT
// ========================================

function EditReviewContent({ reviewId }) {
  const router = useRouter();

  // Original review

  const [review, setReview] = useState(null);

  // Editable fields

  const [rating, setRating] = useState(0);

  const [hoveredRating, setHoveredRating] =
    useState(0);

  const [reviewText, setReviewText] =
    useState("");

  // Page states

  const [loading, setLoading] =
    useState(true);

  const [loadError, setLoadError] =
    useState("");

  const [submitError, setSubmitError] =
    useState("");

  const [saving, setSaving] =
    useState(false);

  const [refresh, setRefresh] =
    useState(0);

  const saveLock = useRef(false);

  // ========================================
  // LOAD REAL CUSTOMER REVIEW
  // ========================================

  useEffect(() => {
    let active = true;

    if (!OBJECT_ID.test(reviewId)) {
      setReview(null);

      setLoadError(
        "This review could not be found. Please select a valid review from My Reviews."
      );

      setLoading(false);

      return () => {
        active = false;
      };
    }

    async function loadReview() {
      setLoading(true);
      setLoadError("");
      setSubmitError("");
      setReview(null);

      try {
        const response = await apiClient(
          "/reviews/me?limit=50"
        );

        const items = unwrapReviews(response);

        const found = items.find(
          (item) =>
            getId(item?.id ?? item?._id) ===
            reviewId
        );

        if (!active) return;

        if (!found) {
          setLoadError(
            "This review is unavailable or could not be found in your review history."
          );

          return;
        }

        const normalized =
          normalizeReview(found);

        setReview(normalized);

        setRating(normalized.rating);

        setReviewText(normalized.text);

        setHoveredRating(0);

      } catch (error) {
        if (!active) return;

        console.error(
          "Failed to load review:",
          error
        );

        setReview(null);

        setLoadError(
          "Unable to load your review. Please try again."
        );

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadReview();

    return () => {
      active = false;
    };
  }, [reviewId, refresh]);

  // ========================================
  // REVIEW FORM VALIDATION
  // ========================================

  const hasChanges =
    Boolean(review) &&
    (
      rating !== review.rating ||
      reviewText.trim() !== review.text.trim()
    );

  const canEdit =
    Boolean(review) &&
    review.status === "Published" &&
    !loading &&
    !loadError;

  const canSave =
    canEdit &&
    hasChanges &&
    Number.isInteger(rating) &&
    rating >= 1 &&
    rating <= 5 &&
    reviewText.length <= MAX_LENGTH &&
    !saving;

  const displayRating =
    hoveredRating || rating;

  const submittedDate = formatDate(
    review?.submittedAt
  );

  // ========================================
  // RETRY LOADING
  // ========================================

  function retryLoad() {
    setLoading(true);

    setRefresh(
      (previous) => previous + 1
    );
  }

  // ========================================
  // RESET FORM
  // ========================================

  function resetForm() {
    if (!review || saving) return;

    setRating(review.rating);

    setReviewText(review.text);

    setHoveredRating(0);

    setSubmitError("");
  }

  // ========================================
  // SAVE REVIEW TO BACKEND
  // ========================================

  async function handleSave(event) {
    event.preventDefault();

    if (
      !canSave ||
      saveLock.current
    ) {
      return;
    }

    saveLock.current = true;

    setSaving(true);

    setSubmitError("");

    try {
      await apiClient(
        `/reviews/${encodeURIComponent(reviewId)}`,
        {
          method: "PATCH",

          body: {
            rating_value: rating,

            review_text:
              reviewText.trim() || null,
          },
        }
      );

      // Return after successful update.

      router.replace("/customer/reviews");

    } catch (error) {
      console.error(
        "Failed to update review:",
        error
      );

      const status = Number(
        error?.status ??
        error?.response?.status
      );

      if (status === 401) {
        setSubmitError(
          "Your session has expired. Please sign in again."
        );

      } else if (status === 403) {
        setSubmitError(
          "You do not have permission to edit this review."
        );

      } else if (status === 404) {
        setSubmitError(
          "This review is no longer available. Please return to My Reviews."
        );

      } else if (status === 409) {
        setSubmitError(
          "This review cannot currently be edited. Please return to My Reviews and check its status."
        );

      } else if (
        status === 400 ||
        status === 422
      ) {
        setSubmitError(
          "Please check your rating and written feedback before saving."
        );

      } else {
        setSubmitError(
          "Unable to save your changes. Please try again."
        );
      }

      saveLock.current = false;

      setSaving(false);
    }
  }

  // ========================================
  // CANCEL EDITING
  // ========================================

  function handleCancel() {
    if (saving) return;

    if (
      hasChanges &&
      !window.confirm(
        "You have unsaved changes. Discard them?"
      )
    ) {
      return;
    }

    router.push("/customer/reviews");
  }

  // ========================================
  // PAGE UI
  // ========================================

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 pb-10">

      {/* BACK BUTTON */}

      <button
        type="button"
        onClick={handleCancel}
        disabled={saving}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#64748B] transition hover:text-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <ArrowLeft size={17} />

        Back to My Reviews
      </button>

      {/* =================================
          LOADING STATE
      ================================= */}

      {loading ? (
        <div
          role="status"
          className="flex items-center justify-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-8 text-sm text-[#64748B]"
        >
          <Loader2
            size={21}
            className="animate-spin text-[#F97316]"
          />

          Loading your review...
        </div>

      ) : loadError ? (

        /* =================================
           ERROR STATE
        ================================= */

        <div
          role="alert"
          className="rounded-2xl border border-[#FECACA] bg-white p-5 sm:p-6"
        >
          <div className="flex items-start gap-3">

            <AlertCircle
              size={21}
              className="mt-0.5 shrink-0 text-[#DC2626]"
            />

            <div>
              <h2 className="text-sm font-bold text-[#B91C1C]">
                Review unavailable
              </h2>

              <p className="mt-1 text-sm leading-6 text-[#64748B]">
                {loadError}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-4">

                {OBJECT_ID.test(reviewId) && (
                  <button
                    type="button"
                    onClick={retryLoad}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#FFF7ED] px-4 py-2 text-sm font-semibold text-[#C2410C] transition hover:bg-[#FFEDD5]"
                  >
                    <RefreshCw size={15} />

                    Try again
                  </button>
                )}

                <Link
                  href="/customer/reviews"
                  className="text-sm font-semibold text-[#64748B] hover:text-[#EA580C]"
                >
                  Return to My Reviews
                </Link>

              </div>
            </div>
          </div>
        </div>

      ) : review ? (

        /* =================================
           MAIN REVIEW CARD
        ================================= */

        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] border-t-4 border-t-[#F97316] bg-white shadow-sm">

          {/* =================================
              PAGE HEADER
          ================================= */}

          <div className="flex flex-wrap items-center justify-between gap-5 border-b border-[#E2E8F0] bg-[#FFFCF9] px-5 py-6 sm:px-8">

            <div className="min-w-0">

              <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
                Edit Your{" "}

                <span className="text-[#F97316]">
                  Review
                </span>
              </h1>

              <p className="mt-2 text-sm text-[#64748B]">
                Update your rating and feedback
                about this service.
              </p>

              <p className="mt-3 break-words text-sm font-semibold text-[#334155]">
                {review.serviceName}
              </p>

              {submittedDate && (
                <p className="mt-1 text-xs text-[#64748B]">
                  Reviewed on {submittedDate}
                </p>
              )}

            </div>

            {/* =================================
                PROVIDER INFORMATION
            ================================= */}

            <div className="flex min-w-0 items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-sm">

              <span className="shrink-0 rounded-lg bg-[#FFEDD5] p-3 text-[#F97316]">

                <Wrench
                  size={20}
                  aria-hidden="true"
                />

              </span>

              <div className="min-w-0">

                <p className="break-words text-sm font-bold text-[#0F172A]">
                  {review.providerName}
                </p>

                {review.bookingId && (
                  <p className="mt-1 text-xs text-[#64748B]">
                    Booking #
                    {review.bookingId.slice(-6)}
                  </p>
                )}

                <span
                  className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${
                    review.status === "Published"
                      ? "bg-[#DCFCE7] text-[#15803D]"
                      : review.status === "Hidden" ||
                          review.status === "Rejected"
                        ? "bg-[#FEE2E2] text-[#B91C1C]"
                        : "bg-[#FFF7ED] text-[#B45309]"
                  }`}
                >
                  {review.status === "Published" ? (
                    <CheckCircle2 size={13} />
                  ) : (
                    <Clock3 size={13} />
                  )}

                  {review.status}
                </span>

              </div>
            </div>
          </div>

          {/* =================================
              REVIEW FORM
          ================================= */}

          <form
            onSubmit={handleSave}
            className="space-y-7 p-5 sm:p-8"
          >

            {/* REVIEW NOT EDITABLE */}

            {!canEdit && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4 text-sm text-[#9A3412]"
              >
                <AlertCircle
                  size={19}
                  className="mt-0.5 shrink-0"
                />

                <div>
                  <p className="font-semibold">
                    This review cannot currently be edited.
                  </p>

                  <p className="mt-1 leading-6">
                    Only published reviews are available
                    for editing.
                  </p>
                </div>
              </div>
            )}

            <fieldset
              disabled={!canEdit || saving}
              className="min-w-0 space-y-7 disabled:opacity-70"
            >

              {/* =================================
                  OVERALL STAR RATING
              ================================= */}

              <section
                aria-labelledby="rating-heading"
                className="rounded-xl border border-[#FFEDD5] bg-[#FFFBF7] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-5">

                  <div>

                    <h2
                      id="rating-heading"
                      className="text-xs font-extrabold uppercase tracking-widest text-[#334155]"
                    >
                      Overall Experience Rating

                      <span className="ml-1 text-[#DC2626]">
                        *
                      </span>
                    </h2>

                    <div
                      role="group"
                      aria-labelledby="rating-heading"
                      onMouseLeave={() =>
                        setHoveredRating(0)
                      }
                      className="mt-3 flex gap-1 sm:gap-3"
                    >
                      {[1, 2, 3, 4, 5].map(
                        (number) => (
                          <button
                            type="button"
                            key={number}

                            onMouseEnter={() =>
                              setHoveredRating(number)
                            }

                            onFocus={() =>
                              setHoveredRating(number)
                            }

                            onBlur={() =>
                              setHoveredRating(0)
                            }

                            onClick={() => {
                              setRating(number);
                              setSubmitError("");
                            }}

                            aria-label={`Rate ${number} ${
                              number === 1
                                ? "star"
                                : "stars"
                            }`}

                            aria-pressed={
                              rating === number
                            }

                            className="rounded-lg p-1 transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F97316] disabled:cursor-not-allowed disabled:hover:scale-100"
                          >
                            <Star
                              aria-hidden="true"
                              strokeWidth={1.6}
                              className={`h-8 w-8 sm:h-10 sm:w-10 ${
                                number <= displayRating
                                  ? "fill-[#F97316] text-[#F97316]"
                                  : "fill-white text-[#CBD5E1]"
                              }`}
                            />

                          </button>
                        )
                      )}
                    </div>

                    <p className="mt-2 text-xs text-[#64748B]">
                      Select a star to update your rating.
                    </p>

                  </div>

                  {/* RATING SCORE */}

                  <div
                    aria-live="polite"
                    className="min-w-28 rounded-xl border border-[#FFEDD5] bg-white px-5 py-3 text-center shadow-sm"
                  >
                    <span className="text-2xl font-extrabold text-[#EA580C]">
                      {displayRating
                        ? displayRating.toFixed(1)
                        : "—"}
                    </span>

                    <span className="text-sm text-[#64748B]">
                      {" "}/ 5.0
                    </span>

                    <p className="mt-1 text-xs font-semibold text-[#B45309]">
                      {RATING_LABELS[displayRating] ||
                        "Select rating"}
                    </p>

                  </div>

                </div>
              </section>

              {/* =================================
                  WRITTEN REVIEW
              ================================= */}

              <section>

                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">

                  <div>

                    <label
                      htmlFor="review-text"
                      className="text-sm font-extrabold text-[#0F172A]"
                    >
                      Your Review{" "}

                      <span className="font-normal text-[#64748B]">
                        (optional)
                      </span>
                    </label>

                    <p
                      id="review-help"
                      className="mt-1 text-xs text-[#64748B]"
                    >
                      Share your honest experience
                      with other customers.
                    </p>

                  </div>

                  <span
                    id="review-count"
                    className={`text-xs ${
                      reviewText.length >= MAX_LENGTH
                        ? "font-semibold text-[#EA580C]"
                        : "text-[#64748B]"
                    }`}
                  >
                    {reviewText.length} / {MAX_LENGTH}
                  </span>

                </div>

                <textarea
                  id="review-text"

                  rows={7}

                  maxLength={MAX_LENGTH}

                  value={reviewText}

                  aria-describedby="review-help review-count"

                  onChange={(event) => {
                    setReviewText(
                      event.target.value
                    );

                    setSubmitError("");
                  }}

                  placeholder="Tell others about your experience..."

                  className="w-full resize-y rounded-xl border border-[#E2E8F0] bg-white p-4 text-sm leading-7 text-[#0F172A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15 disabled:cursor-not-allowed disabled:bg-[#F8FAFC]"
                />

                <p className="mt-2 text-xs text-[#64748B]">
                  Please keep your feedback specific,
                  fair and respectful.
                </p>

              </section>

            </fieldset>

            {/* =================================
                SUBMISSION ERROR
            ================================= */}

            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]"
              >
                <AlertCircle
                  size={19}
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

              {/* UNSAVED CHANGES STATUS */}

              <div
                aria-live="polite"
                className={`inline-flex items-center gap-2 text-xs font-medium ${
                  hasChanges
                    ? "text-[#B45309]"
                    : "text-[#64748B]"
                }`}
              >
                {saving ? (
                  <Loader2
                    size={16}
                    className="animate-spin"
                  />
                ) : hasChanges ? (
                  <Clock3 size={16} />
                ) : (
                  <CheckCircle2
                    size={16}
                    className="text-[#15803D]"
                  />
                )}

                {saving
                  ? "Saving your changes..."
                  : hasChanges
                    ? "You have unsaved changes"
                    : "No unsaved changes"}
              </div>

              {/* ACTION BUTTONS */}

              <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">

                {/* CANCEL */}

                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={saving}
                  className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-bold text-[#334155] transition hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                {/* RESET */}

                <button
                  type="button"
                  onClick={resetForm}
                  disabled={
                    !hasChanges ||
                    !canEdit ||
                    saving
                  }
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-bold text-[#334155] transition hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RotateCcw size={16} />

                  Reset
                </button>

                {/* SAVE CHANGES */}

                <button
                  type="submit"
                  disabled={!canSave}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#EA580C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F97316] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2
                        size={17}
                        className="animate-spin"
                      />

                      Saving...
                    </>
                  ) : (
                    <>
                      <Save size={17} />

                      Save Changes
                    </>
                  )}
                </button>

              </div>
            </div>
          </form>
        </div>

      ) : null}
    </div>
  );
}

// ========================================
// MAIN EDIT REVIEW PAGE
// ========================================

export default function EditReviewPage() {
  const params = useParams();

  const reviewId =
    typeof params?.id === "string"
      ? getId(params.id)
      : "";

  return (
    <EditReviewContent
      key={reviewId}
      reviewId={reviewId}
    />
  );
}