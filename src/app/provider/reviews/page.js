
"use client";

import { useEffect, useMemo, useState } from "react";

import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";

import { apiClient } from "@/services/api";
import { providerService } from "@/services/providerService";

const PAGE_SIZE = 10;
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const RATINGS = [5, 4, 3, 2, 1];

// ========================================
// FORMAT DATE
// ========================================

function formatDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Colombo",
      });
}

// ========================================
// STAR RATING COMPONENT
// ========================================

function Stars({ value, size = 18 }) {
  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          aria-hidden="true"
          className={
            star <= Math.round(value)
              ? "fill-[#F97316] text-[#F97316]"
              : "fill-[#E2E8F0] text-[#CBD5E1]"
          }
        />
      ))}
    </span>
  );
}

// ========================================
// CUSTOMER REVIEW CARD
// ========================================

function ReviewCard({ review }) {

  // Retrieve the actual customer name
  // from the backend response.

  const customerName =
    typeof review.customerName === "string"
      ? review.customerName.trim()
      : "";

  // Generate customer initials.
  // Example: Kamal Perera -> KP

  const initials = customerName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  return (
    <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">

      {/* REVIEW HEADER */}

      <div className="flex flex-wrap items-start justify-between gap-4">

        {/* CUSTOMER INFORMATION */}

        <div className="flex min-w-0 items-center gap-3">

          {/* CUSTOMER INITIALS */}

          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFF7ED] text-[#F97316]">

            {initials ? (
              <span className="font-bold">
                {initials}
              </span>
            ) : (
              <MessageSquareText
                size={21}
                aria-hidden="true"
              />
            )}

          </div>

          {/* CUSTOMER NAME AND DATE */}

          <div className="min-w-0">

            <h3 className="font-bold text-[#0F172A]">
              {customerName ||
                "Customer name unavailable"}
            </h3>

            <p className="mt-1 text-xs text-[#64748B]">

              {formatDate(review.submittedAt)}

              {review.serviceId &&
                ` · Service #${review.serviceId.slice(-6)}`}

            </p>

          </div>

        </div>

        {/* CUSTOMER RATING */}

        <div className="flex items-center gap-2">

          <Stars value={review.rating} />

          <span className="font-bold text-[#0F172A]">
            {review.rating.toFixed(1)}
          </span>

        </div>

      </div>

      {/* CUSTOMER FEEDBACK */}

      <p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-[#F8FAFC] p-4 text-sm leading-7 text-[#334155]">

        {review.text?.trim() ||
          "Customer left a rating without written feedback."}

      </p>

      {/* REVIEW STATUS */}

      <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#15803D]">

        <CheckCircle2
          size={14}
          aria-hidden="true"
        />

        Published

      </span>

    </article>
  );
}

// ========================================
// MAIN PROVIDER REVIEWS PAGE
// ========================================

export default function ProviderReviewsPage() {

  // ========================================
  // REVIEW STATES
  // ========================================

  const [reviews, setReviews] = useState([]);

  const [summary, setSummary] = useState(null);

  const [providerName, setProviderName] =
    useState("");

  const [total, setTotal] = useState(0);

  const [page, setPage] = useState(1);

  const [refreshKey, setRefreshKey] =
    useState(0);

  // ========================================
  // LOADING AND ERROR STATES
  // ========================================

  const [loading, setLoading] =
    useState(true);

  const [error, setError] = useState("");

  // ========================================
  // SEARCH AND FILTER STATES
  // ========================================

  const [search, setSearch] = useState("");

  const [ratingFilter, setRatingFilter] =
    useState("all");

  // ========================================
  // FETCH PROVIDER REVIEWS
  //
  // Only the logged-in provider's
  // approved and published reviews.
  //
  // Customer names are included.
  // ========================================

  useEffect(() => {

    let active = true;

    async function loadReviews() {

      setLoading(true);
      setError("");

      try {

        // Get authenticated provider profile.

        const profile =
          await providerService.getMyProfile();

        if (!active) return;

        const providerId = String(
          profile?.id ??
          profile?._id ??
          ""
        );

        if (!OBJECT_ID.test(providerId)) {
          throw new Error(
            "Provider profile is unavailable."
          );
        }

        // ========================================
        // FETCH REVIEWS AND RATING SUMMARY
        // ========================================

        const [
          listResponse,
          summaryResponse,
        ] = await Promise.all([

          // Protected provider reviews API.
          // Includes customer names.

          apiClient(
            `/reviews/provider/me?page=${page}&limit=${PAGE_SIZE}`,
            {
              cache: "no-store",
            }
          ),

          // Existing provider rating API.

          apiClient(
            `/reviews/providers/${providerId}/summary`,
            {
              cache: "no-store",
            }
          ),

        ]);

        if (!active) return;

        const list = listResponse?.data;

        const stats = summaryResponse?.data;

        // ========================================
        // VALIDATE API RESPONSE
        // ========================================

        if (
          !Array.isArray(list?.reviews) ||
          !stats ||
          !Number.isInteger(list.total) ||
          list.total < 0 ||
          !Number.isInteger(stats.reviewCount) ||
          stats.reviewCount < 0 ||
          !Number.isFinite(stats.averageRating) ||
          stats.averageRating < 0 ||
          stats.averageRating > 5
        ) {
          throw new Error(
            "Unexpected reviews API response."
          );
        }

        // Verify that all reviews belong to
        // the authenticated provider.

        const validReviews = list.reviews.every(
          (review) =>

            OBJECT_ID.test(
              String(review?.id ?? "")
            ) &&

            String(
              review.providerId
            ).toLowerCase() ===
              providerId.toLowerCase() &&

            Number.isInteger(review.rating) &&

            review.rating >= 1 &&

            review.rating <= 5 &&

            (
              review.text == null ||
              typeof review.text === "string"
            )
        );

        if (!validReviews) {
          throw new Error(
            "Invalid review information."
          );
        }

        // ========================================
        // STORE PROVIDER INFORMATION
        // ========================================

        setProviderName(

          profile.business_name ||

          [
            profile.first_name,
            profile.last_name,
          ]
            .filter(Boolean)
            .join(" ") ||

          ""
        );

        setSummary(stats);

        setTotal(list.total);

        // ========================================
        // VALIDATE PAGINATION
        // ========================================

        const lastPage = Math.max(
          1,
          Math.ceil(list.total / PAGE_SIZE)
        );

        if (page > lastPage) {

          setReviews([]);

          setPage(lastPage);

          return;
        }

        // Store actual database reviews.

        setReviews(list.reviews);

        setLoading(false);

      } catch (err) {

        if (!active) return;

        setReviews([]);

        setSummary(null);

        setTotal(0);

        setError(

          err?.status === 401

            ? "Your session has expired. Please sign in again."

            : err?.status === 403

              ? "You do not have access to these reviews."

              : "Unable to load your reviews. Please try again."
        );

        setLoading(false);
      }
    }

    loadReviews();

    return () => {
      active = false;
    };

  }, [page, refreshKey]);

  // ========================================
  // PAGINATION
  // ========================================

  const pageCount = Math.max(
    1,
    Math.ceil(total / PAGE_SIZE)
  );

  // ========================================
  // RATING BREAKDOWN
  //
  // Based on current page reviews.
  // ========================================

  const breakdown = useMemo(

    () =>
      RATINGS.map((stars) => ({

        stars,

        count: reviews.filter(
          (review) => review.rating === stars
        ).length,

      })),

    [reviews]
  );

  // ========================================
  // SEARCH AND FILTER REVIEWS
  //
  // Search by customer name,
  // review text or service ID.
  // ========================================

  const filteredReviews = useMemo(() => {

    const query =
      search.trim().toLowerCase();

    return reviews.filter((review) =>

      (
        ratingFilter === "all" ||
        review.rating === Number(ratingFilter)
      ) &&

      (
        !query ||

        [
          review.customerName,
          review.text,
          review.serviceId,
        ].some((value) =>

          String(value ?? "")
            .toLowerCase()
            .includes(query)
        )
      )
    );

  }, [reviews, search, ratingFilter]);

  // ========================================
  // REFRESH REVIEWS
  // ========================================

  function refresh() {

    setLoading(true);

    setRefreshKey(
      (value) => value + 1
    );
  }

  // ========================================
  // CHANGE PAGE
  // ========================================

  function changePage(nextPage) {

    if (
      loading ||
      nextPage < 1 ||
      nextPage > pageCount
    ) {
      return;
    }

    setSearch("");

    setRatingFilter("all");

    setLoading(true);

    setPage(nextPage);
  }

  // ========================================
  // SUMMARY STATES
  // ========================================

  const ready =
    !loading &&
    !error &&
    Boolean(summary);

  const hasRating =
    ready &&
    summary.reviewCount > 0;

  // ========================================
  // MAIN PAGE UI
  // ========================================

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-8">

      {/* ========================================
          PAGE HEADER
      ======================================== */}

      <header className="flex flex-wrap items-start justify-between gap-4">

        <div>

          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">

            Ratings &amp;{" "}

            <span className="text-[#F97316]">
              Reviews
            </span>

          </h1>

          <p className="mt-2 text-sm text-[#64748B]">
            View customer feedback and your
            service reputation.
          </p>

          {providerName && (

            <p className="mt-1 text-sm font-semibold text-[#C2410C]">
              {providerName}
            </p>

          )}

        </div>

        {/* REFRESH BUTTON */}

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] hover:bg-[#FFF7ED] disabled:opacity-50"
        >

          <RefreshCw
            size={17}
            className={
              loading ? "animate-spin" : ""
            }
          />

          Refresh

        </button>

      </header>

      {/* ========================================
          ERROR MESSAGE
      ======================================== */}

      {error && (

        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]"
        >

          <span className="flex items-center gap-2">

            <AlertCircle size={18} />

            {error}

          </span>

          <button
            type="button"
            onClick={refresh}
            className="font-semibold underline"
          >

            Try again

          </button>

        </div>

      )}

      {/* ========================================
          RATING SUMMARY CARDS
      ======================================== */}

      <section
        className="grid gap-4 md:grid-cols-3"
        aria-label="Rating overview"
      >

        {/* OVERALL AVERAGE RATING */}

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm md:col-span-2">

          <p className="text-sm font-semibold text-[#64748B]">

            Overall Public Rating

          </p>

          <div className="mt-3 flex flex-wrap items-center gap-5">

            <p className="text-4xl font-extrabold text-[#0F172A]">

              {hasRating
                ? summary.averageRating.toFixed(1)
                : "—"}

              <span className="ml-1 text-base font-medium text-[#64748B]">
                / 5.0
              </span>

            </p>

            <div className="space-y-1">

              {hasRating && (

                <Stars
                  value={summary.averageRating}
                  size={24}
                />

              )}

              <p className="text-xs text-[#64748B]">

                {ready && !hasRating

                  ? "No published ratings yet"

                  : "Based on all published reviews"}

              </p>

            </div>

          </div>

        </div>

        {/* TOTAL PUBLISHED REVIEWS */}

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm">

          <div className="flex items-center justify-between gap-3">

            <p className="text-sm font-semibold text-[#64748B]">

              Published Reviews

            </p>

            <span className="rounded-xl bg-[#FFF7ED] p-3 text-[#F97316]">

              <MessageSquareText size={22} />

            </span>

          </div>

          <p className="mt-2 text-3xl font-extrabold text-[#0F172A]">

            {ready
              ? summary.reviewCount
              : "—"}

          </p>

          <p className="mt-1 text-xs text-[#64748B]">

            Approved by the administrator

          </p>

        </div>

      </section>

      {/* ========================================
          RATING BREAKDOWN
      ======================================== */}

      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">

        <div className="flex flex-wrap items-center justify-between gap-2">

          <h2 className="text-lg font-extrabold text-[#0F172A]">

            Ratings Breakdown

          </h2>

          <p className="text-xs text-[#64748B]">

            {ready

              ? `Based on ${reviews.length} reviews on this page`

              : "Rating distribution unavailable"}

          </p>

        </div>

        {ready && (

          <div className="mt-5 space-y-3">

            {breakdown.map(
              ({ stars, count }) => (

                <div
                  key={stars}
                  className="flex items-center gap-3"
                >

                  {/* STAR NUMBER */}

                  <span className="flex w-10 shrink-0 items-center gap-1 text-sm font-semibold text-[#334155]">

                    {stars}

                    <Star
                      size={14}
                      className="fill-[#F97316] text-[#F97316]"
                    />

                  </span>

                  {/* RATING PROGRESS BAR */}

                  <div
                    className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#F1F5F9]"
                    aria-hidden="true"
                  >

                    <div
                      className="h-full rounded-full bg-[#F97316]"

                      style={{
                        width: `${
                          reviews.length

                            ? count /
                              reviews.length *
                              100

                            : 0
                        }%`,
                      }}
                    />

                  </div>

                  {/* REVIEW COUNT */}

                  <span className="w-8 text-right text-xs font-semibold text-[#64748B]">

                    {count}

                  </span>

                </div>

              )
            )}

          </div>

        )}

      </section>

      {/* ========================================
          MODERATION INFORMATION
      ======================================== */}

      <div className="flex items-start gap-3 rounded-xl border border-[#FED7AA] bg-[#FFFBF5] p-4 text-sm text-[#9A3412]">

        <ShieldCheck
          size={20}
          className="shrink-0"
        />

        <p>

          Only admin-approved published reviews
          are visible here. Pending, rejected
          and hidden reviews are not included
          in your public rating.

        </p>

      </div>

      {/* ========================================
          CUSTOMER REVIEWS SECTION
      ======================================== */}

      <section
        className="space-y-4"
        aria-label="Customer reviews"
      >

        {/* SECTION HEADER */}

        <div className="flex flex-wrap items-end justify-between gap-3">

          <div>

            <h2 className="text-lg font-extrabold text-[#0F172A]">

              Customer Feedback

            </h2>

            <p className="mt-1 text-xs text-[#64748B]">

              Search and filter reviews on
              the current page.

            </p>

          </div>

          {/* ========================================
              SEARCH AND RATING FILTERS
          ======================================== */}

          <div className="flex w-full flex-wrap gap-2 sm:w-auto">

            {/* SEARCH INPUT */}

            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 focus-within:border-[#F97316]">

              <Search
                size={17}
                className="shrink-0 text-[#94A3B8]"
              />

              <input
                value={search}

                onChange={(event) =>
                  setSearch(event.target.value)
                }

                placeholder="Search name or feedback..."

                aria-label="Search feedback on current page"

                className="min-w-0 w-full py-2.5 text-sm outline-none sm:w-44"
              />

              {search && (

                <button
                  type="button"

                  onClick={() =>
                    setSearch("")
                  }

                  aria-label="Clear search"
                >

                  <X size={15} />

                </button>

              )}

            </div>

            {/* RATING FILTER */}

            <select
              value={ratingFilter}

              onChange={(event) =>
                setRatingFilter(
                  event.target.value
                )
              }

              aria-label="Filter by rating"

              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm font-semibold text-[#334155]"
            >

              <option value="all">

                All Ratings

              </option>

              {RATINGS.map((rating) => (

                <option
                  key={rating}
                  value={rating}
                >

                  {rating}{" "}

                  {rating === 1
                    ? "Star"
                    : "Stars"}

                </option>

              ))}

            </select>

          </div>

        </div>

        {/* ========================================
            LOADING STATE
        ======================================== */}

        {loading ? (

          <div
            role="status"

            className="flex items-center justify-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-10 text-sm text-[#64748B]"
          >

            <Loader2
              size={20}
              className="animate-spin text-[#F97316]"
            />

            Loading reviews...

          </div>

        ) : error ? null :

          filteredReviews.length === 0 ? (

          /* ========================================
              EMPTY STATE
          ======================================== */

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center">

            <Star
              size={34}
              className="mx-auto text-[#FDBA74]"
            />

            <p className="mt-3 font-bold text-[#0F172A]">

              {total === 0

                ? "No published reviews yet"

                : "No matching reviews"}

            </p>

            <p className="mt-1 text-sm text-[#64748B]">

              {total === 0

                ? "Approved customer feedback will appear here."

                : "Try changing the search or rating filter."}

            </p>

            {(search ||
              ratingFilter !== "all") && (

              <button
                type="button"

                onClick={() => {
                  setSearch("");
                  setRatingFilter("all");
                }}

                className="mt-3 text-sm font-semibold text-[#C2410C] hover:underline"
              >

                Clear filters

              </button>

            )}

          </div>

        ) : (

          /* ========================================
              DISPLAY CUSTOMER REVIEWS
          ======================================== */

          filteredReviews.map((review) => (

            <ReviewCard
              key={review.id}
              review={review}
            />

          ))

        )}

        {/* ========================================
            PAGINATION
        ======================================== */}

        {ready && total > 0 && (

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">

            <span>

              {filteredReviews.length} shown
              on page {page} · {total} published reviews

            </span>

            <div className="flex items-center gap-2">

              {/* PREVIOUS PAGE */}

              <button
                type="button"

                onClick={() =>
                  changePage(page - 1)
                }

                disabled={page <= 1}

                aria-label="Previous page"

                className="rounded-lg border border-[#E2E8F0] bg-white p-2 hover:bg-[#FFF7ED] disabled:opacity-40"
              >

                <ChevronLeft size={17} />

              </button>

              {/* PAGE NUMBER */}

              <span className="rounded-lg bg-[#F97316] px-3 py-2 font-bold text-white">

                {page} / {pageCount}

              </span>

              {/* NEXT PAGE */}

              <button
                type="button"

                onClick={() =>
                  changePage(page + 1)
                }

                disabled={page >= pageCount}

                aria-label="Next page"

                className="rounded-lg border border-[#E2E8F0] bg-white p-2 hover:bg-[#FFF7ED] disabled:opacity-40"
              >

                <ChevronRight size={17} />

              </button>

            </div>

          </div>

        )}

      </section>

    </div>
  );
}
