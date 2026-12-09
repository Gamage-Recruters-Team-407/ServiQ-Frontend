
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Star,
  TrendingUp,
} from "lucide-react";

import { apiClient } from "@/services/api";
import { providerService } from "@/services/providerService";

const PAGE_SIZE = 10;
const OBJECT_ID = /^[a-f\d]{24}$/i;
const IS_DEV = process.env.NODE_ENV === "development";

// =====================================
// DEVELOPMENT PREVIEW DATA ONLY
// =====================================

const DEMO_REVIEWS = [
  {
    id: "demo-1",
    rating: 5,
    text: "Excellent work! Arrived on time and fixed the leak quickly.",
    serviceId: "plumbing",
    submittedAt: "2026-10-18T09:00:00Z",
  },
  {
    id: "demo-2",
    rating: 4,
    text: "Professional and friendly. The repair was completed neatly.",
    serviceId: "maintenance",
    submittedAt: "2026-10-15T13:30:00Z",
  },
  {
    id: "demo-3",
    rating: 3,
    text: "The work was good, but the appointment started later than expected.",
    serviceId: "inspection",
    submittedAt: "2026-10-12T08:00:00Z",
  },
];

const DEMO_SUMMARY = {
  averageRating: 4.0,
  reviewCount: 3,
};

// =====================================
// HELPERS
// =====================================

function formatDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

// =====================================
// STAR RATING COMPONENT
// =====================================

function Stars({ value = 0, size = 17 }) {
  const rating = Math.max(
    0,
    Math.min(5, Number(value) || 0)
  );

  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          strokeWidth={1.7}
          className={
            star <= Math.round(rating)
              ? "fill-[#F97316] text-[#F97316]"
              : "fill-[#E2E8F0] text-[#CBD5E1]"
          }
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

// =====================================
// CUSTOMER REVIEW CARD
// =====================================

function ReviewCard({ review }) {
  const rating =
    Number(review.rating ?? review.rating_value) || 0;

  const serviceId = String(
    review.serviceId ?? review.service_id ?? ""
  );

  return (
    <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF7ED] text-[#C2410C]">
            <MessageSquareText size={21} />
          </div>

          <div>
            <p className="font-bold text-[#0F172A]">
              Customer feedback
            </p>

            <p className="text-xs text-[#64748B]">
              {formatDate(
                review.submittedAt ?? review.submitted_at
              )}

              {serviceId
                ? ` · Service ${serviceId.slice(-6)}`
                : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Stars value={rating} />

          <span className="text-sm font-extrabold text-[#0F172A]">
            {rating.toFixed(1)}
          </span>
        </div>
      </div>

      <p className="mt-4 whitespace-pre-wrap rounded-xl bg-[#F8FAFC] p-4 text-sm leading-7 text-[#334155]">
        {review.text ??
          review.review_text ??
          "Customer left a rating without written feedback."}
      </p>

      <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-[#15803D]">
        <CheckCircle2 size={15} />
        Published review
      </div>
    </article>
  );
}

// =====================================
// PROVIDER REVIEWS PAGE
// =====================================

export default function ProviderReviewsPage() {
  const [preview, setPreview] = useState(IS_DEV);

  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const [reviews, setReviews] = useState([]);

  const [summary, setSummary] = useState({
    averageRating: 0,
    reviewCount: 0,
  });

  const [providerName, setProviderName] = useState("");
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(!IS_DEV);
  const [error, setError] = useState("");

  const [ratingFilter, setRatingFilter] = useState("all");
  const [search, setSearch] = useState("");

  // =====================================
  // FETCH PROVIDER REVIEWS
  // =====================================

  useEffect(() => {
    if (preview) {
      setLoading(false);
      setError("");
      return;
    }

    let active = true;

    async function loadProviderReviews() {
      setLoading(true);
      setError("");

      try {
        // Get logged-in provider's actual MongoDB ID.

        const profile =
          await providerService.getMyProfile();

        const providerId = String(
          profile?.id ?? profile?._id ?? ""
        );

        if (!OBJECT_ID.test(providerId)) {
          throw new Error(
            "Provider profile ID is not available."
          );
        }

        // Fetch public reviews and rating summary.

        const [reviewsResponse, summaryResponse] =
          await Promise.all([
            apiClient(
              `/reviews/providers/${providerId}?page=${page}&limit=${PAGE_SIZE}`
            ),

            apiClient(
              `/reviews/providers/${providerId}/summary`
            ),
          ]);

        const list = reviewsResponse?.data;
        const ratingSummary = summaryResponse?.data;

        if (
          !Array.isArray(list?.reviews) ||
          !ratingSummary
        ) {
          throw new Error(
            "Unexpected reviews API response."
          );
        }

        const name =
          profile.business_name ||
          [profile.first_name, profile.last_name]
            .filter(Boolean)
            .join(" ") ||
          "Your provider profile";

        if (!active) return;

        setReviews(list.reviews);
        setTotal(Number(list.total) || 0);

        setSummary({
          averageRating:
            Number(ratingSummary.averageRating) || 0,

          reviewCount:
            Number(ratingSummary.reviewCount) || 0,
        });

        setProviderName(name);
      } catch (err) {
        if (!active) return;

        setError(
          err.message || "Could not load provider reviews."
        );

        setReviews([]);
        setTotal(0);

        setSummary({
          averageRating: 0,
          reviewCount: 0,
        });
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProviderReviews();

    return () => {
      active = false;
    };
  }, [preview, page, refreshKey]);

  // =====================================
  // DATA FOR DISPLAY
  // =====================================

  const displayedReviews = preview
    ? DEMO_REVIEWS
    : reviews;

  const displayedSummary = preview
    ? DEMO_SUMMARY
    : summary;

  const displayedTotal = preview
    ? DEMO_REVIEWS.length
    : total;

  const pageCount = preview
    ? 1
    : Math.max(
        1,
        Math.ceil(displayedTotal / PAGE_SIZE)
      );

  // =====================================
  // RATINGS BREAKDOWN
  // Loaded page only, not all-time distribution
  // =====================================

  const breakdown = useMemo(() => {
    return [5, 4, 3, 2, 1].map((stars) => ({
      stars,

      count: displayedReviews.filter(
        (review) =>
          Number(
            review.rating ?? review.rating_value
          ) === stars
      ).length,
    }));
  }, [displayedReviews]);

  // =====================================
  // SEARCH AND RATING FILTER
  // =====================================

  const filteredReviews = useMemo(() => {
    const query = search.trim().toLowerCase();

    return displayedReviews.filter((review) => {
      const rating =
        Number(
          review.rating ?? review.rating_value
        ) || 0;

      if (
        ratingFilter !== "all" &&
        rating !== Number(ratingFilter)
      ) {
        return false;
      }

      return (
        !query ||
        String(
          review.text ?? review.review_text ?? ""
        )
          .toLowerCase()
          .includes(query)
      );
    });
  }, [displayedReviews, ratingFilter, search]);

  const maxBar = Math.max(
    1,
    displayedReviews.length
  );

  // =====================================
  // PAGE UI
  // =====================================

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-8">

      {/* PAGE HEADER */}

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#64748B]">
            Provider Portal / Reviews
          </p>

          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
            Ratings & Customer Reviews
          </h1>

          <p className="mt-2 text-sm leading-6 text-[#64748B]">
            See customer feedback and your public
            rating after admin approval.
          </p>

          {!preview && providerName && (
            <p className="mt-1 text-sm font-semibold text-[#C2410C]">
              {providerName}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            setRefreshKey((number) => number + 1)
          }
          disabled={preview || loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-bold text-[#334155] hover:bg-[#FFF7ED] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </header>

      {/* DEVELOPMENT PREVIEW */}

      {IS_DEV && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-4 py-3 text-sm text-[#9A3412]">
          <span className="flex items-center gap-2">
            <ShieldCheck size={18} />

            {preview
              ? "Design preview: sample reviews only."
              : "Real API mode: backend reviews."}
          </span>

          <button
            type="button"
            onClick={() => {
              setPreview((value) => !value);
              setPage(1);
              setSearch("");
              setRatingFilter("all");
            }}
            className="rounded-lg bg-white px-3 py-2 font-bold text-[#C2410C] hover:bg-[#FFEDD5]"
          >
            {preview
              ? "Use real API"
              : "Show design preview"}
          </button>
        </div>
      )}

      {/* ERROR MESSAGE */}

      {error && !preview && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={18} />
            {error}
          </span>

          <button
            type="button"
            onClick={() =>
              setRefreshKey((value) => value + 1)
            }
            className="mt-3 font-bold underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <section
        className="grid gap-4 sm:grid-cols-3"
        aria-label="Review statistics"
      >
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:col-span-2">
          <div className="flex flex-wrap items-center gap-5">
            <div>
              <p className="text-sm font-semibold text-[#64748B]">
                Overall Public Rating
              </p>

              <p className="mt-1 text-4xl font-extrabold text-[#0F172A]">
                {loading ||
                error ||
                displayedSummary.reviewCount === 0
                  ? "—"
                  : displayedSummary.averageRating.toFixed(1)}

                <span className="ml-1 text-base font-medium text-[#64748B]">
                  / 5.0
                </span>
              </p>
            </div>

            <div className="space-y-2">
              <Stars
                value={displayedSummary.averageRating}
                size={23}
              />

              <p className="text-xs text-[#64748B]">
                Based on approved, published reviews
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#64748B]">
              Total Published Reviews
            </p>

            <span className="rounded-xl bg-[#FFF7ED] p-3 text-[#F97316]">
              <TrendingUp size={22} />
            </span>
          </div>

          <p className="mt-3 text-3xl font-extrabold text-[#0F172A]">
            {loading || error
              ? "—"
              : displayedSummary.reviewCount}
          </p>
        </div>
      </section>

      {/* RATINGS BREAKDOWN */}

      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#0F172A]">
            Ratings Breakdown
          </h2>

          <span className="text-xs text-[#64748B]">
            Based on {displayedReviews.length} reviews
            loaded on this page
          </span>
        </div>

        <div className="mt-5 space-y-3">
          {breakdown.map(({ stars, count }) => (
            <div
              key={stars}
              className="flex items-center gap-3"
            >
              <span className="flex w-12 shrink-0 items-center gap-1 text-sm font-semibold text-[#334155]">
                {stars}

                <Star
                  size={13}
                  className="fill-[#F97316] text-[#F97316]"
                />
              </span>

              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#F1F5F9]">
                <div
                  className="h-full rounded-full bg-[#F97316]"
                  style={{
                    width: `${(count / maxBar) * 100}%`,
                  }}
                />
              </div>

              <span className="w-8 text-right text-xs font-semibold text-[#64748B]">
                {count}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* CUSTOMER REVIEWS */}

      <section
        className="space-y-4"
        aria-label="Published customer reviews"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#0F172A]">
              Customer Feedback
            </h2>

            <p className="mt-1 text-xs text-[#64748B]">
              Only admin-approved published reviews
              are shown.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {/* SEARCH */}

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search loaded feedback..."
              aria-label="Search feedback on this page"
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#F97316] sm:w-56"
            />

            {/* RATING FILTER */}

            <select
              value={ratingFilter}
              onChange={(event) =>
                setRatingFilter(event.target.value)
              }
              aria-label="Filter reviews by star rating"
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm font-semibold text-[#334155]"
            >
              <option value="all">
                All Ratings
              </option>

              {[5, 4, 3, 2, 1].map((stars) => (
                <option
                  key={stars}
                  value={stars}
                >
                  {stars} Stars
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* REVIEW LIST */}

        {loading ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
            Loading reviews...
          </div>
        ) : error && !preview ? (
          <div className="rounded-2xl border border-[#FECACA] bg-white p-10 text-center text-sm text-[#B91C1C]">
            Reviews could not be loaded.
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center">
            <Star
              size={34}
              className="mx-auto text-[#FDBA74]"
            />

            <p className="mt-3 font-bold text-[#0F172A]">
              No published reviews to show
            </p>

            <p className="mt-1 text-sm text-[#64748B]">
              Approved customer reviews will appear
              here.
            </p>
          </div>
        ) : (
          filteredReviews.map((review) => (
            <ReviewCard
              key={review.id ?? review._id}
              review={review}
            />
          ))
        )}

        {/* PAGINATION */}

        {!preview && !loading && !error && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">
            <span>
              {filteredReviews.length} shown on page
              {" "}{page} · {displayedTotal} published reviews
            </span>

            <div className="flex items-center gap-2">
              {/* PREVIOUS */}

              <button
                type="button"
                onClick={() => {
                  setPage((current) =>
                    Math.max(1, current - 1)
                  );

                  setSearch("");
                  setRatingFilter("all");
                }}
                disabled={page === 1}
                aria-label="Previous page"
                className="rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#334155] disabled:opacity-40"
              >
                <ChevronLeft size={17} />
              </button>

              <span className="rounded-lg bg-[#F97316] px-3 py-2 font-bold text-white">
                {page} / {pageCount}
              </span>

              {/* NEXT */}

              <button
                type="button"
                onClick={() => {
                  setPage((current) =>
                    Math.min(pageCount, current + 1)
                  );

                  setSearch("");
                  setRatingFilter("all");
                }}
                disabled={page >= pageCount}
                aria-label="Next page"
                className="rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#334155] disabled:opacity-40"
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
