
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Star,
  Wrench,
} from "lucide-react";

import { apiClient } from "@/services/api";
import { bookingService } from "@/services/bookingService";

const OBJECT_ID = /^[0-9a-f]{24}$/i;

// =====================================
// DEVELOPMENT PREVIEW DATA
// =====================================

const DEMO_BOOKINGS = [
  {
    _id: "507f1f77bcf86cd799439011",
    booking_reference: "BK-DEMO-01",
    booking_status: "Completed",
    service_name: "Emergency Circuit Breaker Replacement",
    provider_name: "Marcus Vance",
    updated_at: "2026-10-18T09:00:00.000Z",
  },
];

const DEMO_REVIEWS = [
  {
    id: "demo-review-1",
    bookingId: "507f1f77bcf86cd799439012",
    serviceName: "Plumbing Inspection & Pipe Repair",
    providerName: "John Doe",
    rating: 5,
    text:
      "John was an absolute lifesaver! Arrived within 30 minutes, " +
      "located the leak quickly and repaired everything neatly. " +
      "Highly recommended!",
    status: "Published",
    submittedAt: "2026-10-15T10:30:00.000Z",
  },
  {
    id: "demo-review-2",
    bookingId: "507f1f77bcf86cd799439013",
    serviceName: "Water Heater Maintenance",
    providerName: "Sarah Lin",
    rating: 4,
    text: "Friendly service and clear communication.",
    status: "Published",
    submittedAt: "2026-10-12T09:00:00.000Z",
  },
  {
    id: "demo-review-3",
    bookingId: "507f1f77bcf86cd799439014",
    serviceName: "Home Deep Cleaning",
    providerName: "CleanPro Services",
    rating: 5,
    text: "Very professional and careful cleaning service.",
    status: "Submitted",
    submittedAt: "2026-10-20T09:00:00.000Z",
  },
];

// =====================================
// HELPER FUNCTIONS
// =====================================

function recordId(value) {
  if (value == null) return "";

  if (typeof value === "object") {
    return recordId(value._id ?? value.id);
  }

  return String(value);
}

function bookingId(booking) {
  return recordId(booking?._id ?? booking?.id);
}

function reviewBookingId(review) {
  return recordId(
    review?.bookingId ?? review?.booking_id
  );
}

function reviewStatus(review) {
  const status = String(
    review?.status ??
      review?.review_status ??
      "Submitted"
  );

  if (status === "Published") return "Published";
  if (status === "Rejected") return "Rejected";
  if (status === "Hidden") return "Hidden";

  return "Pending approval";
}

function badgeClass(status) {
  if (status === "Published") {
    return "bg-[#DCFCE7] text-[#15803D]";
  }

  if (
    status === "Rejected" ||
    status === "Hidden"
  ) {
    return "bg-[#FEE2E2] text-[#DC2626]";
  }

  return "bg-[#FFEDD5] text-[#B45309]";
}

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

function description(record, keys, fallback) {
  for (const path of keys) {
    const value = path
      .split(".")
      .reduce(
        (part, key) => part?.[key],
        record
      );

    if (
      typeof value === "string" &&
      value.trim()
    ) {
      return value;
    }
  }

  return fallback;
}

function unwrapBookings(response) {
  const payload = response?.data;

  if (Array.isArray(payload)) {
    return payload;
  }

  if (Array.isArray(payload?.items)) {
    return payload.items;
  }

  if (Array.isArray(payload?.bookings)) {
    return payload.bookings;
  }

  throw new Error(
    "Unexpected bookings API response"
  );
}

// =====================================
// STAR RATING COMPONENT
// =====================================

function RatingStars({ value }) {
  const rating = Number(value) || 0;

  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((number) => (
        <Star
          key={number}
          size={17}
          className={
            number <= Math.round(rating)
              ? "fill-[#F97316] text-[#F97316]"
              : "fill-[#E2E8F0] text-[#E2E8F0]"
          }
        />
      ))}

      <span className="ml-1 text-sm font-bold text-[#0F172A]">
        {rating.toFixed(1)}
      </span>
    </span>
  );
}

// =====================================
// MAIN CUSTOMER REVIEWS PAGE
// =====================================

export default function CustomerReviewsPage() {
  const isDev =
    process.env.NODE_ENV === "development";

  const [preview, setPreview] = useState(isDev);

  const [reviews, setReviews] = useState([]);
  const [bookings, setBookings] = useState([]);

  const [loading, setLoading] = useState(!isDev);

  const [reviewError, setReviewError] = useState("");
  const [bookingError, setBookingError] = useState("");

  const [filter, setFilter] = useState("all");
  const [refresh, setRefresh] = useState(0);

  // =====================================
  // FETCH REVIEWS AND BOOKINGS
  // =====================================

  useEffect(() => {
    if (preview) {
      setLoading(false);
      return;
    }

    let alive = true;

    setLoading(true);
    setReviewError("");
    setBookingError("");

    Promise.allSettled([
      apiClient("/reviews/me?limit=50"),

      bookingService.getBookings({
        scope: "history",
        limit: 50,
      }),
    ])
      .then(([reviewResult, bookingResult]) => {
        if (!alive) return;

        // CUSTOMER REVIEWS

        if (
          reviewResult.status === "fulfilled" &&
          Array.isArray(
            reviewResult.value?.data?.reviews
          )
        ) {
          setReviews(
            reviewResult.value.data.reviews
          );
        } else {
          setReviews([]);

          setReviewError(
            reviewResult.status === "rejected"
              ? reviewResult.reason?.message ||
                  "Could not load reviews"
              : "Unexpected reviews API response"
          );
        }

        // CUSTOMER BOOKINGS

        if (
          bookingResult.status === "fulfilled"
        ) {
          try {
            setBookings(
              unwrapBookings(
                bookingResult.value
              )
            );
          } catch (error) {
            setBookings([]);
            setBookingError(error.message);
          }
        } else {
          setBookings([]);

          setBookingError(
            bookingResult.reason?.message ||
              "Could not load bookings"
          );
        }
      })
      .finally(() => {
        if (alive) {
          setLoading(false);
        }
      });

    return () => {
      alive = false;
    };
  }, [preview, refresh]);

  // =====================================
  // PREVIEW / REAL DATA
  // =====================================

  const visibleReviews = preview
    ? DEMO_REVIEWS
    : reviews;

  const visibleBookings = preview
    ? DEMO_BOOKINGS
    : bookings;

  // =====================================
  // BOOKING ELIGIBILITY (UI ONLY)
  // =====================================

  const reviewedBookingIds = useMemo(
    () =>
      new Set(
        visibleReviews
          .map(reviewBookingId)
          .filter(Boolean)
      ),
    [visibleReviews]
  );

  const awaitingReview = useMemo(
    () =>
      visibleBookings.filter(
        (booking) =>
          booking.booking_status ===
            "Completed" &&
          OBJECT_ID.test(
            bookingId(booking)
          ) &&
          !reviewedBookingIds.has(
            bookingId(booking)
          )
      ),
    [
      visibleBookings,
      reviewedBookingIds,
    ]
  );

  // =====================================
  // REVIEW STATUS FILTERING
  // =====================================

  const publishedReviews =
    visibleReviews.filter(
      (review) =>
        reviewStatus(review) ===
        "Published"
    );

  const pendingReviews =
    visibleReviews.filter(
      (review) =>
        reviewStatus(review) ===
        "Pending approval"
    );

  const filteredReviews =
    filter === "published"
      ? publishedReviews
      : filter === "pending"
        ? pendingReviews
        : visibleReviews;

  const average =
    publishedReviews.length > 0
      ? publishedReviews.reduce(
          (sum, review) =>
            sum +
            Number(
              review.rating ??
                review.rating_value ??
                0
            ),
          0
        ) / publishedReviews.length
      : 0;

  // =====================================
  // PAGE UI
  // =====================================

  return (
    <div className="mx-auto w-full max-w-7xl space-y-7 pb-8">

      {/* =================================
          PAGE HEADER
      ================================= */}

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
            My Reviews
          </h1>

          <p className="mt-2 text-sm text-[#64748B]">
            Review completed services,
            manage your ratings and
            submitted feedback.
          </p>
        </div>

        {/* AVERAGE SCORE */}

        <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <Star className="h-6 w-6 fill-[#F97316] text-[#F97316]" />

          <div>
            <p className="text-xs text-[#64748B]">
              Your Average Published Rating
            </p>

            <p className="text-lg font-extrabold text-[#0F172A]">
              {publishedReviews.length
                ? average.toFixed(1)
                : "—"}

              <span className="ml-1 text-xs font-normal text-[#64748B]">
                / 5.0 (
                {publishedReviews.length} reviews)
              </span>
            </p>
          </div>
        </div>
      </header>

      {/* =================================
          DEVELOPMENT PREVIEW
      ================================= */}

      {isDev && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-4 text-sm text-[#9A3412]">
          <span className="flex items-center gap-2">
            <ShieldCheck size={18} />

            {preview
              ? "Design Preview — sample data"
              : "Real API Data Mode"}
          </span>

          <button
            type="button"
            onClick={() => {
              setPreview(
                (value) => !value
              );

              setFilter("all");
            }}
            className="rounded-lg bg-white px-3 py-2 font-bold text-[#C2410C] hover:bg-[#FFEDD5]"
          >
            {preview
              ? "Use Real API"
              : "Show Design Preview"}
          </button>
        </div>
      )}

      {/* =================================
          OVERVIEW CARDS
      ================================= */}

      <section
        className="grid gap-4 sm:grid-cols-3"
        aria-label="Review overview"
      >
        {[
          {
            label: "Published Reviews",
            count:
              publishedReviews.length,
            Icon: CheckCircle2,
            tone:
              "text-[#15803D] bg-[#DCFCE7]",
          },
          {
            label: "Pending Approval",
            count: pendingReviews.length,
            Icon: Clock3,
            tone:
              "text-[#B45309] bg-[#FFEDD5]",
          },
          {
            label: "Total Reviews",
            count: visibleReviews.length,
            Icon: Star,
            tone:
              "text-[#F97316] bg-[#FFF7ED]",
          },
        ].map(
          ({
            label,
            count,
            Icon,
            tone,
          }) => (
            <div
              key={label}
              className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm"
            >
              <div>
                <p className="text-sm text-[#64748B]">
                  {label}
                </p>

                <p className="mt-2 text-3xl font-extrabold text-[#0F172A]">
                  {count}
                </p>
              </div>

              <span
                className={`rounded-xl p-3 ${tone}`}
              >
                <Icon size={22} />
              </span>
            </div>
          )
        )}
      </section>

      {/* =================================
          COMPLETED SERVICES
      ================================= */}

      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">

        {/* SECTION HEADER */}

        <div className="flex items-center gap-2">
          <CalendarCheck2
            className="text-[#15803D]"
            size={22}
          />

          <h2 className="text-lg font-extrabold text-[#0F172A]">
            Completed Services Awaiting Your Review
          </h2>
        </div>

        <p className="mt-1 text-sm text-[#64748B]">
          Choose a completed booking
          to write your review.
        </p>

        {/* LOADING */}

        {loading ? (
          <p className="mt-5 text-sm text-[#64748B]">
            Loading completed bookings...
          </p>
        ) : bookingError && !preview ? (

          /* BOOKING ERROR */

          <div className="mt-5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]">
            <span className="flex items-center gap-2">
              <AlertCircle size={18} />
              {bookingError}
            </span>

            <button
              type="button"
              onClick={() =>
                setRefresh(
                  (number) => number + 1
                )
              }
              className="mt-3 inline-flex items-center gap-2 font-bold underline"
            >
              <RefreshCw size={15} />
              Retry
            </button>
          </div>

        ) : reviewError && !preview ? (

          /* REVIEWS ERROR */

          <p className="mt-5 rounded-xl bg-[#FFF7ED] p-4 text-sm text-[#9A3412]">
            Reviews could not be verified.
            Review submission is unavailable
            until duplicate checks can run.
          </p>

        ) : awaitingReview.length === 0 ? (

          /* NO COMPLETED BOOKINGS */

          <div className="mt-5 rounded-xl border border-dashed border-[#FDBA74] bg-[#FFFBF5] p-5 text-sm text-[#64748B]">
            No completed bookings awaiting
            a review were found.
          </div>

        ) : (

          /* COMPLETED BOOKING CARDS */

          <div className="mt-5 space-y-3">
            {awaitingReview.map(
              (booking) => {
                const id =
                  bookingId(booking);

                const name = description(
                  booking,
                  [
                    "service_name",
                    "service.name",
                    "service.title",
                  ],
                  `Service ${
                    recordId(
                      booking.service_id
                    ).slice(-6) ||
                    "booking"
                  }`
                );

                const provider =
                  description(
                    booking,
                    [
                      "provider_name",
                      "provider.display_name",
                      "provider.name",
                    ],
                    `Provider ${
                      recordId(
                        booking.provider_id
                      ).slice(-6) ||
                      "details pending"
                    }`
                  );

                return (
                  <article
                    key={id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-[#FED7AA] bg-[#FFFBF5] p-4 sm:flex-row sm:items-center"
                  >
                    {/* BOOKING DETAILS */}

                    <div className="flex items-start gap-3">
                      <span className="rounded-lg bg-[#FFEDD5] p-3 text-[#F97316]">
                        <Wrench size={20} />
                      </span>

                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                          <span className="rounded-full bg-[#DCFCE7] px-2 py-1 font-bold text-[#15803D]">
                            Completed
                          </span>

                          <span>
                            {booking.booking_reference ||
                              `Booking ${id.slice(-6)}`}
                          </span>

                          {booking.updated_at && (
                            <span>
                              •{" "}
                              {formatDate(
                                booking.updated_at
                              )}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-2 font-extrabold text-[#0F172A]">
                          {name}
                        </h3>

                        <p className="mt-1 text-sm text-[#64748B]">
                          Service Provider:{" "}
                          <span className="font-semibold text-[#0F172A]">
                            {provider}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* WRITE REVIEW BUTTON */}

                    <Link
                      href={
                        preview
                          ? "/customer/reviews/write"
                          : `/customer/reviews/write?bookingId=${encodeURIComponent(id)}`
                      }
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#F97316] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#EA580C]"
                    >
                      Write a Review
                      <ArrowRight size={16} />
                    </Link>
                  </article>
                );
              }
            )}
          </div>
        )}

        {!preview &&
          !bookingError &&
          awaitingReview.length > 0 && (
            <p className="mt-3 text-xs text-[#64748B]">
              Final review eligibility is
              verified by the backend.
            </p>
          )}
      </section>

      {/* =================================
          REVIEW HISTORY
      ================================= */}

      <section
        className="space-y-4"
        aria-label="Your feedback"
      >
        {/* HISTORY HEADER */}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-[#0F172A]">
            Your Feedback
          </h2>

          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value)
            }
            aria-label="Filter reviews"
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] focus:outline-[#F97316]"
          >
            <option value="all">
              All Reviews (
              {visibleReviews.length})
            </option>

            <option value="published">
              Published (
              {publishedReviews.length})
            </option>

            <option value="pending">
              Pending (
              {pendingReviews.length})
            </option>
          </select>
        </div>

        {/* LOADING */}

        {loading ? (
          <p className="rounded-xl bg-white p-5 text-sm text-[#64748B]">
            Loading reviews...
          </p>

        ) : reviewError && !preview ? (

          /* ERROR */

          <div className="rounded-xl border border-[#FECACA] bg-white p-5 text-sm text-[#B91C1C]">
            {reviewError}
          </div>

        ) : filteredReviews.length === 0 ? (

          /* EMPTY REVIEWS */

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
            No reviews to display.
          </div>

        ) : (

          /* REVIEW CARDS */

          filteredReviews.map(
            (review) => {
              const status =
                reviewStatus(review);

              const id = recordId(
                review.id ??
                  review._id
              );

              const canEdit =
                status === "Published" &&
                (
                  (preview &&
                    id === "demo-review-1") ||
                  OBJECT_ID.test(id)
                );

              return (
                <article
                  key={id}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"
                >

                  {/* REVIEW HEADER */}

                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${badgeClass(status)}`}
                      >
                        {status}
                      </span>

                      <span className="ml-2 text-xs text-[#64748B]">
                        {formatDate(
                          review.submittedAt ??
                            review.submitted_at
                        )}
                      </span>

                      <h3 className="mt-3 text-base font-extrabold text-[#0F172A] sm:text-lg">
                        {review.serviceName ||
                          (review.serviceId
                            ? `Service ${recordId(review.serviceId).slice(-6)}`
                            : "Service Review")}
                      </h3>

                      <p className="mt-1 text-sm text-[#64748B]">
                        Provider:{" "}
                        <span className="font-semibold text-[#0F172A]">
                          {review.providerName ||
                            (review.providerId
                              ? `Provider ${recordId(review.providerId).slice(-6)}`
                              : "Details pending")}
                        </span>
                      </p>
                    </div>

                    {/* STARS */}

                    <RatingStars
                      value={
                        review.rating ??
                        review.rating_value
                      }
                    />
                  </div>

                  {/* REVIEW TEXT */}

                  <p className="mt-4 whitespace-pre-wrap rounded-xl bg-[#F8FAFC] p-4 text-sm leading-7 text-[#334155]">
                    {review.text ||
                      review.review_text ||
                      "No written feedback provided."}
                  </p>

                  {/* =================================
                      EDIT REVIEW BUTTON
                  ================================= */}

                  {canEdit && (
                    <div className="mt-4 flex justify-end border-t border-[#F1F5F9] pt-4">
                      <Link
                        href={`/customer/reviews/${encodeURIComponent(id)}/edit`}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#FDBA74] bg-[#FFF7ED] px-4 py-2.5 text-sm font-semibold text-[#C2410C] transition hover:bg-[#FFEDD5]"
                      >
                        <Pencil size={16} />

                        Edit Review
                      </Link>
                    </div>
                  )}
                </article>
              );
            }
          )
        )}
      </section>
    </div>
  );
}
