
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
  Star,
  Wrench,
} from "lucide-react";

import { apiClient } from "@/services/api";
import { bookingService } from "@/services/bookingService";

const OBJECT_ID = /^[0-9a-f]{24}$/i;
const PAGE_LIMIT = 50;

// =====================================
// HELPER FUNCTIONS
// =====================================

function recordId(value) {
  if (value == null) return "";

  if (typeof value === "object") {
    return recordId(
      value._id ?? value.id ?? value.$oid
    );
  }

  const id = String(value).trim();

  return OBJECT_ID.test(id)
    ? id.toLowerCase()
    : id;
}

function bookingId(booking) {
  return recordId(
    booking?._id ?? booking?.id
  );
}

function reviewBookingId(review) {
  return recordId(
    review?.bookingId ?? review?.booking_id
  );
}

// =====================================
// REVIEW STATUS
// =====================================

function reviewStatus(review) {
  const status = String(
    review?.status ??
    review?.review_status ??
    "Submitted"
  )
    .trim()
    .toLowerCase();

  if (status === "published") {
    return "Published";
  }

  if (status === "rejected") {
    return "Rejected";
  }

  if (status === "hidden") {
    return "Hidden";
  }

  if (
    status === "submitted" ||
    status === "pending" ||
    status === "pending approval" ||
    status === "pending moderation"
  ) {
    return "Pending approval";
  }

  return "Status unavailable";
}

// =====================================
// STATUS BADGE STYLES
// =====================================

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

  if (status === "Pending approval") {
    return "bg-[#FFEDD5] text-[#B45309]";
  }

  return "bg-[#F1F5F9] text-[#64748B]";
}

// =====================================
// DATE FORMATTER
// =====================================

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

// =====================================
// DISPLAY NAME HELPER
// =====================================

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
      return value.trim();
    }
  }

  return fallback;
}

// =====================================
// GET REVIEW RATING
// =====================================

function getRating(review) {
  const value =
    review?.rating ?? review?.rating_value;

  if (value == null || value === "") {
    return null;
  }

  const rating = Number(value);

  if (
    !Number.isFinite(rating) ||
    rating < 1 ||
    rating > 5
  ) {
    return null;
  }

  return rating;
}

// =====================================
// NORMALIZE BOOKINGS RESPONSE
// =====================================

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
// NORMALIZE REVIEWS RESPONSE
// =====================================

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

// =====================================
// STAR RATING COMPONENT
// =====================================

function RatingStars({ value }) {
  const rating = Number(value);

  if (
    value == null ||
    !Number.isFinite(rating) ||
    rating < 1 ||
    rating > 5
  ) {
    return (
      <span className="text-xs text-[#64748B]">
        Rating unavailable
      </span>
    );
  }

  return (
    <span
      className="inline-flex shrink-0 items-center gap-1"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((number) => (
        <Star
          key={number}
          size={17}
          aria-hidden="true"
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
// ERROR MESSAGE COMPONENT
// =====================================

function ErrorMessage({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]"
    >
      <span className="flex items-center gap-2">

        <AlertCircle
          size={18}
          className="shrink-0"
          aria-hidden="true"
        />

        {message}

      </span>

      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex items-center gap-2 font-bold underline"
      >
        <RefreshCw size={15} aria-hidden="true" />
        Retry
      </button>
    </div>
  );
}

// =====================================
// MAIN CUSTOMER REVIEWS PAGE
// =====================================

export default function CustomerReviewsPage() {

  const [reviews, setReviews] = useState([]);

  const [bookings, setBookings] = useState([]);

  const [loading, setLoading] = useState(true);

  const [reviewError, setReviewError] =
    useState("");

  const [bookingError, setBookingError] =
    useState("");

  const [filter, setFilter] =
    useState("all");

  const [refresh, setRefresh] =
    useState(0);

  // =====================================
  // FETCH CUSTOMER REVIEWS AND BOOKINGS
  //
  // No service-progress API required.
  // No customer confirmation required.
  // =====================================

  useEffect(() => {
    let alive = true;

    async function loadData() {

      setLoading(true);

      setReviewError("");

      setBookingError("");

      const [reviewResult, bookingResult] =
        await Promise.allSettled([

          Promise.resolve().then(() =>
            apiClient(
              `/reviews/me?limit=${PAGE_LIMIT}`
            )
          ),

          Promise.resolve().then(() =>
            bookingService.getBookings({
              scope: "history",
              limit: PAGE_LIMIT,
            })
          ),

        ]);

      if (!alive) return;

      // LOAD CUSTOMER REVIEWS

      try {

        if (
          reviewResult.status !== "fulfilled"
        ) {
          throw reviewResult.reason;
        }

        setReviews(
          unwrapReviews(reviewResult.value)
        );

      } catch (error) {

        console.error(
          "Failed to load customer reviews:",
          error
        );

        setReviews([]);

        setReviewError(
          "Unable to load your reviews. Please try again."
        );

      }

      // LOAD CUSTOMER BOOKINGS

      try {

        if (
          bookingResult.status !== "fulfilled"
        ) {
          throw bookingResult.reason;
        }

        setBookings(
          unwrapBookings(bookingResult.value)
        );

      } catch (error) {

        console.error(
          "Failed to load customer bookings:",
          error
        );

        setBookings([]);

        setBookingError(
          "Unable to load your completed services. Please try again."
        );

      }

      setLoading(false);
    }

    loadData();

    return () => {
      alive = false;
    };

  }, [refresh]);

  // =====================================
  // RETRY FAILED REQUESTS
  // =====================================

  function retry() {

    setLoading(true);

    setRefresh(
      (number) => number + 1
    );

  }

  // =====================================
  // BOOKING LOOKUP
  // =====================================

  const bookingById = useMemo(
    () =>
      new Map(
        bookings
          .filter(
            (booking) => bookingId(booking)
          )
          .map((booking) => [
            bookingId(booking),
            booking,
          ])
      ),
    [bookings]
  );

  // =====================================
  // FIND ALREADY REVIEWED BOOKINGS
  // =====================================

  const reviewedBookingIds = useMemo(
    () =>
      new Set(
        reviews
          .map(reviewBookingId)
          .filter(Boolean)
      ),
    [reviews]
  );

  // =====================================
  // REVIEW ELIGIBILITY
  //
  // Customer can write a review when:
  //
  // 1. Provider completes the service.
  // 2. Booking status is Completed.
  // 3. Booking has not already been reviewed.
  //
  // Customer confirmation is NOT required.
  // =====================================

  const awaitingReview = useMemo(
    () =>
      bookings.filter((booking) => {

        const id = bookingId(booking);

        const status = String(
          booking?.booking_status ??
          booking?.status ??
          ""
        )
          .trim()
          .toLowerCase();

        return (
          status === "completed" &&
          OBJECT_ID.test(id) &&
          !reviewedBookingIds.has(id)
        );

      }),

    [bookings, reviewedBookingIds]
  );

  // =====================================
  // PUBLISHED REVIEWS
  // =====================================

  const publishedReviews = useMemo(
    () =>
      reviews.filter(
        (review) =>
          reviewStatus(review) === "Published"
      ),
    [reviews]
  );

  // =====================================
  // PENDING REVIEWS
  // =====================================

  const pendingReviews = useMemo(
    () =>
      reviews.filter(
        (review) =>
          reviewStatus(review) === "Pending approval"
      ),
    [reviews]
  );

  // =====================================
  // SORT AND FILTER REVIEWS
  // =====================================

  const filteredReviews = useMemo(() => {

    const selectedReviews =
      filter === "published"
        ? publishedReviews
        : filter === "pending"
          ? pendingReviews
          : reviews;

    return [...selectedReviews].sort((a, b) => {

      const dateA =
        Date.parse(
          a.submittedAt ??
          a.submitted_at ??
          a.createdAt ??
          a.created_at
        ) || 0;

      const dateB =
        Date.parse(
          b.submittedAt ??
          b.submitted_at ??
          b.createdAt ??
          b.created_at
        ) || 0;

      return dateB - dateA;

    });

  }, [
    filter,
    reviews,
    publishedReviews,
    pendingReviews,
  ]);

  // =====================================
  // AVERAGE PUBLISHED RATING
  // =====================================

  const publishedRatings = publishedReviews
    .map(getRating)
    .filter(
      (rating) => rating !== null
    );

  const average =
    publishedRatings.length > 0

      ? publishedRatings.reduce(
          (sum, rating) => sum + rating,
          0
        ) / publishedRatings.length

      : null;

  const reviewDataAvailable =
    !loading && !reviewError;

  // =====================================
  // PAGE UI
  // =====================================

  return (
    <div className="mx-auto w-full max-w-7xl space-y-7 pb-8">

      {/* PAGE HEADER */}

      <header className="flex flex-wrap items-start justify-between gap-4">

        <div>

          <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl">

            My{" "}

            <span className="text-[#F97316]">
              Reviews
            </span>

          </h1>

          <p className="mt-2 text-sm text-[#64748B]">
            Review completed services, manage
            your ratings and submitted feedback.
          </p>

        </div>

        {/* AVERAGE RATING CARD */}

        <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">

          <Star
            className="h-6 w-6 fill-[#F97316] text-[#F97316]"
            aria-hidden="true"
          />

          <div>

            <p className="text-xs text-[#64748B]">
              Your Average Published Rating
            </p>

            <p className="text-lg font-extrabold text-[#0F172A]">

              {reviewDataAvailable &&
              average !== null
                ? average.toFixed(1)
                : "—"}

              {reviewDataAvailable && (

                <span className="ml-1 text-xs font-normal text-[#64748B]">

                  / 5.0 ({publishedRatings.length}{" "}

                  {publishedRatings.length === 1
                    ? "review"
                    : "reviews"})

                </span>

              )}

            </p>

          </div>

        </div>

      </header>

      {/* =================================
          REVIEW OVERVIEW CARDS
      ================================= */}

      <section
        className="grid gap-4 sm:grid-cols-3"
        aria-label="Review overview"
      >

        {[
          {
            label: "Published Reviews",
            count: publishedReviews.length,
            Icon: CheckCircle2,
            tone: "text-[#15803D] bg-[#DCFCE7]",
          },

          {
            label: "Pending Approval",
            count: pendingReviews.length,
            Icon: Clock3,
            tone: "text-[#B45309] bg-[#FFEDD5]",
          },

          {
            label: "Total Reviews",
            count: reviews.length,
            Icon: Star,
            tone: "text-[#F97316] bg-[#FFF7ED]",
          },

        ].map(({ label, count, Icon, tone }) => (

          <div
            key={label}
            className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm"
          >

            <div>

              <p className="text-sm text-[#64748B]">
                {label}
              </p>

              <p className="mt-2 text-3xl font-extrabold text-[#0F172A]">

                {reviewDataAvailable
                  ? count
                  : "—"}

              </p>

            </div>

            <span className={`rounded-xl p-3 ${tone}`}>

              <Icon
                size={22}
                aria-hidden="true"
              />

            </span>

          </div>

        ))}

      </section>

      {/* =================================
          COMPLETED SERVICES
      ================================= */}

      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">

        {/* SECTION HEADER */}

        <div className="flex items-center gap-2">

          <CalendarCheck2
            className="shrink-0 text-[#15803D]"
            size={22}
            aria-hidden="true"
          />

          <h2 className="text-lg font-extrabold text-[#0F172A]">
            Completed Services Awaiting Your Review
          </h2>

          {!loading &&
            !bookingError &&
            !reviewError &&
            awaitingReview.length > 0 && (

              <span className="ml-auto shrink-0 rounded-full bg-[#FFF7ED] px-3 py-1 text-xs font-semibold text-[#C2410C]">

                {awaitingReview.length}

              </span>

            )}

        </div>

        <p className="mt-1 text-sm text-[#64748B]">

          Choose a booking marked completed by the provider
          to write your review.

        </p>

        {/* LOADING STATE */}

        {loading ? (

          <p
            role="status"
            className="mt-5 text-sm text-[#64748B]"
          >

            Loading completed bookings...

          </p>

        ) : bookingError ? (

          /* BOOKING ERROR */

          <div className="mt-5">

            <ErrorMessage
              message={bookingError}
              onRetry={retry}
            />

          </div>

        ) : reviewError ? (

          /* REVIEW ERROR */

          <div className="mt-5">

            <ErrorMessage
              message="Unable to load services available for review. Please try again."
              onRetry={retry}
            />

          </div>

        ) : awaitingReview.length === 0 ? (

          /* EMPTY STATE */

          <div className="mt-5 flex items-center gap-3 rounded-xl border border-dashed border-[#FDBA74] bg-[#FFFBF5] p-4">

            <CheckCircle2
              size={20}
              className="shrink-0 text-[#15803D]"
              aria-hidden="true"
            />

            <div>

              <p className="text-sm font-semibold text-[#0F172A]">
                No services awaiting review
              </p>

              <p className="mt-1 text-xs leading-5 text-[#64748B]">

                Your completed services available for
                review will appear here.

              </p>

            </div>

          </div>

        ) : (

          /* COMPLETED BOOKING CARDS */

          <div className="mt-5 space-y-3">

            {awaitingReview.map((booking) => {

              const id = bookingId(booking);

              const name = description(
                booking,
                [
                  "service_name",
                  "serviceName",
                  "service.name",
                  "service.title",
                  "service_id.name",
                  "service_id.title",
                ],
                "Completed Service"
              );

              const provider = description(
                booking,
                [
                  "provider_name",
                  "providerName",
                  "provider.display_name",
                  "provider.name",
                  "provider_id.display_name",
                  "provider_id.name",
                ],
                "Provider details unavailable"
              );

              const bookingDate =
                booking.completed_at ??
                booking.completedAt ??
                booking.updated_at ??
                booking.updatedAt;

              return (

                <article
                  key={id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-[#FED7AA] bg-[#FFFBF5] p-4 sm:flex-row sm:items-center"
                >

                  {/* BOOKING DETAILS */}

                  <div className="flex min-w-0 items-start gap-3">

                    <span className="shrink-0 rounded-lg bg-[#FFEDD5] p-3 text-[#F97316]">

                      <Wrench
                        size={20}
                        aria-hidden="true"
                      />

                    </span>

                    <div className="min-w-0">

                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">

                        <span className="rounded-full bg-[#DCFCE7] px-2 py-1 font-bold text-[#15803D]">

                          Completed

                        </span>

                        <span>

                          {booking.booking_reference ||
                            `Booking ${id.slice(-6)}`}

                        </span>

                        {bookingDate && (

                          <span>

                            • {formatDate(bookingDate)}

                          </span>

                        )}

                      </div>

                      <h3 className="mt-2 break-words font-extrabold text-[#0F172A]">

                        {name}

                      </h3>

                      <p className="mt-1 break-words text-sm text-[#64748B]">

                        Service Provider:{" "}

                        <span className="font-semibold text-[#0F172A]">

                          {provider}

                        </span>

                      </p>

                    </div>

                  </div>

                  {/* WRITE REVIEW BUTTON */}

                  <Link
                    href={`/customer/reviews/write?bookingId=${encodeURIComponent(id)}`}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#F97316] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#EA580C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                  >

                    Write a Review

                    <ArrowRight
                      size={16}
                      aria-hidden="true"
                    />

                  </Link>

                </article>

              );

            })}

          </div>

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

          {/* REVIEW FILTER */}

          <select
            value={filter}

            onChange={(event) =>
              setFilter(event.target.value)
            }

            disabled={
              loading ||
              Boolean(reviewError)
            }

            aria-label="Filter reviews"

            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] focus:outline-[#F97316] disabled:cursor-not-allowed disabled:opacity-60"
          >

            <option value="all">

              All Reviews

              {reviewDataAvailable
                ? ` (${reviews.length})`
                : ""}

            </option>

            <option value="published">

              Published

              {reviewDataAvailable
                ? ` (${publishedReviews.length})`
                : ""}

            </option>

            <option value="pending">

              Pending

              {reviewDataAvailable
                ? ` (${pendingReviews.length})`
                : ""}

            </option>

          </select>

        </div>

        {/* LOADING REVIEWS */}

        {loading ? (

          <p
            role="status"
            className="rounded-xl border border-[#E2E8F0] bg-white p-5 text-sm text-[#64748B]"
          >

            Loading reviews...

          </p>

        ) : reviewError ? (

          /* REVIEW ERROR */

          <ErrorMessage
            message={reviewError}
            onRetry={retry}
          />

        ) : filteredReviews.length === 0 ? (

          /* EMPTY REVIEWS */

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center">

            <Star
              size={26}
              className="mx-auto mb-3 text-[#94A3B8]"
              aria-hidden="true"
            />

            <p className="text-sm font-semibold text-[#0F172A]">

              {filter === "published"
                ? "No published reviews"
                : filter === "pending"
                  ? "No pending reviews"
                  : "No reviews yet"}

            </p>

            <p className="mt-1 text-sm text-[#64748B]">

              {filter === "all"
                ? "Your submitted reviews will appear here."
                : "There are no reviews matching this filter."}

            </p>

            {filter !== "all" && (

              <button
                type="button"
                onClick={() => setFilter("all")}
                className="mt-3 text-sm font-semibold text-[#C2410C] hover:underline"
              >

                View all reviews

              </button>

            )}

          </div>

        ) : (

          /* REVIEW CARDS */

          filteredReviews.map((review) => {

            const status = reviewStatus(review);

            const id = recordId(
              review.id ?? review._id
            );

            const booking = bookingById.get(
              reviewBookingId(review)
            );

            // =================================
            // REVIEW EDITING PERMISSION
            //
            // Only pending reviews can be edited.
            // Published, rejected and hidden
            // reviews cannot be edited.
            // =================================

            const moderationStatus = String(
              review.moderationStatus ??
              review.moderation_status ??
              ""
            )
              .trim()
              .toLowerCase();

            const canEdit =
              status === "Pending approval" &&
              moderationStatus === "pending" &&
              OBJECT_ID.test(id);

            const name = description(
              review,
              [
                "serviceName",
                "service_name",
                "service.name",
                "service.title",
              ],

              description(
                booking,
                [
                  "service_name",
                  "serviceName",
                  "service.name",
                  "service.title",
                  "service_id.name",
                  "service_id.title",
                ],
                "Service Review"
              )
            );

            const provider = description(
              review,
              [
                "providerName",
                "provider_name",
                "provider.display_name",
                "provider.name",
              ],

              description(
                booking,
                [
                  "provider_name",
                  "providerName",
                  "provider.display_name",
                  "provider.name",
                  "provider_id.display_name",
                  "provider_id.name",
                ],
                "Provider details unavailable"
              )
            );

            return (

              <article
                key={
                  id ||
                  reviewBookingId(review) ||
                  review.submittedAt
                }

                className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"
              >

                {/* REVIEW HEADER */}

                <div className="flex flex-wrap items-start justify-between gap-3">

                  <div className="min-w-0">

                    <div className="flex flex-wrap items-center gap-2">

                      {/* REVIEW STATUS */}

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${badgeClass(status)}`}
                      >

                        {status}

                      </span>

                      {/* SUBMITTED DATE */}

                      <span className="text-xs text-[#64748B]">

                        {formatDate(
                          review.submittedAt ??
                          review.submitted_at ??
                          review.createdAt ??
                          review.created_at
                        )}

                      </span>

                    </div>

                    {/* SERVICE NAME */}

                    <h3 className="mt-3 break-words text-base font-extrabold text-[#0F172A] sm:text-lg">

                      {name}

                    </h3>

                    {/* PROVIDER NAME */}

                    <p className="mt-1 break-words text-sm text-[#64748B]">

                      Provider:{" "}

                      <span className="font-semibold text-[#0F172A]">

                        {provider}

                      </span>

                    </p>

                  </div>

                  {/* STAR RATING */}

                  <RatingStars
                    value={getRating(review)}
                  />

                </div>

                {/* REVIEW TEXT */}

                <p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-[#F8FAFC] p-4 text-sm leading-7 text-[#334155]">

                  {review.text ||
                    review.review_text ||
                    "No written feedback provided."}

                </p>

                {/* EDIT PENDING REVIEW BUTTON */}

                {canEdit && (

                  <div className="mt-4 flex justify-end border-t border-[#F1F5F9] pt-4">

                    <Link
                      href={`/customer/reviews/${encodeURIComponent(id)}/edit`}

                      className="inline-flex items-center gap-2 rounded-lg border border-[#FDBA74] bg-[#FFF7ED] px-4 py-2.5 text-sm font-semibold text-[#C2410C] transition hover:bg-[#FFEDD5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                    >

                      <Pencil
                        size={16}
                        aria-hidden="true"
                      />

                      Edit Review

                    </Link>

                  </div>

                )}

              </article>

            );

          })

        )}

      </section>

    </div>
  );
}
