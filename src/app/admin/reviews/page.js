"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  EyeOff,
  Loader2,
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
const MAX_REASON_LENGTH = 500;
const OBJECT_ID = /^[a-f0-9]{24}$/i;

const FILTERS = [
  { value: "all", label: "All Reviews" },
  { value: "pending", label: "Pending" },
  { value: "published", label: "Published" },
  { value: "rejected", label: "Rejected" },
  { value: "hidden", label: "Hidden" },
];

// ========================================
// HELPER FUNCTIONS
// ========================================

function getId(value) {
  if (value == null) return "";

  if (typeof value === "object") {
    return getId(
      value._id ?? value.id ?? value.$oid
    );
  }

  return String(value).trim();
}

function validName(value) {
  return (
    typeof value === "string" &&
    Boolean(value.trim()) &&
    !OBJECT_ID.test(value.trim()) &&
    value.trim() !== "[object Object]"
  );
}

function getDisplayValue(record, keys, fallback = "") {
  for (const key of keys) {
    const value = key
      .split(".")
      .reduce(
        (current, part) => current?.[part],
        record
      );

    if (validName(value)) {
      return value.trim();
    }
  }

  return fallback;
}

function getFullName(record) {
  if (!record || typeof record !== "object") {
    return "";
  }

  const firstName =
    record.firstName ?? record.first_name;

  const lastName =
    record.lastName ?? record.last_name;

  return [firstName, lastName]
    .filter(validName)
    .map((name) => name.trim())
    .join(" ");
}

// ========================================
// RESOLVE ACTUAL CUSTOMER NAME
// ========================================

function resolveCustomerName(review) {
  const directName = getDisplayValue(review, [
    "customerName",
    "customer_name",

    "customer.fullName",
    "customer.full_name",
    "customer.name",
    "customer.displayName",
    "customer.display_name",

    "customer.user.name",
    "customer.user.fullName",
    "customer.user.full_name",

    "customer.userId.name",
    "customer.userId.fullName",
    "customer.userId.full_name",

    "customer.user_id.name",
    "customer.user_id.full_name",

    "customerId.name",
    "customerId.fullName",
    "customerId.full_name",
    "customerId.userId.name",

    "customer_id.name",
    "customer_id.fullName",
    "customer_id.full_name",
    "customer_id.userId.name",
    "customer_id.user_id.name",

    "customerUser.name",
    "customerUser.fullName",
  ]);

  if (directName) return directName;

  const candidates = [
    review.customer,
    review.customer?.user,
    review.customer?.userId,
    review.customer?.user_id,

    review.customerId,
    review.customerId?.userId,
    review.customerId?.user_id,

    review.customer_id,
    review.customer_id?.userId,
    review.customer_id?.user_id,

    review.customerUser,
  ];

  for (const candidate of candidates) {
    const name = getFullName(candidate);

    if (name) return name;
  }

  return "";
}

// ========================================
// RESOLVE ACTUAL SERVICE PROVIDER NAME
// ========================================

function resolveProviderName(review) {
  const directName = getDisplayValue(review, [
    "providerName",
    "provider_name",

    "serviceProviderName",
    "service_provider_name",

    "provider.businessName",
    "provider.business_name",
    "provider.companyName",
    "provider.company_name",
    "provider.displayName",
    "provider.display_name",
    "provider.fullName",
    "provider.full_name",
    "provider.name",

    "provider.user.name",
    "provider.user.fullName",
    "provider.user.full_name",

    "provider.userId.name",
    "provider.userId.fullName",
    "provider.userId.full_name",

    "provider.user_id.name",

    "providerId.businessName",
    "providerId.business_name",
    "providerId.displayName",
    "providerId.display_name",
    "providerId.name",
    "providerId.userId.name",

    "provider_id.businessName",
    "provider_id.business_name",
    "provider_id.displayName",
    "provider_id.display_name",
    "provider_id.name",
    "provider_id.userId.name",
    "provider_id.user_id.name",

    "serviceProvider.name",
    "serviceProvider.businessName",
    "serviceProvider.business_name",

    "providerUser.name",
    "providerUser.fullName",
  ]);

  if (directName) return directName;

  const candidates = [
    review.provider,
    review.provider?.user,
    review.provider?.userId,
    review.provider?.user_id,

    review.providerId,
    review.providerId?.userId,
    review.providerId?.user_id,

    review.provider_id,
    review.provider_id?.userId,
    review.provider_id?.user_id,

    review.serviceProvider,
    review.providerUser,
  ];

  for (const candidate of candidates) {
    const name = getFullName(candidate);

    if (name) return name;
  }

  return "";
}

// ========================================
// REVIEW STATUS
// ========================================

function statusOf(review) {
  const raw = String(
    review?.status ??
      review?.review_status ??
      ""
  )
    .trim()
    .toLowerCase();

  if (raw === "published") return "Published";
  if (raw === "hidden") return "Hidden";
  if (raw === "rejected") return "Rejected";

  if (
    raw === "submitted" ||
    raw === "pending" ||
    raw === "pending approval"
  ) {
    return "Pending";
  }

  return "Unknown";
}

function badgeStyle(status) {
  return (
    {
      Published: "bg-[#DCFCE7] text-[#15803D]",
      Pending: "bg-[#FFEDD5] text-[#B45309]",
      Hidden: "bg-[#E2E8F0] text-[#475569]",
      Rejected: "bg-[#FEE2E2] text-[#B91C1C]",
    }[status] ||
    "bg-[#F1F5F9] text-[#64748B]"
  );
}

function dateOf(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function shortId(value) {
  const id = getId(value);

  if (!id) return "—";

  return id.length > 18
    ? `${id.slice(0, 7)}…${id.slice(-5)}`
    : id;
}

function getRating(value) {
  if (value == null || value === "") {
    return null;
  }

  const rating = Number(value);

  return Number.isInteger(rating) &&
    rating >= 1 &&
    rating <= 5
    ? rating
    : null;
}

// ========================================
// NORMALIZE BACKEND REVIEW DATA
// ========================================

function normalizeReview(review) {
  return {
    id: getId(
      review.id ?? review._id
    ),

    customerId: getId(
      review.customerId ??
      review.customer_id ??
      review.customer
    ),

    providerId: getId(
      review.providerId ??
      review.provider_id ??
      review.provider
    ),

    bookingId: getId(
      review.bookingId ??
      review.booking_id
    ),

    customerName: resolveCustomerName(review),

    providerName: resolveProviderName(review),

    serviceName: getDisplayValue(review, [
      "serviceName",
      "service_name",
      "service.name",
      "service.title",
      "serviceId.name",
      "service_id.name",
    ]),

    rating: getRating(
      review.rating ?? review.rating_value
    ),

    text:
      typeof (review.text ?? review.review_text) === "string"
        ? review.text ?? review.review_text
        : "",

    status: statusOf(review),

    submittedAt:
      review.submittedAt ??
      review.submitted_at ??
      review.createdAt ??
      review.created_at,

    moderationReason:
      review.moderationReason ??
      review.moderation_reason ??
      "",
  };
}

function readTotal(response) {
  const value = response?.data?.total;

  if (value == null || value === "") {
    throw new Error("Missing review total");
  }

  const total = Number(value);

  if (
    !Number.isInteger(total) ||
    total < 0
  ) {
    throw new Error("Invalid review total");
  }

  return total;
}

function allowedActions(status) {
  if (status === "Pending") {
    return ["approve", "reject"];
  }

  if (status === "Published") {
    return ["hide"];
  }

  return [];
}

// ========================================
// STAR RATING COMPONENT
// ========================================

function Stars({ value }) {
  const rating = getRating(value);

  if (rating === null) {
    return (
      <span className="text-xs text-[#64748B]">
        Unavailable
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5"
      aria-label={`${rating} out of 5 stars`}
    >
      <span className="font-semibold text-[#0F172A]">
        {rating.toFixed(1)}
      </span>

      <span className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={14}
            aria-hidden="true"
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

// ========================================
// STATUS BADGE
// ========================================

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${badgeStyle(status)}`}
    >
      {status}
    </span>
  );
}

// ========================================
// NAME DISPLAY
// ========================================

function PersonName({ name }) {
  return name ? (
    <span className="break-words font-semibold text-[#0F172A]">
      {name}
    </span>
  ) : (
    <span className="text-sm text-[#94A3B8]">
      Name unavailable
    </span>
  );
}

// ========================================
// STAT CARD
// ========================================

function Stat({
  label,
  value,
  description,
  Icon,
}) {
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">

      <div className="flex items-start justify-between gap-3">

        <div>
          <p className="text-sm font-medium text-[#64748B]">
            {label}
          </p>

          <p className="mt-3 text-3xl font-extrabold text-[#0F172A]">
            {value}
          </p>

          <p className="mt-1 text-xs text-[#64748B]">
            {description}
          </p>
        </div>

        <span className="rounded-xl bg-[#FFF7ED] p-3 text-[#F97316]">
          <Icon size={22} />
        </span>

      </div>
    </div>
  );
}

// ========================================
// ADMIN REVIEW MANAGEMENT PAGE
// ========================================

export default function AdminReviewManagementPage() {
  const [statusFilter, setStatusFilter] =
    useState("all");

  const [ratingFilter, setRatingFilter] =
    useState("all");

  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);

  const [refreshKey, setRefreshKey] =
    useState(0);

  const [reviews, setReviews] = useState([]);

  const [total, setTotal] = useState(0);

  const [pendingTotal, setPendingTotal] =
    useState(null);

  const [publishedTotal, setPublishedTotal] =
    useState(null);

  const [allTotal, setAllTotal] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const [selected, setSelected] =
    useState(null);

  const [action, setAction] = useState("");

  const [reason, setReason] = useState("");

  const [saving, setSaving] =
    useState(false);

  const [moderationError, setModerationError] =
    useState("");

  const moderationLock = useRef(false);

  // ========================================
  // FETCH REAL ADMIN REVIEWS
  // ========================================

  useEffect(() => {
    let active = true;

    async function loadReviews() {
      setLoading(true);
      setError("");

      const query =
        `/reviews/admin?status=${statusFilter}` +
        `&page=${page}&limit=${PAGE_SIZE}`;

      const requests = [
        query,

        "/reviews/admin?status=pending&page=1&limit=1",

        "/reviews/admin?status=published&page=1&limit=1",

        "/reviews/admin?status=all&page=1&limit=1",
      ];

      const results = await Promise.allSettled(
        requests.map((url) =>
          Promise.resolve().then(() =>
            apiClient(url)
          )
        )
      );

      if (!active) return;

      const [
        listResult,
        pendingResult,
        publishedResult,
        allResult,
      ] = results;

      try {
        if (listResult.status !== "fulfilled") {
          throw listResult.reason;
        }

        const response = listResult.value;

        const records = response?.data?.reviews;

        if (!Array.isArray(records)) {
          throw new Error(
            "Unexpected reviews API response"
          );
        }

        const nextTotal = readTotal(response);

        const lastPage = Math.max(
          1,
          Math.ceil(nextTotal / PAGE_SIZE)
        );

        setTotal(nextTotal);

        if (page > lastPage) {
          setReviews([]);
          setPage(lastPage);
        } else {
          setReviews(
            records
              .filter(
                (record) =>
                  record &&
                  typeof record === "object"
              )
              .map(normalizeReview)
          );
        }

      } catch (err) {
        console.error(
          "Failed to load admin reviews:",
          err
        );

        setReviews([]);
        setTotal(0);

        setError(
          "Unable to load reviews. Please try again."
        );
      }

      function getSummary(result, setter) {
        try {
          if (result.status !== "fulfilled") {
            throw result.reason;
          }

          setter(readTotal(result.value));

        } catch {
          setter(null);
        }
      }

      getSummary(
        pendingResult,
        setPendingTotal
      );

      getSummary(
        publishedResult,
        setPublishedTotal
      );

      getSummary(
        allResult,
        setAllTotal
      );

      setLoading(false);
    }

    loadReviews();

    return () => {
      active = false;
    };
  }, [statusFilter, page, refreshKey]);

  // ========================================
  // SEARCH AND RATING FILTER
  // ========================================

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return reviews.filter((review) => {
      if (
        ratingFilter !== "all" &&
        review.rating !== Number(ratingFilter)
      ) {
        return false;
      }

      if (!query) return true;

      return [
        review.id,
        review.customerId,
        review.providerId,
        review.bookingId,
        review.customerName,
        review.providerName,
        review.serviceName,
        review.text,
      ].some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(query)
      );
    });

  }, [reviews, ratingFilter, search]);

  const pageCount = Math.max(
    1,
    Math.ceil(total / PAGE_SIZE)
  );

  // ========================================
  // REVIEW DETAILS
  // ========================================

  function openReview(review, nextAction = "") {
    if (saving) return;

    setSelected(review);
    setAction(nextAction);
    setReason("");
    setModerationError("");
    setNotice("");
  }

  function closeReview() {
    if (saving) return;

    setSelected(null);
    setAction("");
    setReason("");
    setModerationError("");
  }

  function selectAction(nextAction) {
    if (saving) return;

    setAction(nextAction);
    setReason("");
    setModerationError("");
  }

  function refreshReviews() {
    if (saving) return;

    closeReview();

    setLoading(true);

    setRefreshKey(
      (value) => value + 1
    );
  }

  function changePage(nextPage) {
    if (
      saving ||
      loading ||
      nextPage < 1 ||
      nextPage > pageCount
    ) {
      return;
    }

    closeReview();

    setLoading(true);

    setPage(nextPage);
  }

  function clearFilters() {
    if (saving) return;

    setSearch("");
    setRatingFilter("all");

    if (
      statusFilter !== "all" ||
      page !== 1
    ) {
      setLoading(true);
    }

    setStatusFilter("all");
    setPage(1);

    closeReview();
  }

  // ========================================
  // MODERATION VALIDATION
  // ========================================

  const requiresReason =
    action === "reject" ||
    action === "hide";

  const canModerate =
    Boolean(selected?.id) &&
    allowedActions(selected?.status).includes(action) &&
    (!requiresReason || Boolean(reason.trim())) &&
    reason.length <= MAX_REASON_LENGTH &&
    !saving &&
    !loading &&
    !error;

  // ========================================
  // SUBMIT MODERATION
  // ========================================

  async function submitModeration(event) {
    event.preventDefault();

    if (
      !canModerate ||
      moderationLock.current
    ) {
      return;
    }

    moderationLock.current = true;

    setSaving(true);
    setModerationError("");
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

      const messages = {
        approve: "Review approved successfully.",
        reject: "Review rejected successfully.",
        hide: "Review hidden successfully.",
      };

      const synced =
        result?.ratingCacheSynced ??
        result?.data?.ratingCacheSynced;

      setNotice(
        messages[action] +
          (
            synced === false
              ? " Provider ratings could not be refreshed."
              : ""
          )
      );

      setSelected(null);
      setAction("");
      setReason("");

      setLoading(true);
      setPage(1);

      setRefreshKey(
        (value) => value + 1
      );

    } catch (err) {
      console.error(
        "Review moderation failed:",
        err
      );

      const status = Number(
        err?.status ??
        err?.response?.status
      );

      if (status === 401) {
        setModerationError(
          "Your session has expired. Please sign in again."
        );

      } else if (status === 403) {
        setModerationError(
          "You do not have permission to moderate reviews."
        );

      } else if (
        status === 404 ||
        status === 409
      ) {
        setModerationError(
          "This review may have changed. Refresh and try again."
        );

      } else {
        setModerationError(
          "Unable to complete this action. Please try again."
        );
      }

    } finally {
      moderationLock.current = false;
      setSaving(false);
    }
  }

  // ========================================
  // PAGE UI
  // ========================================

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6 pb-8">

      {/* PAGE HEADER */}

      <header>

        <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
          Review{" "}

          <span className="text-[#F97316]">
            Management
          </span>
        </h1>

        <p className="mt-2 text-sm text-[#64748B]">
          Monitor customer feedback and maintain
          service quality across the platform.
        </p>

      </header>

      {/* SUMMARY CARDS */}

      <section className="grid gap-4 md:grid-cols-3">

        <Stat
          label="Total Reviews"
          description="All customer reviews"
          value={loading ? "—" : allTotal ?? "—"}
          Icon={TrendingUp}
        />

        <Stat
          label="Pending Reviews"
          description="Awaiting moderation"
          value={loading ? "—" : pendingTotal ?? "—"}
          Icon={ClipboardList}
        />

        <Stat
          label="Published Reviews"
          description="Visible to customers"
          value={loading ? "—" : publishedTotal ?? "—"}
          Icon={CheckCircle2}
        />

      </section>

      {/* SUCCESS MESSAGE */}

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-sm text-[#15803D]"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2
              size={19}
              className="shrink-0"
            />

            {notice}
          </span>

          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* LOADING ERROR */}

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
            onClick={refreshReviews}
            disabled={saving || loading}
            className="inline-flex items-center gap-2 font-semibold underline disabled:opacity-50"
          >
            <RefreshCw size={15} />
            Retry
          </button>
        </div>
      )}

      {/* TABLE AND DETAILS */}

      <div
        className={`grid items-start gap-5 ${
          selected
            ? "2xl:grid-cols-[minmax(0,1fr)_380px]"
            : ""
        }`}
      >

        {/* CUSTOMER REVIEWS TABLE */}

        <section className="min-w-0 space-y-5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">
                Customer Reviews
              </h2>

              <p className="mt-1 text-xs text-[#64748B]">
                View and manage customer feedback.
              </p>
            </div>

            {!loading && !error && (
              <span className="rounded-lg bg-[#FFF7ED] px-3 py-1.5 text-xs font-semibold text-[#C2410C]">
                {total} matching reviews
              </span>
            )}

          </div>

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

                onChange={(event) =>
                  setSearch(event.target.value)
                }

                aria-label="Search reviews on this page"

                placeholder="Search customer, provider or review..."

                className="w-full bg-transparent py-3 text-sm text-[#0F172A] outline-none placeholder:text-[#94A3B8]"
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="text-[#64748B]"
                >
                  <X size={16} />
                </button>
              )}

            </label>

            {/* STATUS FILTER */}

            <select
              value={statusFilter}

              disabled={saving}

              onChange={(event) => {
                closeReview();

                setLoading(true);

                setStatusFilter(event.target.value);

                setPage(1);
              }}

              aria-label="Filter by status"

              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-3 text-sm font-semibold text-[#0F172A] outline-none focus:border-[#F97316] disabled:opacity-50"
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

              onChange={(event) =>
                setRatingFilter(event.target.value)
              }

              aria-label="Filter by rating"

              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-3 text-sm font-semibold text-[#0F172A] outline-none focus:border-[#F97316]"
            >
              <option value="all">
                All Ratings
              </option>

              {[5, 4, 3, 2, 1].map((rating) => (
                <option
                  key={rating}
                  value={rating}
                >
                  {rating}{" "}
                  {rating === 1 ? "Star" : "Stars"}
                </option>
              ))}
            </select>

            {/* REFRESH BUTTON */}

            <button
              type="button"

              onClick={refreshReviews}

              disabled={loading || saving}

              title="Refresh reviews"

              aria-label="Refresh reviews"

              className="inline-flex items-center justify-center rounded-xl border border-[#E2E8F0] p-3 text-[#F97316] transition hover:bg-[#FFF7ED] disabled:opacity-40"
            >
              <RefreshCw
                size={18}
                className={
                  loading ? "animate-spin" : ""
                }
              />
            </button>

          </div>

          {(search.trim() ||
            ratingFilter !== "all") && (
            <p className="text-xs text-[#64748B]">
              Search and rating filters apply to the current page.
            </p>
          )}

          {/* REVIEW TABLE */}

          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">

            <table className="w-full min-w-[850px] text-left">

              <thead className="bg-[#FFF7ED] text-[11px] font-bold uppercase tracking-wide text-[#64748B]">

                <tr>
                  {[
                    "Review ID",
                    "Customer",
                    "Service Provider",
                    "Rating",
                    "Date",
                    "Status",
                    "Actions",
                  ].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className={`whitespace-nowrap px-4 py-4 ${
                        heading === "Actions"
                          ? "text-right"
                          : ""
                      }`}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>

              </thead>

              <tbody className="divide-y divide-[#E2E8F0] text-sm">

                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="p-12 text-center"
                    >
                      <div
                        role="status"
                        className="flex items-center justify-center gap-3 text-[#64748B]"
                      >
                        <Loader2
                          size={20}
                          className="animate-spin text-[#F97316]"
                        />

                        Loading reviews...
                      </div>
                    </td>
                  </tr>

                ) : error ? (

                  <tr>
                    <td
                      colSpan={7}
                      className="p-10 text-center text-[#64748B]"
                    >
                      Reviews are currently unavailable.
                    </td>
                  </tr>

                ) : filtered.length === 0 ? (

                  <tr>
                    <td
                      colSpan={7}
                      className="p-12 text-center"
                    >

                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF7ED] text-[#F97316]">
                        <ClipboardList size={23} />
                      </div>

                      <p className="mt-3 font-semibold text-[#0F172A]">
                        No reviews found
                      </p>

                      <p className="mt-1 text-xs text-[#64748B]">
                        Try changing your search or filters.
                      </p>

                      {(search ||
                        ratingFilter !== "all" ||
                        statusFilter !== "all") && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={clearFilters}
                          className="mt-4 text-sm font-semibold text-[#C2410C] hover:underline disabled:opacity-50"
                        >
                          Clear filters
                        </button>
                      )}

                    </td>
                  </tr>

                ) : (

                  filtered.map((review, index) => (
                    <tr
                      key={
                        review.id ||
                        `${review.bookingId}-${index}`
                      }

                      className={`transition-colors ${
                        selected?.id &&
                        selected.id === review.id
                          ? "bg-[#FFF7ED]"
                          : "hover:bg-[#FFFBF5]"
                      }`}
                    >

                      {/* REVIEW ID */}

                      <td
                        title={review.id}
                        className="whitespace-nowrap px-4 py-4 font-semibold text-[#0F172A]"
                      >
                        {review.id
                          ? `#${shortId(review.id)}`
                          : "—"}
                      </td>

                      {/* ACTUAL CUSTOMER NAME */}

                      <td className="px-4 py-4">

                        <PersonName
                          name={review.customerName}
                        />

                      </td>

                      {/* ACTUAL PROVIDER NAME */}

                      <td className="px-4 py-4">

                        <PersonName
                          name={review.providerName}
                        />

                      </td>

                      {/* RATING */}

                      <td className="whitespace-nowrap px-4 py-4">
                        <Stars
                          value={review.rating}
                        />
                      </td>

                      {/* DATE */}

                      <td className="whitespace-nowrap px-4 py-4 text-[#64748B]">
                        {dateOf(review.submittedAt)}
                      </td>

                      {/* STATUS */}

                      <td className="px-4 py-4">
                        <StatusBadge
                          status={review.status}
                        />
                      </td>

                      {/* ACTIONS */}

                      <td className="px-4 py-4">

                        <div className="flex justify-end gap-1.5">

                          <button
                            type="button"
                            disabled={saving}
                            title="View review"
                            aria-label={`View review ${review.id}`}

                            onClick={() =>
                              openReview(review)
                            }

                            className="rounded-lg p-2 text-[#F97316] hover:bg-[#FFEDD5] disabled:opacity-50"
                          >
                            <Eye size={18} />
                          </button>

                          {review.status === "Pending" &&
                            review.id && (
                              <>

                                <button
                                  type="button"
                                  disabled={saving}
                                  title="Approve review"
                                  aria-label={`Approve review ${review.id}`}

                                  onClick={() =>
                                    openReview(
                                      review,
                                      "approve"
                                    )
                                  }

                                  className="rounded-lg p-2 text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-50"
                                >
                                  <CheckCircle2 size={18} />
                                </button>

                                <button
                                  type="button"
                                  disabled={saving}
                                  title="Reject review"
                                  aria-label={`Reject review ${review.id}`}

                                  onClick={() =>
                                    openReview(
                                      review,
                                      "reject"
                                    )
                                  }

                                  className="rounded-lg p-2 text-[#DC2626] hover:bg-[#FEE2E2] disabled:opacity-50"
                                >
                                  <XCircle size={18} />
                                </button>

                              </>
                            )}

                          {review.status === "Published" &&
                            review.id && (
                              <button
                                type="button"
                                disabled={saving}
                                title="Hide review"
                                aria-label={`Hide review ${review.id}`}

                                onClick={() =>
                                  openReview(
                                    review,
                                    "hide"
                                  )
                                }

                                className="rounded-lg p-2 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626] disabled:opacity-50"
                              >
                                <EyeOff size={18} />
                              </button>
                            )}

                        </div>
                      </td>

                    </tr>
                  ))
                )}

              </tbody>
            </table>

          </div>

          {/* PAGINATION */}

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">

            <span>
              {loading
                ? "Loading reviews..."
                : error
                  ? "Reviews unavailable"
                  : `${filtered.length} shown on page ${page} · ${total} matching status`}
            </span>

            <div className="flex items-center gap-2">

              <button
                type="button"

                onClick={() =>
                  changePage(page - 1)
                }

                disabled={
                  page <= 1 ||
                  loading ||
                  saving ||
                  Boolean(error)
                }

                aria-label="Previous page"

                className="rounded-lg border border-[#E2E8F0] p-2 hover:bg-[#FFF7ED] disabled:opacity-40"
              >
                <ChevronLeft size={16} />
              </button>

              <span className="rounded-lg bg-[#FFF7ED] px-3 py-2 font-semibold text-[#C2410C]">
                {page} / {pageCount}
              </span>

              <button
                type="button"

                onClick={() =>
                  changePage(page + 1)
                }

                disabled={
                  page >= pageCount ||
                  loading ||
                  saving ||
                  Boolean(error)
                }

                aria-label="Next page"

                className="rounded-lg border border-[#E2E8F0] p-2 hover:bg-[#FFF7ED] disabled:opacity-40"
              >
                <ChevronRight size={16} />
              </button>

            </div>
          </div>

        </section>

        {/* ========================================
            REVIEW DETAILS PANEL
        ======================================== */}

        {selected && (
          <section
            aria-label="Review details and moderation"
            className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"
          >

            {/* PANEL HEADER */}

            <div className="flex items-start justify-between gap-3">

              <div className="min-w-0">

                <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0F172A]">

                  <ShieldCheck
                    size={21}
                    className="shrink-0 text-[#F97316]"
                  />

                  Review Details
                </h2>

                <p className="mt-2 break-all text-xs text-[#64748B]">
                  {selected.id
                    ? `#${selected.id}`
                    : "Review ID unavailable"}
                </p>

              </div>

              <button
                type="button"
                onClick={closeReview}
                disabled={saving}
                aria-label="Close review details"
                className="rounded-lg p-2 text-[#64748B] hover:bg-[#F8FAFC] disabled:opacity-50"
              >
                <X size={20} />
              </button>

            </div>

            {/* STATUS AND DATE */}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">

              <StatusBadge
                status={selected.status}
              />

              <span className="text-xs text-[#64748B]">
                {dateOf(selected.submittedAt)}
              </span>

            </div>

            {/* REVIEW INFORMATION */}

            <div className="mt-5 grid gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-2">

              {/* CUSTOMER NAME */}

              <div className="min-w-0">

                <p className="text-xs text-[#64748B]">
                  Customer
                </p>

                <div className="mt-1 text-sm">

                  <PersonName
                    name={selected.customerName}
                  />

                </div>

              </div>

              {/* PROVIDER NAME */}

              <div className="min-w-0">

                <p className="text-xs text-[#64748B]">
                  Service Provider
                </p>

                <div className="mt-1 text-sm">

                  <PersonName
                    name={selected.providerName}
                  />

                </div>

              </div>

              {/* BOOKING ID */}

              <div>

                <p className="text-xs text-[#64748B]">
                  Booking ID
                </p>

                <p
                  title={selected.bookingId}
                  className="mt-1 break-all text-sm font-semibold text-[#0F172A]"
                >
                  {shortId(selected.bookingId)}
                </p>

              </div>

              {/* CUSTOMER RATING */}

              <div>

                <p className="text-xs text-[#64748B]">
                  Customer Rating
                </p>

                <div className="mt-1">

                  <Stars
                    value={selected.rating}
                  />

                </div>

              </div>

              {/* SERVICE NAME */}

              {selected.serviceName && (
                <div className="sm:col-span-2">

                  <p className="text-xs text-[#64748B]">
                    Service
                  </p>

                  <p className="mt-1 break-words text-sm font-semibold text-[#0F172A]">
                    {selected.serviceName}
                  </p>

                </div>
              )}

            </div>

            {/* CUSTOMER FEEDBACK */}

            <div className="mt-6">

              <h3 className="text-sm font-bold text-[#0F172A]">
                Customer Feedback
              </h3>

              <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-[#F8FAFC] p-4 text-sm leading-7 text-[#334155]">
                {selected.text ||
                  "No written feedback provided."}
              </p>

            </div>

            {/* PREVIOUS MODERATION REASON */}

            {selected.moderationReason && (
              <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">

                <p className="text-xs font-semibold text-[#64748B]">
                  Moderation Reason
                </p>

                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#334155]">
                  {selected.moderationReason}
                </p>

              </div>
            )}

            {/* MODERATION CONTROLS */}

            {selected.id &&
              allowedActions(selected.status).length > 0 && (

                <div className="mt-6 border-t border-[#E2E8F0] pt-5">

                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Moderation
                  </h3>

                  <p className="mt-1 text-xs text-[#64748B]">
                    Select an appropriate action for this review.
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">

                    {selected.status === "Pending" && (
                      <>

                        {/* APPROVE */}

                        <button
                          type="button"

                          disabled={saving}

                          aria-pressed={action === "approve"}

                          onClick={() =>
                            selectAction("approve")
                          }

                          className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${
                            action === "approve"
                              ? "border-[#15803D] bg-[#DCFCE7] text-[#15803D]"
                              : "border-[#E2E8F0] text-[#334155]"
                          }`}
                        >
                          <CheckCircle2 size={16} />

                          Approve
                        </button>

                        {/* REJECT */}

                        <button
                          type="button"

                          disabled={saving}

                          aria-pressed={action === "reject"}

                          onClick={() =>
                            selectAction("reject")
                          }

                          className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${
                            action === "reject"
                              ? "border-[#DC2626] bg-[#FEE2E2] text-[#DC2626]"
                              : "border-[#E2E8F0] text-[#334155]"
                          }`}
                        >
                          <XCircle size={16} />

                          Reject
                        </button>

                      </>
                    )}

                    {/* HIDE */}

                    {selected.status === "Published" && (
                      <button
                        type="button"

                        disabled={saving}

                        aria-pressed={action === "hide"}

                        onClick={() =>
                          selectAction("hide")
                        }

                        className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold disabled:opacity-50 ${
                          action === "hide"
                            ? "border-[#DC2626] bg-[#FEE2E2] text-[#DC2626]"
                            : "border-[#E2E8F0] text-[#334155]"
                        }`}
                      >
                        <EyeOff size={16} />

                        Hide Review
                      </button>
                    )}

                  </div>

                  {/* MODERATION CONFIRMATION */}

                  {action && (
                    <form
                      onSubmit={submitModeration}
                      className="mt-5 space-y-3"
                    >

                      <div
                        className={`rounded-lg p-3 text-xs leading-5 ${
                          action === "approve"
                            ? "bg-[#F0FDF4] text-[#15803D]"
                            : "bg-[#FFF7ED] text-[#9A3412]"
                        }`}
                      >
                        {action === "approve"
                          ? "Approving this review will make it visible to customers."
                          : action === "reject"
                            ? "Rejecting this review will prevent it from being published."
                            : "Hiding this review will remove it from public visibility."}
                      </div>

                      {/* REASON */}

                      <label
                        htmlFor="moderation-reason"
                        className="block text-sm font-semibold text-[#334155]"
                      >
                        Reason{" "}

                        <span className="font-normal text-[#64748B]">
                          {requiresReason
                            ? "(required)"
                            : "(optional)"}
                        </span>
                      </label>

                      <textarea
                        id="moderation-reason"

                        value={reason}

                        onChange={(event) => {
                          setReason(event.target.value);
                          setModerationError("");
                        }}

                        required={requiresReason}

                        disabled={saving}

                        maxLength={MAX_REASON_LENGTH}

                        rows={4}

                        placeholder="Explain your decision..."

                        className="w-full resize-y rounded-xl border border-[#E2E8F0] bg-white p-3 text-sm leading-6 outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15 disabled:opacity-50"
                      />

                      <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">

                        <span>
                          Follow platform moderation policy.
                        </span>

                        <span className="shrink-0">
                          {reason.length}/{MAX_REASON_LENGTH}
                        </span>

                      </div>

                      {/* MODERATION ERROR */}

                      {moderationError && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]"
                        >
                          <AlertCircle
                            size={16}
                            className="shrink-0"
                          />

                          {moderationError}
                        </div>
                      )}

                      {/* BUTTONS */}

                      <div className="flex flex-wrap gap-2 pt-2">

                        <button
                          type="button"

                          disabled={saving}

                          onClick={() =>
                            selectAction("")
                          }

                          className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-50"
                        >
                          Cancel
                        </button>

                        <button
                          type="submit"

                          disabled={!canModerate}

                          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                            action === "approve"
                              ? "bg-[#15803D] hover:bg-[#166534]"
                              : "bg-[#DC2626] hover:bg-[#B91C1C]"
                          }`}
                        >

                          {saving ? (
                            <>
                              <Loader2
                                size={16}
                                className="animate-spin"
                              />

                              Saving...
                            </>
                          ) : (
                            action === "approve"
                              ? "Confirm Approval"
                              : action === "reject"
                                ? "Confirm Rejection"
                                : "Confirm Hide"
                          )}

                        </button>

                      </div>

                    </form>
                  )}

                </div>
            )}

            {allowedActions(selected.status).length === 0 && (
              <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
                No further moderation actions are available for this review.
              </div>
            )}

            {!selected.id && (
              <p className="mt-4 text-xs text-[#B91C1C]">
                Moderation is unavailable for this review.
              </p>
            )}

          </section>
        )}

      </div>
    </div>
  );
}