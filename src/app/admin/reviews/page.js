
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  Flag,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  TrendingUp,
  X,
  XCircle,
} from "lucide-react";
import { apiClient } from "@/services/api";

const PAGE_SIZE = 10;
const IS_DEV = process.env.NODE_ENV === "development";

const FILTERS = [
  { value: "all", label: "All Reviews" },
  { value: "pending", label: "Pending" },
  { value: "published", label: "Published" },
  { value: "rejected", label: "Rejected" },
  { value: "hidden", label: "Hidden" },
];

// Figma preview data only.
// Never submitted to the backend.
const DEMO_REVIEWS = [
  {
    id: "demo-8841",
    customerName: "Marcus Reed",
    providerName: "John Doe",
    bookingId: "BK-90214",
    rating: 1,
    text: "Technician arrived late and disputed the agreed price.",
    status: "Submitted",
    moderationStatus: "Pending",
    submittedAt: "2026-10-18T10:00:00Z",
  },
  {
    id: "demo-8839",
    customerName: "Linda Evans",
    providerName: "Marcus Vance",
    bookingId: "BK-90215",
    rating: 5,
    text: "Excellent service, friendly and very punctual.",
    status: "Submitted",
    moderationStatus: "Pending",
    submittedAt: "2026-10-18T09:00:00Z",
  },
  {
    id: "demo-8832",
    customerName: "David Kim",
    providerName: "Sarah Lin",
    bookingId: "BK-90216",
    rating: 5,
    text: "Great work and careful attention to detail.",
    status: "Published",
    moderationStatus: "Approved",
    submittedAt: "2026-10-17T09:00:00Z",
  },
  {
    id: "demo-8828",
    customerName: "Kevin O'Connor",
    providerName: "CleanPro Services",
    bookingId: "BK-90217",
    rating: 2,
    text: "The service was not completed to my expectations.",
    status: "Hidden",
    moderationStatus: "Flagged",
    submittedAt: "2026-10-16T09:00:00Z",
  },
  {
    id: "demo-8815",
    customerName: "Rachel Adams",
    providerName: "John Doe",
    bookingId: "BK-90218",
    rating: 1,
    text: "Unhappy with the amount charged.",
    status: "Rejected",
    moderationStatus: "Rejected",
    submittedAt: "2026-10-15T09:00:00Z",
  },
];

// ================================
// HELPERS
// ================================

function statusOf(review) {
  const raw = String(
    review?.status ?? review?.review_status ?? ""
  ).toLowerCase();

  if (raw === "published") return "Published";
  if (raw === "hidden") return "Hidden";
  if (raw === "rejected") return "Rejected";

  return "Pending";
}

function badgeStyle(status) {
  return {
    Published: "bg-[#FFEDD5] text-[#9A3412]",
    Pending: "bg-[#FED7AA] text-[#9A3412]",
    Hidden: "bg-[#E2E8F0] text-[#475569]",
    Rejected: "bg-[#FEE2E2] text-[#B91C1C]",
  }[status] || "bg-[#E2E8F0] text-[#475569]";
}

function dateOf(value) {
  const date = new Date(value);

  return value && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";
}

function shortId(value) {
  if (!value) return "—";

  const id = String(value);

  return id.length > 18
    ? `${id.slice(0, 7)}…${id.slice(-5)}`
    : id;
}

// ================================
// STAR COMPONENT
// ================================

function Stars({ value }) {
  const rating = Number(value) || 0;

  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={`${rating} of 5 stars`}
    >
      <span className="font-semibold text-[#0F172A]">
        {rating.toFixed(1)}
      </span>

      <span className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={13}
            className={
              star <= rating
                ? "fill-[#F97316] text-[#F97316]"
                : "fill-[#E2E8F0] text-[#E2E8F0]"
            }
          />
        ))}
      </span>
    </span>
  );
}

// ================================
// STAT CARD COMPONENT
// ================================

function Stat({ label, value, description, Icon }) {
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
            {label}
          </p>

          <p className="mt-1 font-semibold text-[#0F172A]">
            {description}
          </p>
        </div>

        <span className="rounded-xl bg-[#FFF7ED] p-2.5 text-[#F97316]">
          <Icon size={20} />
        </span>
      </div>

      <p className="mt-4 text-3xl font-extrabold text-[#0F172A]">
        {value}
      </p>
    </div>
  );
}

// ================================
// ADMIN REVIEW MANAGEMENT
// ================================

export default function AdminReviewManagementPage() {
  const [preview, setPreview] = useState(IS_DEV);

  const [statusFilter, setStatusFilter] = useState("all");
  const [ratingFilter, setRatingFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const [reviews, setReviews] = useState([]);
  const [total, setTotal] = useState(0);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [allTotal, setAllTotal] = useState(0);

  const [loading, setLoading] = useState(!IS_DEV);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [selected, setSelected] = useState(null);
  const [action, setAction] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  // ================================
  // FETCH ADMIN REVIEWS
  // ================================

  useEffect(() => {
    if (preview) {
      setLoading(false);
      setError("");
      return;
    }

    let active = true;

    setLoading(true);
    setError("");

    const list =
      `/reviews/admin?status=${statusFilter}` +
      `&page=${page}&limit=${PAGE_SIZE}`;

    Promise.all([
      apiClient(list),
      apiClient(
        "/reviews/admin?status=pending&page=1&limit=1"
      ),
      apiClient(
        "/reviews/admin?status=all&page=1&limit=1"
      ),
    ])
      .then(([result, pending, all]) => {
        if (!active) return;

        const records = result?.data?.reviews;

        if (!Array.isArray(records)) {
          throw new Error(
            "Unexpected admin reviews API response"
          );
        }

        setReviews(records);
        setTotal(Number(result.data.total) || 0);
        setPendingTotal(
          Number(pending?.data?.total) || 0
        );
        setAllTotal(Number(all?.data?.total) || 0);
      })
      .catch((err) => {
        if (!active) return;

        setReviews([]);
        setTotal(0);
        setPendingTotal(0);
        setAllTotal(0);

        setError(
          err.message || "Unable to load reviews"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [preview, statusFilter, page, refreshKey]);

  // ================================
  // FILTER REVIEWS
  // ================================

  const shownReviews = preview
    ? DEMO_REVIEWS.filter(
        (review) =>
          statusFilter === "all" ||
          statusOf(review).toLowerCase() ===
            statusFilter
      )
    : reviews;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return shownReviews.filter((review) => {
      if (
        ratingFilter !== "all" &&
        Number(review.rating) !==
          Number(ratingFilter)
      ) {
        return false;
      }

      if (!q) return true;

      return [
        review.id,
        review.customerId,
        review.providerId,
        review.bookingId,
        review.customerName,
        review.providerName,
        review.text,
      ].some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [shownReviews, ratingFilter, search]);

  const displayedPending = preview
    ? DEMO_REVIEWS.filter(
        (r) => statusOf(r) === "Pending"
      ).length
    : pendingTotal;

  const displayedTotal = preview
    ? DEMO_REVIEWS.length
    : allTotal;

  const pageCount = preview
    ? 1
    : Math.max(1, Math.ceil(total / PAGE_SIZE));

  // ================================
  // OPEN REVIEW DETAILS
  // ================================

  function openReview(review, nextAction = "") {
    setSelected(review);
    setAction(nextAction);
    setReason("");
    setError("");
    setNotice("");
  }

  // ================================
  // ADMIN MODERATION
  // ================================

  async function submitModeration() {
    if (!selected || !action || saving || preview) {
      return;
    }

    if (
      (action === "reject" || action === "hide") &&
      !reason.trim()
    ) {
      setError("Please enter a moderation reason.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await apiClient(
        `/reviews/admin/${encodeURIComponent(
          selected.id
        )}/moderate`,
        {
          method: "PATCH",
          body: {
            action,
            reason: reason.trim() || undefined,
          },
        }
      );

      const synced = result?.ratingCacheSynced;

      setNotice(
        `Review ${
          action === "approve"
            ? "approved"
            : action === "reject"
              ? "rejected"
              : "hidden"
        } successfully.` +
          (synced === false
            ? " Warning: provider rating cache did not sync."
            : "")
      );

      setSelected(null);
      setAction("");
      setPage(1);
      setRefreshKey((v) => v + 1);
    } catch (err) {
      setError(
        err.message || "Review moderation failed"
      );
    } finally {
      setSaving(false);
    }
  }

  // ================================
  // PAGE UI
  // ================================

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 pb-8">

      {/* HEADER */}

      <header>
        <p className="text-xs font-semibold text-[#64748B]">
          Admin / Moderation / Reviews
        </p>

        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
          Review Management
        </h1>

        <p className="mt-1 max-w-2xl text-sm text-[#64748B]">
          Monitor customer feedback, review submissions
          and enforce marketplace quality standards.
        </p>
      </header>

      {/* DEVELOPMENT PREVIEW */}

      {IS_DEV && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-3 text-sm text-[#9A3412]">
          <span>
            <strong>
              {preview
                ? "Figma design preview"
                : "Real API mode"}
              :
            </strong>{" "}
            {preview
              ? "Sample records only. Moderation is disabled."
              : "Showing records returned by your backend."}
          </span>

          <button
            type="button"
            onClick={() => {
              setPreview(!preview);
              setSelected(null);
              setPage(1);
            }}
            className="rounded-lg border border-[#FDBA74] bg-white px-3 py-2 font-semibold"
          >
            {preview
              ? "Use real API"
              : "Show design preview"}
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <section
        className="grid gap-4 md:grid-cols-3"
        aria-label="Review overview"
      >
        <Stat
          label="Queue Load"
          description="Pending Moderation"
          value={loading ? "—" : displayedPending}
          Icon={ClipboardList}
        />

        <Stat
          label="Policy Inquiries"
          description="Reported Reviews"
          value="—"
          Icon={Flag}
        />

        <Stat
          label="Platform Pulse"
          description="Total Reviews"
          value={loading ? "—" : displayedTotal}
          Icon={TrendingUp}
        />
      </section>

      <p className="text-xs text-[#64748B]">
        Reported-review counts need a separate reporting
        API; they are not available in the current backend.
      </p>

      {/* SUCCESS MESSAGE */}

      {notice && (
        <p
          role="status"
          className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-sm text-[#15803D]"
        >
          {notice}
        </p>
      )}

      {/* ERROR MESSAGE */}

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-sm text-[#B91C1C]"
        >
          <AlertCircle
            size={18}
            className="shrink-0"
          />

          {error}
        </p>
      )}

      {/* TABLE AND DETAILS LAYOUT */}

      <div
        className={`grid items-start gap-4 ${
          selected
            ? "2xl:grid-cols-[minmax(0,1fr)_380px]"
            : ""
        }`}
      >

        {/* REVIEW TABLE */}

        <section className="min-w-0 space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-5">

          {/* FILTER BAR */}

          <div className="flex flex-col gap-3 lg:flex-row">

            {/* SEARCH */}

            <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-[#F8FAFC] px-3 ring-1 ring-[#E2E8F0] focus-within:ring-[#F97316]">
              <Search
                size={18}
                className="shrink-0 text-[#64748B]"
              />

              <input
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
                placeholder="Search loaded reviews, IDs or feedback..."
                className="w-full bg-transparent py-3 text-sm text-[#0F172A] outline-none placeholder:text-[#94A3B8]"
              />
            </label>

            {/* STATUS FILTER */}

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
                setSelected(null);
              }}
              aria-label="Filter by review status"
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-3 text-sm font-semibold text-[#0F172A]"
            >
              {FILTERS.map((filter) => (
                <option
                  key={filter.value}
                  value={filter.value}
                >
                  {filter.label}
                </option>
              ))}
            </select>

            {/* RATING FILTER */}

            <select
              value={ratingFilter}
              onChange={(e) =>
                setRatingFilter(e.target.value)
              }
              aria-label="Filter by rating"
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-3 text-sm font-semibold text-[#0F172A]"
            >
              <option value="all">All Ratings</option>

              {[5, 4, 3, 2, 1].map((rating) => (
                <option
                  key={rating}
                  value={rating}
                >
                  {rating} Stars
                </option>
              ))}
            </select>

            {/* BULK ACTIONS */}

            <button
              type="button"
              disabled
              title="Bulk moderation API is not implemented"
              className="cursor-not-allowed rounded-xl bg-[#E2E8F0] px-4 py-3 text-sm font-bold text-[#64748B]"
            >
              Bulk Actions (API pending)
            </button>

            {/* REFRESH */}

            <button
              type="button"
              onClick={() =>
                setRefreshKey((v) => v + 1)
              }
              disabled={preview || loading}
              aria-label="Refresh reviews"
              className="rounded-xl border border-[#E2E8F0] p-3 text-[#F97316] hover:bg-[#FFF7ED] disabled:opacity-40"
            >
              <RefreshCw size={18} />
            </button>
          </div>

          <p className="text-xs text-[#64748B]">
            Search and rating filters apply to the
            loaded page only. Full-database search
            requires a backend endpoint.
          </p>

          {/* TABLE */}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left">

              <thead className="bg-[#FFF7ED] text-[11px] font-bold uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-4 py-4">
                    Review ID
                  </th>

                  <th className="px-4 py-4">
                    Customer
                  </th>

                  <th className="px-4 py-4">
                    Service Provider
                  </th>

                  <th className="px-4 py-4">
                    Rating
                  </th>

                  <th className="px-4 py-4">
                    Date
                  </th>

                  <th className="px-4 py-4">
                    Status
                  </th>

                  <th className="px-4 py-4 text-right">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E2E8F0] text-sm">

                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="p-10 text-center text-[#64748B]"
                    >
                      Loading reviews...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="p-10 text-center text-[#64748B]"
                    >
                      No reviews found for these filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((review) => {
                    const status = statusOf(review);

                    return (
                      <tr
                        key={review.id}
                        className="hover:bg-[#FFFBF5]"
                      >
                        {/* REVIEW ID */}

                        <td className="px-4 py-4 font-bold text-[#0F172A]">
                          #{shortId(review.id)}
                        </td>

                        {/* CUSTOMER */}

                        <td className="px-4 py-4 text-[#334155]">
                          {review.customerName ||
                            shortId(review.customerId)}
                        </td>

                        {/* PROVIDER */}

                        <td className="px-4 py-4 font-semibold text-[#0F172A]">
                          {review.providerName ||
                            shortId(review.providerId)}
                        </td>

                        {/* RATING */}

                        <td className="px-4 py-4">
                          <Stars value={review.rating} />
                        </td>

                        {/* DATE */}

                        <td className="whitespace-nowrap px-4 py-4 text-[#64748B]">
                          {dateOf(review.submittedAt)}
                        </td>

                        {/* STATUS */}

                        <td className="px-4 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${badgeStyle(
                              status
                            )}`}
                          >
                            {status}
                          </span>
                        </td>

                        {/* ACTION BUTTONS */}

                        <td className="px-4 py-4">
                          <div className="flex justify-end gap-2">

                            {/* VIEW */}

                            <button
                              type="button"
                              title="View review"
                              aria-label={`View ${review.id}`}
                              onClick={() =>
                                openReview(review)
                              }
                              className="rounded-lg p-2 text-[#F97316] hover:bg-[#FFEDD5]"
                            >
                              <Eye size={17} />
                            </button>

                            {/* APPROVE / REJECT */}

                            {status === "Pending" && (
                              <>
                                <button
                                  type="button"
                                  title="Approve review"
                                  aria-label={`Approve ${review.id}`}
                                  onClick={() =>
                                    openReview(
                                      review,
                                      "approve"
                                    )
                                  }
                                  className="rounded-lg p-2 text-[#15803D] hover:bg-[#DCFCE7]"
                                >
                                  <CheckCircle2
                                    size={17}
                                  />
                                </button>

                                <button
                                  type="button"
                                  title="Reject review"
                                  aria-label={`Reject ${review.id}`}
                                  onClick={() =>
                                    openReview(
                                      review,
                                      "reject"
                                    )
                                  }
                                  className="rounded-lg p-2 text-[#DC2626] hover:bg-[#FEE2E2]"
                                >
                                  <XCircle size={17} />
                                </button>
                              </>
                            )}

                            {/* HIDE */}

                            {status === "Published" && (
                              <button
                                type="button"
                                title="Hide published review"
                                aria-label={`Hide ${review.id}`}
                                onClick={() =>
                                  openReview(
                                    review,
                                    "hide"
                                  )
                                }
                                className="rounded-lg p-2 text-[#DC2626] hover:bg-[#FEE2E2]"
                              >
                                <XCircle size={17} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINATION */}

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">
            <span>
              {preview
                ? `${filtered.length} sample reviews`
                : `${filtered.length} shown on page ${page} · ${total} matching status`}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setPage((p) =>
                    Math.max(1, p - 1)
                  )
                }
                disabled={
                  preview ||
                  page === 1 ||
                  loading
                }
                className="rounded-lg border border-[#E2E8F0] p-2 disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft size={16} />
              </button>

              <span className="rounded-lg bg-[#F97316] px-3 py-2 font-bold text-white">
                {page} / {pageCount}
              </span>

              <button
                type="button"
                onClick={() =>
                  setPage((p) =>
                    Math.min(
                      pageCount,
                      p + 1
                    )
                  )
                }
                disabled={
                  preview ||
                  page >= pageCount ||
                  loading
                }
                className="rounded-lg border border-[#E2E8F0] p-2 disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </section>

        {/* ================================
            REVIEW DETAILS PANEL
        ================================ */}

        {selected && (
          <section
            className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"
            aria-label="Review details and moderation"
          >
            {/* PANEL HEADER */}

            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0F172A]">
                  <ShieldCheck
                    className="text-[#F97316]"
                    size={20}
                  />

                  Review Details &amp; Moderation
                </h2>

                <p className="mt-1 text-xs text-[#64748B]">
                  #{selected.id} · {statusOf(selected)}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close review details"
                onClick={() => {
                  setSelected(null);
                  setAction("");
                  setError("");
                }}
                className="rounded-lg p-2 text-[#64748B] hover:bg-[#F8FAFC]"
              >
                <X size={20} />
              </button>
            </div>

            {/* REVIEW INFORMATION */}

            <div className="mt-5 grid gap-3 rounded-xl bg-[#F8FAFC] p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#64748B]">
                  Customer
                </p>

                <p className="font-semibold text-[#0F172A]">
                  {selected.customerName ||
                    shortId(selected.customerId)}
                </p>
              </div>

              <div>
                <p className="text-xs text-[#64748B]">
                  Provider
                </p>

                <p className="font-semibold text-[#0F172A]">
                  {selected.providerName ||
                    shortId(selected.providerId)}
                </p>
              </div>

              <div>
                <p className="text-xs text-[#64748B]">
                  Booking ID
                </p>

                <p className="font-semibold text-[#0F172A]">
                  {shortId(selected.bookingId)}
                </p>
              </div>

              <div>
                <p className="text-xs text-[#64748B]">
                  Customer rating
                </p>

                <Stars value={selected.rating} />
              </div>
            </div>

            {/* ORIGINAL CUSTOMER FEEDBACK */}

            <div className="mt-5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
                Original Customer Submission
              </h3>

              <p className="mt-2 whitespace-pre-wrap rounded-xl bg-[#F7F7FF] p-4 text-sm leading-7 text-[#334155]">
                {selected.text ||
                  "No written review submitted."}
              </p>

              {selected.moderationReason && (
                <p className="mt-3 text-sm text-[#64748B]">
                  <strong>
                    Previous moderation reason:
                  </strong>{" "}
                  {selected.moderationReason}
                </p>
              )}

              <p className="mt-3 text-xs text-[#64748B]">
                Evidence attachments, reports, NLP risk
                scores and customer/provider names
                require additional backend support.
              </p>
            </div>

            {/* MODERATION CONTROLS */}

            {["Pending", "Published"].includes(
              statusOf(selected)
            ) && (
              <div className="mt-5 border-t border-[#E2E8F0] pt-5">
                <h3 className="font-bold text-[#0F172A]">
                  Moderation Action
                </h3>

                <div className="mt-3 flex flex-wrap gap-2">

                  {/* PENDING ACTIONS */}

                  {statusOf(selected) === "Pending" && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setAction("approve");
                          setReason("");
                        }}
                        className={`rounded-lg border px-4 py-2 text-sm font-bold ${
                          action === "approve"
                            ? "border-[#15803D] bg-[#DCFCE7] text-[#15803D]"
                            : "border-[#E2E8F0] text-[#334155]"
                        }`}
                      >
                        Approve
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAction("reject");
                          setReason("");
                        }}
                        className={`rounded-lg border px-4 py-2 text-sm font-bold ${
                          action === "reject"
                            ? "border-[#DC2626] bg-[#FEE2E2] text-[#B91C1C]"
                            : "border-[#E2E8F0] text-[#334155]"
                        }`}
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {/* PUBLISHED ACTION */}

                  {statusOf(selected) ===
                    "Published" && (
                    <button
                      type="button"
                      onClick={() => {
                        setAction("hide");
                        setReason("");
                      }}
                      className={`rounded-lg border px-4 py-2 text-sm font-bold ${
                        action === "hide"
                          ? "border-[#DC2626] bg-[#FEE2E2] text-[#B91C1C]"
                          : "border-[#E2E8F0] text-[#334155]"
                      }`}
                    >
                      Hide Review
                    </button>
                  )}
                </div>

                {/* CONFIRM MODERATION */}

                {action && (
                  <div className="mt-4 space-y-3">
                    <label
                      htmlFor="moderation-reason"
                      className="block text-sm font-semibold text-[#334155]"
                    >
                      Moderation Reason{" "}
                      {action === "approve"
                        ? "(optional)"
                        : "(required)"}
                    </label>

                    <textarea
                      id="moderation-reason"
                      value={reason}
                      onChange={(e) =>
                        setReason(e.target.value)
                      }
                      maxLength={500}
                      rows={3}
                      placeholder="Explain the moderation decision..."
                      className="w-full rounded-xl border border-[#E2E8F0] p-3 text-sm outline-none focus:border-[#F97316]"
                    />

                    <p className="text-xs text-[#64748B]">
                      Decisions should follow platform
                      policy, not whether a review is
                      positive or negative.
                    </p>

                    <button
                      type="button"
                      onClick={submitModeration}
                      disabled={
                        preview ||
                        saving ||
                        ((
                          action === "reject" ||
                          action === "hide"
                        ) &&
                          !reason.trim())
                      }
                      className="rounded-xl bg-[#F97316] px-5 py-3 text-sm font-bold text-white hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {saving
                        ? "Saving..."
                        : preview
                          ? "Preview only — no changes saved"
                          : `Confirm ${action}`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
