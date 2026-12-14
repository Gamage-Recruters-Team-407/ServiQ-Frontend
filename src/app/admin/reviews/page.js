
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

const ACTIONS = {
  approve: {
    label: "Approve",
    title: "Approve Review",
    confirm: "Confirm Approval",
    description:
      "This review will be published and included in the provider's public rating.",
    success: "Review approved successfully.",
    Icon: CheckCircle2,
    style:
      "border-green-200 bg-green-50 text-green-700 hover:bg-green-100",
    confirmStyle:
      "bg-green-700 hover:bg-green-800",
  },

  reject: {
    label: "Reject",
    title: "Reject Review",
    confirm: "Confirm Rejection",
    description:
      "This review will not be published. The customer will no longer be able to edit it.",
    success: "Review rejected successfully.",
    Icon: XCircle,
    style:
      "border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
    confirmStyle:
      "bg-red-600 hover:bg-red-700",
  },

  hide: {
    label: "Hide",
    title: "Hide Review",
    confirm: "Confirm Hide",
    description:
      "This review will be removed from public visibility and excluded from the provider's rating.",
    success: "Review hidden successfully.",
    Icon: EyeOff,
    style:
      "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100",
    confirmStyle:
      "bg-red-600 hover:bg-red-700",
  },
};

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

function getDisplayValue(
  record,
  keys,
  fallback = ""
) {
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

  return [
    record.firstName ?? record.first_name,
    record.lastName ?? record.last_name,
  ]
    .filter(validName)
    .map((name) => name.trim())
    .join(" ");
}

// ========================================
// CUSTOMER NAME
// ========================================

function resolveCustomerName(review) {
  const directName = getDisplayValue(review, [
    "customerName",
    "customer_name",
    "customer.fullName",
    "customer.full_name",
    "customer.name",
    "customerId.name",
    "customer_id.name",
    "customer.user.name",
    "customer.user_id.name",
  ]);

  if (directName) return directName;

  const candidates = [
    review.customer,
    review.customerId,
    review.customer_id,
    review.customerUser,
  ];

  for (const item of candidates) {
    const name =
      getFullName(item?.profile_details) ||
      getFullName(item) ||
      getFullName(item?.user) ||
      getFullName(item?.userId) ||
      getFullName(item?.user_id);

    if (name) return name;
  }

  return "";
}

// ========================================
// PROVIDER NAME
// ========================================

function resolveProviderName(review) {
  const directName = getDisplayValue(review, [
    "providerName",
    "provider_name",
    "serviceProviderName",
    "service_provider_name",
    "provider.businessName",
    "provider.business_name",
    "provider.business_information.business_name",
    "provider.display_name",
    "provider.name",
    "providerId.business_information.business_name",
    "provider_id.business_information.business_name",
    "providerId.businessName",
    "provider_id.business_name",
    "providerId.name",
    "provider_id.name",
    "serviceProvider.name",
  ]);

  if (directName) return directName;

  const candidates = [
    review.provider,
    review.providerId,
    review.provider_id,
    review.serviceProvider,
    review.providerUser,
  ];

  for (const item of candidates) {
    const name =
      getFullName(item) ||
      getFullName(item?.user) ||
      getFullName(item?.userId) ||
      getFullName(item?.user_id);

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
  if (raw === "removed") return "Removed";

  if (
    raw === "submitted" ||
    raw === "pending" ||
    raw === "pending approval" ||
    raw === "pending moderation"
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

// ========================================
// DATE AND RATING HELPERS
// ========================================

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
    timeZone: "Asia/Colombo",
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
// NORMALIZE API RESPONSE
// ========================================

function normalizeReview(review) {
  return {
    id: getId(review.id ?? review._id),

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
      typeof (
        review.text ?? review.review_text
      ) === "string"
        ? review.text ?? review.review_text
        : "",

    status: statusOf(review),

    moderationStatus: String(
      review.moderationStatus ??
        review.moderation_status ??
        ""
    )
      .trim()
      .toLowerCase(),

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

// ========================================
// ADMIN MODERATION PERMISSIONS
// ========================================

function allowedActions(review) {
  if (!OBJECT_ID.test(review?.id ?? "")) {
    return [];
  }

  // Pending reviews

  if (
    review.status === "Pending" &&
    review.moderationStatus === "pending"
  ) {
    return ["approve", "reject"];
  }

  // Published reviews

  if (
    review.status === "Published" &&
    review.moderationStatus === "approved"
  ) {
    return ["hide"];
  }

  // Hidden and rejected reviews
  // are available for viewing only.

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
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${badgeStyle(status)}`}
    >
      {status}
    </span>
  );
}

// ========================================
// PERSON NAME
// ========================================

function PersonName({ name }) {
  return name ? (
    <span className="break-words font-semibold text-[#0F172A]">
      {name}
    </span>
  ) : (
    <span className="text-xs text-[#94A3B8]">
      Name unavailable
    </span>
  );
}

// ========================================
// STATISTICS CARD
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
// MAIN ADMIN REVIEWS PAGE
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

  // ========================================
  // POPUP STATES
  // ========================================

  const [selected, setSelected] =
    useState(null);

  const [action, setAction] = useState("");

  const [reason, setReason] = useState("");

  const [saving, setSaving] =
    useState(false);

  const [moderationError, setModerationError] =
    useState("");

  const [staleReview, setStaleReview] =
    useState(false);

  const moderationLock = useRef(false);

  const dialogRef = useRef(null);

  const contentRef = useRef(null);

  // ========================================
  // OPEN AND CLOSE CENTERED POPUP
  // ========================================

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (selected && !dialog.open) {
      dialog.showModal();
    }

    if (!selected && dialog.open) {
      dialog.close();
    }

  }, [selected]);

  // Prevent background scrolling
  // while the popup is open.

  useEffect(() => {
    if (!selected) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow =
        previousOverflow;
    };

  }, [selected]);

  // Show the relevant content whenever
  // a moderation action is selected.

  useEffect(() => {
    if (!contentRef.current) return;

    contentRef.current.scrollTop = 0;

  }, [action, selected]);

  // ========================================
  // FETCH REVIEWS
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
        if (
          listResult.status !== "fulfilled"
        ) {
          throw listResult.reason;
        }

        const response = listResult.value;

        const records =
          response?.data?.reviews;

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
          if (
            result.status !== "fulfilled"
          ) {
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
  // OPEN REVIEW DETAILS
  // ========================================

  function openReview(review) {
    if (saving || loading) return;

    setSelected(review);
    setAction("");
    setReason("");
    setModerationError("");
    setStaleReview(false);
    setNotice("");
  }

  // ========================================
  // CLOSE REVIEW DETAILS
  // ========================================

  function closeReview() {
    if (saving) return;

    setSelected(null);
    setAction("");
    setReason("");
    setModerationError("");
    setStaleReview(false);
  }

  // ========================================
  // SELECT MODERATION ACTION
  // ========================================

  function selectAction(nextAction) {
    if (saving || staleReview) return;

    if (
      nextAction !== "" &&
      !allowedActions(selected).includes(nextAction)
    ) {
      return;
    }

    setAction(nextAction);
    setReason("");
    setModerationError("");
  }

  // ========================================
  // REFRESH REVIEWS
  // ========================================

  function refreshReviews() {
    if (saving) return;

    closeReview();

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

  // ========================================
  // CLEAR FILTERS
  // ========================================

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
  // VALIDATE MODERATION
  // ========================================

  const requiresReason =
    action === "reject" ||
    action === "hide";

  const canModerate =
    !staleReview &&
    Boolean(selected?.id) &&
    allowedActions(selected).includes(action) &&
    (!requiresReason ||
      Boolean(reason.trim())) &&
    reason.length <= MAX_REASON_LENGTH &&
    !saving &&
    !loading &&
    !error;

  // ========================================
  // SUBMIT MODERATION
  //
  // Existing backend API is unchanged.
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
            reason:
              reason.trim() || undefined,
          },
        }
      );

      const synced =
        result?.ratingCacheSynced ??
        result?.data?.ratingCacheSynced;

      setNotice(
        ACTIONS[action].success +
          (
            synced === false
              ? " Provider ratings could not be refreshed."
              : ""
          )
      );

      // Close popup after success.

      setSelected(null);
      setAction("");
      setReason("");

      // Refresh reviews without resetting
      // the current pagination position.

      setLoading(true);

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
        setStaleReview(true);
        setAction("");

        setModerationError(
          "This review has changed. Please refresh the reviews before trying again."
        );

      } else {
        setModerationError(
          err?.message ||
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

      {/* ====================================
          SUMMARY CARDS
      ==================================== */}

      <section className="grid gap-4 md:grid-cols-3">

        <Stat
          label="Total Reviews"
          description="All customer reviews"
          value={
            loading ? "—" : allTotal ?? "—"
          }
          Icon={TrendingUp}
        />

        <Stat
          label="Pending Reviews"
          description="Awaiting moderation"
          value={
            loading ? "—" : pendingTotal ?? "—"
          }
          Icon={ClipboardList}
        />

        <Stat
          label="Published Reviews"
          description="Visible to customers"
          value={
            loading ? "—" : publishedTotal ?? "—"
          }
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

      {/* ERROR MESSAGE */}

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

      {/* ====================================
          FULL WIDTH CUSTOMER REVIEWS TABLE

          No side panel.
          No conditional grid columns.
      ==================================== */}

      <section className="w-full min-w-0 space-y-5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-5">

        {/* TABLE HEADER */}

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>
            <h2 className="text-lg font-extrabold text-[#0F172A]">
              Customer Reviews
            </h2>

            <p className="mt-1 text-xs text-[#64748B]">
              Click any review row to view details
              and moderate the review.
            </p>
          </div>

          {!loading && !error && (
            <span className="rounded-lg bg-[#FFF7ED] px-3 py-1.5 text-xs font-semibold text-[#C2410C]">
              {total} matching reviews
            </span>
          )}

        </div>

        {/* ====================================
            FILTER BAR
        ==================================== */}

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
              aria-label="Search reviews on current page"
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
              <option key={rating} value={rating}>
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
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] p-3 text-sm font-semibold text-[#F97316] transition hover:bg-[#FFF7ED] disabled:opacity-40"
          >
            <RefreshCw
              size={18}
              className={
                loading ? "animate-spin" : ""
              }
            />

            Refresh
          </button>

        </div>

        {(search.trim() ||
          ratingFilter !== "all") && (
          <p className="text-xs text-[#64748B]">
            Search and rating filters apply to
            the current page.
          </p>
        )}

        {/* ====================================
            REVIEW TABLE
        ==================================== */}

        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">

          <table className="w-full min-w-[740px] text-left">

            <thead className="bg-[#FFF7ED] text-[11px] font-bold uppercase tracking-wide text-[#64748B]">

              <tr>
                {[
                  "Review ID",
                  "Customer",
                  "Service Provider",
                  "Rating",
                  "Date",
                  "Status",
                  "Details",
                ].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className={`whitespace-nowrap px-4 py-4 ${
                      heading === "Details"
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

                /* LOADING STATE */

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

                /* ERROR STATE */

                <tr>
                  <td
                    colSpan={7}
                    className="p-10 text-center text-[#64748B]"
                  >
                    Reviews are currently unavailable.
                  </td>
                </tr>

              ) : filtered.length === 0 ? (

                /* EMPTY STATE */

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
                        onClick={clearFilters}
                        className="mt-4 text-sm font-semibold text-[#C2410C] hover:underline"
                      >
                        Clear filters
                      </button>
                    )}

                  </td>
                </tr>

              ) : (

                /* ====================================
                   CLICKABLE REVIEW ROWS
                ==================================== */

                filtered.map((review, index) => (
                  <tr
                    key={
                      review.id ||
                      `${review.bookingId}-${index}`
                    }

                    onClick={() =>
                      openReview(review)
                    }

                    className="cursor-pointer transition-colors hover:bg-[#FFF7ED] focus-within:bg-[#FFF7ED]"
                  >

                    {/* REVIEW ID */}

                    <td
                      title={review.id}
                      className="whitespace-nowrap px-4 py-4 text-xs font-semibold text-[#0F172A]"
                    >
                      {review.id
                        ? `#${shortId(review.id)}`
                        : "—"}
                    </td>

                    {/* CUSTOMER NAME */}

                    <td className="px-4 py-4">
                      <PersonName
                        name={review.customerName}
                      />
                    </td>

                    {/* PROVIDER NAME */}

                    <td className="px-4 py-4">
                      <PersonName
                        name={review.providerName}
                      />
                    </td>

                    {/* RATING */}

                    <td className="whitespace-nowrap px-4 py-4">
                      <Stars value={review.rating} />
                    </td>

                    {/* DATE */}

                    <td className="whitespace-nowrap px-4 py-4 text-xs text-[#64748B]">
                      {dateOf(review.submittedAt)}
                    </td>

                    {/* STATUS */}

                    <td className="px-4 py-4">
                      <StatusBadge
                        status={review.status}
                      />
                    </td>

                    {/* VIEW DETAILS */}

                    <td className="px-4 py-4">

                      <div className="flex justify-end">

                        <button
                          type="button"
                          disabled={saving}
                          aria-label={`View review ${review.id}`}

                          onClick={(event) => {
                            event.stopPropagation();
                            openReview(review);
                          }}

                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 focus-visible:outline-2 focus-visible:outline-orange-600 disabled:opacity-50"
                        >
                          <Eye size={15} />

                          View
                        </button>

                      </div>

                    </td>

                  </tr>
                ))

              )}

            </tbody>

          </table>

        </div>

        {/* ====================================
            PAGINATION
        ==================================== */}

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">

          <span>
            {loading
              ? "Loading reviews..."
              : error
                ? "Reviews unavailable"
                : `${filtered.length} shown on page ${page} · ${total} matching status`}
          </span>

          <div className="flex items-center gap-2">

            {/* PREVIOUS PAGE */}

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

            {/* NEXT PAGE */}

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
          CENTERED REVIEW DETAILS POPUP

          This dialog is outside the table.
          It does not affect the page layout.
          It opens above the entire dashboard.
      ======================================== */}

      <dialog
        ref={dialogRef}

        aria-labelledby="review-dialog-title"

        onCancel={(event) => {
          event.preventDefault();
          closeReview();
        }}

        onClick={(event) => {
          if (
            event.target === event.currentTarget
          ) {
            closeReview();
          }
        }}

        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-[540px] max-h-[90dvh] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-0 text-[#0F172A] shadow-2xl backdrop:bg-black/50"
      >

        {selected && (

          <form
            onSubmit={submitModeration}
            className="flex max-h-[88dvh] flex-col"
          >

            {/* ====================================
                FIXED POPUP HEADER
            ==================================== */}

            <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E2E8F0] px-5 py-4 sm:px-6">

              <div>

                <h2
                  id="review-dialog-title"
                  className="flex items-center gap-2 text-lg font-bold"
                >
                  <ShieldCheck
                    size={21}
                    className="text-[#F97316]"
                  />

                  {action
                    ? ACTIONS[action].title
                    : "Review Details"}
                </h2>

                <p className="mt-1 text-xs text-[#64748B]">
                  Review #{shortId(selected.id)}
                </p>

              </div>

              {/* CLOSE BUTTON */}

              <button
                type="button"
                onClick={closeReview}
                disabled={saving}
                aria-label="Close review popup"
                className="rounded-lg p-2 text-[#64748B] transition hover:bg-slate-100 disabled:opacity-50"
              >
                <X size={20} />
              </button>

            </header>

            {/* ====================================
                SCROLLABLE POPUP CONTENT
            ==================================== */}

            <div
              ref={contentRef}
              className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6"
            >

              {/* STATUS AND DATE */}

              <div className="flex items-center justify-between gap-2">

                <StatusBadge
                  status={selected.status}
                />

                <span className="text-xs text-[#64748B]">
                  {dateOf(selected.submittedAt)}
                </span>

              </div>

              {/* CUSTOMER AND PROVIDER INFORMATION */}

              <div className="grid grid-cols-2 gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm">

                <div className="min-w-0">

                  <p className="mb-1 text-xs text-[#64748B]">
                    Customer
                  </p>

                  <PersonName
                    name={selected.customerName}
                  />

                </div>

                <div className="min-w-0">

                  <p className="mb-1 text-xs text-[#64748B]">
                    Service Provider
                  </p>

                  <PersonName
                    name={selected.providerName}
                  />

                </div>

                <div className="min-w-0">

                  <p className="mb-1 text-xs text-[#64748B]">
                    Service
                  </p>

                  <p className="break-words font-semibold">
                    {selected.serviceName ||
                      "Service unavailable"}
                  </p>

                </div>

                <div>

                  <p className="mb-1 text-xs text-[#64748B]">
                    Rating
                  </p>

                  <Stars value={selected.rating} />

                </div>

              </div>

              {/* REVIEW CONTENT */}

              {!action && (
                <>

                  <div>

                    <h3 className="mb-2 text-sm font-bold">
                      Customer Feedback
                    </h3>

                    <p className="whitespace-pre-wrap break-words rounded-xl border border-[#E2E8F0] bg-white p-4 text-sm leading-6 text-[#334155]">
                      {selected.text ||
                        "No written feedback provided."}
                    </p>

                  </div>

                  {/* BOOKING ID */}

                  <div>

                    <p className="text-xs text-[#64748B]">
                      Booking ID
                    </p>

                    <p className="mt-1 break-all text-xs font-medium text-[#334155]">
                      {selected.bookingId ||
                        "Unavailable"}
                    </p>

                  </div>

                  {/* PREVIOUS MODERATION REASON */}

                  {selected.moderationReason && (
                    <div className="rounded-xl bg-[#F8FAFC] p-3 text-sm">

                      <p className="mb-1 text-xs font-semibold text-[#64748B]">
                        Moderation Reason
                      </p>

                      <p className="whitespace-pre-wrap break-words">
                        {selected.moderationReason}
                      </p>

                    </div>
                  )}

                </>
              )}

              {/* ====================================
                  COMPACT CONFIRMATION SCREEN

                  After selecting an action,
                  show only the information needed
                  to confirm that action.
              ==================================== */}

              {action && !staleReview && (

                <div className="space-y-4">

                  <div>

                    <h3 className="mb-2 text-sm font-bold">
                      Customer Feedback
                    </h3>

                    <p className="max-h-28 overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-[#F8FAFC] p-3 text-sm leading-6 text-[#334155]">
                      {selected.text ||
                        "No written feedback provided."}
                    </p>

                  </div>

                  {/* ACTION DESCRIPTION */}

                  <div
                    className={`rounded-xl p-3 text-sm leading-6 ${
                      action === "approve"
                        ? "bg-green-50 text-green-700"
                        : "bg-orange-50 text-orange-800"
                    }`}
                  >
                    {ACTIONS[action].description}
                  </div>

                  {/* MODERATION REASON */}

                  <div>

                    <label
                      htmlFor="moderation-reason"
                      className="mb-2 block text-sm font-semibold"
                    >
                      Reason{" "}

                      <span className="font-normal text-[#64748B]">
                        ({requiresReason
                          ? "required"
                          : "optional"})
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
                      rows={3}

                      placeholder={
                        requiresReason
                          ? "Enter the reason for your decision..."
                          : "Add an optional reason..."
                      }

                      className="w-full resize-none rounded-xl border border-[#E2E8F0] p-3 text-sm leading-6 outline-none focus:border-[#F97316] focus:ring-2 focus:ring-orange-100 disabled:opacity-50"
                    />

                    <p className="mt-1 text-right text-xs text-[#64748B]">
                      {reason.length}/{MAX_REASON_LENGTH}
                    </p>

                  </div>

                </div>

              )}

            </div>

            {/* ====================================
                FIXED ERROR MESSAGE
            ==================================== */}

            {moderationError && (

              <div className="shrink-0 px-5 pb-3 sm:px-6">

                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700"
                >
                  <AlertCircle
                    size={17}
                    className="shrink-0"
                  />

                  {moderationError}
                </div>

              </div>

            )}

            {/* ====================================
                FIXED POPUP FOOTER

                Buttons are always visible.
                No page scrolling required.
            ==================================== */}

            <footer className="shrink-0 space-y-3 border-t border-[#E2E8F0] bg-white px-5 py-4 sm:px-6">

              {/* ====================================
                  VIEW MODE
              ==================================== */}

              {!action && !staleReview && (

                <div className="flex flex-wrap items-center justify-end gap-2">

                  {/* CLOSE */}

                  <button
                    type="button"
                    onClick={closeReview}
                    disabled={saving}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Close
                  </button>

                  {/* AVAILABLE ADMIN ACTIONS */}

                  {allowedActions(selected).map(
                    (item) => {

                      const config = ACTIONS[item];

                      const Icon = config.Icon;

                      return (
                        <button
                          key={item}
                          type="button"
                          disabled={saving}

                          onClick={() =>
                            selectAction(item)
                          }

                          className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${config.style}`}
                        >
                          <Icon size={16} />

                          {config.label}
                        </button>
                      );
                    }
                  )}

                </div>

              )}

              {/* ====================================
                  CONFIRMATION MODE
              ==================================== */}

              {action && !staleReview && (

                <div className="flex flex-wrap justify-end gap-2">

                  {/* BACK BUTTON */}

                  <button
                    type="button"
                    disabled={saving}

                    onClick={() =>
                      selectAction("")
                    }

                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    Back
                  </button>

                  {/* CONFIRM BUTTON */}

                  <button
                    type="submit"
                    disabled={!canModerate}

                    className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${ACTIONS[action].confirmStyle}`}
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
                        {action === "approve" ? (
                          <CheckCircle2 size={17} />
                        ) : action === "reject" ? (
                          <XCircle size={17} />
                        ) : (
                          <EyeOff size={17} />
                        )}

                        {ACTIONS[action].confirm}
                      </>

                    )}

                  </button>

                </div>

              )}

              {/* ====================================
                  REVIEW STATUS CONFLICT
              ==================================== */}

              {staleReview && (

                <div className="flex flex-wrap justify-end gap-2">

                  <button
                    type="button"
                    onClick={closeReview}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"
                  >
                    Close
                  </button>

                  <button
                    type="button"
                    onClick={refreshReviews}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#F97316] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#EA580C]"
                  >
                    <RefreshCw size={16} />

                    Refresh Reviews
                  </button>

                </div>

              )}

              {/* FINALIZED REVIEWS */}

              {!action &&
                !staleReview &&
                allowedActions(selected).length === 0 && (

                <p className="text-center text-xs text-[#64748B]">
                  No further moderation actions are
                  available for this review.
                </p>

              )}

            </footer>

          </form>

        )}

      </dialog>

    </div>
  );
}
