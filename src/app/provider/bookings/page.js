"use client";

/*
 * Provider > Bookings  (Dev7 - Booking Management)
 * ------------------------------------------------
 * Lets the provider answer new booking requests (Accept / Reject)
 * and see their accepted and past bookings.
 *
 * Page layout (top to bottom):
 *   1. Header + Refresh button
 *   2. Mock mode notice (only when NEXT_PUBLIC_USE_MOCK_BOOKINGS=true)
 *   3. 3 summary cards = the tabs (Requests / Accepted / History)
 *      - click a card to open that tab
 *      - the number on each card is the total bookings in that tab
 *   4. Search + filters card (search box, status chips)
 *   5. Success / error message after Accept or Reject
 *   6. Booking cards (2 per row on large screens) + Previous / Next
 *   7. Reject reason popup (ReasonModal)
 *
 * The selected tab is kept in the URL (?tab=requests | accepted | history),
 * so the Provider Dashboard cards can link straight to a tab.
 *
 * Data: bookingService.getProviderBookings({ tab, status, search, page, limit })
 * Actions: bookingService.acceptBooking(id) / rejectBooking(id, reason)
 * Style follows the Provider Dashboard (cards with a coloured top bar + "View ->").
 */

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Briefcase, CheckCircle2, Clock, RefreshCw, Search } from "lucide-react";
import { bookingService, isBookingMockMode } from "@/services/bookingService";
import BookingCard from "@/components/booking/BookingCard";
import ReasonModal from "@/components/booking/ReasonModal";
import StateMessage from "@/components/booking/StateMessage";
import { formatStatus, getBookingId, getErrorMessage } from "@/components/booking/bookingHelpers";

// The 3 tabs. Each one is also shown as a summary card.
// statuses = the status chips shown inside that tab.
const TABS = [
  {
    key: "requests",
    label: "Requests",
    statuses: ["REQUESTED"],
    note: "Awaiting your response",
    Icon: Clock,
    accent: "bg-[#FFF7ED] text-[#EA580C] border-[#FED7AA]",
    topBar: "from-[#F97316] to-[#FB923C]",
    emptyTitle: "No new booking requests",
    emptyHint: "New requests from customers will appear here.",
  },
  {
    key: "accepted",
    label: "Accepted",
    statuses: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS", "DISPUTED"],
    note: "Accepted, confirmed & in progress",
    Icon: Briefcase,
    accent: "bg-sky-50 text-sky-600 border-sky-200/80",
    topBar: "from-sky-500 to-sky-400",
    emptyTitle: "No accepted bookings",
    emptyHint: "Bookings you accept will appear here.",
  },
  {
    key: "history",
    label: "History",
    statuses: ["COMPLETED", "CANCELLED", "REJECTED"],
    note: "Completed, cancelled & rejected",
    Icon: CheckCircle2,
    accent: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    topBar: "from-emerald-500 to-teal-400",
    emptyTitle: "No past bookings yet",
    emptyHint: "Completed, cancelled and rejected bookings will appear here.",
  },
];

// 6 per page = 3 rows of 2 cards
const PAGE_SIZE = 6;

// The real backend expects title-case statuses ("Completed", "In Progress").
// Mock mode keeps the uppercase values.
const API_STATUS = {
  REQUESTED: "Requested",
  ACCEPTED: "Accepted",
  CONFIRMED: "Confirmed",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
  DISPUTED: "Disputed",
};

function toApiStatus(value) {
  if (!value) return "";
  return isBookingMockMode ? value : API_STATUS[value] || value;
}

// White outline button (Refresh / Reset / Previous / Next)
const BUTTON =
  "rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#9A3412] transition hover:bg-[#FFF7ED] disabled:opacity-50";

// Status chips: orange when selected
function chipClass(active) {
  return `shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
    active
      ? "border-[#EA580C] bg-[#EA580C] text-white shadow-md shadow-[#EA580C]/25"
      : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#EA580C] hover:text-[#9A3412]"
  }`;
}

// useSearchParams() needs a Suspense wrapper in Next.js
export default function ProviderBookingsPage() {
  return (
    <Suspense fallback={<StateMessage type="loading" title="Loading..." />}>
      <ProviderBookingsContent />
    </Suspense>
  );
}

function ProviderBookingsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Tab comes from the URL: ?tab=requests | accepted | history (default: requests)
  const tabParam = searchParams.get("tab");
  const tab = TABS.some((t) => t.key === tabParam) ? tabParam : "requests";
  const currentTab = TABS.find((t) => t.key === tab);

  // Filters: status chip, search text (typed vs applied) and page number
  const [status, setStatus] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // List data
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Numbers on the 3 tab cards: { requests: 2, accepted: 5, history: 9 } (null = not loaded)
  const [counts, setCounts] = useState(null);

  // Message after Accept / Reject, and which booking is being accepted
  const [notice, setNotice] = useState(null); // { type: "success" | "error", text }
  const [busyId, setBusyId] = useState("");

  // Reject popup
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [rejectError, setRejectError] = useState("");

  // Request counters: if a newer request starts, older responses are ignored
  const requestRef = useRef(0);
  const countsRef = useRef(0);

  // Load one page of bookings for the selected tab
  const loadBookings = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const res = await bookingService.getProviderBookings({
        tab,
        status: toApiStatus(status),
        search,
        page,
        limit: PAGE_SIZE,
      });
      if (requestId !== requestRef.current) return;
      setBookings(Array.isArray(res?.data) ? res.data : []);
      setPagination(res?.meta?.pagination || null);
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setBookings([]);
      setPagination(null);
      setError(getErrorMessage(err, "Could not load bookings."));
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [tab, status, search, page]);

  // Load the numbers for the 3 tab cards.
  // Each card asks for 1 booking only and reads pagination.total (read-only GET requests).
  // allSettled: if one card fails, the other cards still show their numbers.
  const loadCounts = useCallback(async () => {
    const requestId = ++countsRef.current;
    const results = await Promise.allSettled(
      TABS.map((t) => bookingService.getProviderBookings({ tab: t.key, page: 1, limit: 1 }))
    );
    if (requestId !== countsRef.current) return;
    const next = {};
    TABS.forEach((t, index) => {
      const result = results[index];
      const total = result.status === "fulfilled" ? result.value?.meta?.pagination?.total : undefined;
      next[t.key] = typeof total === "number" ? total : null;
    });
    setCounts(next);
  }, []);

  // Reload the list whenever tab / status / search / page changes
  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  // Load the card numbers once when the page opens
  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  // "Refresh": reload both the list and the card numbers
  function refreshAll() {
    loadBookings();
    loadCounts();
  }

  // Card click: open that tab (clears filters and updates the URL)
  function changeTab(key) {
    if (key === tab) return;
    setStatus("");
    setSearch("");
    setSearchInput("");
    setPage(1);
    setNotice(null);
    router.replace(`${pathname}?tab=${key}`, { scroll: false });
  }

  // Status chip click: filter right away ("" = All)
  function changeStatus(value) {
    setStatus(value);
    setPage(1);
  }

  // "Search" button / Enter key: apply the typed text
  function handleSearch(event) {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  // "Reset": clear search text and status chip
  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setStatus("");
    setPage(1);
  }

  // Mock mode only: put the sample bookings back to their starting state
  function resetMockData() {
    bookingService.resetMockBookings?.();
    setNotice(null);
    setPage(1);
    refreshAll();
  }

  // Accept a request, show a message, then reload the list and the card numbers
  async function acceptBooking(booking) {
    const id = getBookingId(booking);
    setBusyId(id);
    setNotice(null);
    try {
      await bookingService.acceptBooking(id);
      setNotice({
        type: "success",
        text: `${booking.booking_reference || "Booking"} accepted. You can find it in the Accepted tab.`,
      });
      await loadBookings();
      loadCounts();
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Could not accept this booking.") });
    } finally {
      setBusyId("");
    }
  }

  // Open the Reject popup for one booking
  function openReject(booking) {
    setRejectError("");
    setNotice(null);
    setRejectTarget(booking);
  }

  const closeReject = useCallback(() => setRejectTarget(null), []);

  // Reject with the reason typed in the popup
  async function confirmReject(reason) {
    const id = getBookingId(rejectTarget);
    setRejecting(true);
    setRejectError("");
    try {
      await bookingService.rejectBooking(id, reason);
      setNotice({ type: "success", text: `${rejectTarget.booking_reference || "Booking"} rejected.` });
      setRejectTarget(null);
      await loadBookings();
      loadCounts();
    } catch (err) {
      setRejectError(getErrorMessage(err, "Could not reject this booking."));
    } finally {
      setRejecting(false);
    }
  }

  // Values used by the chips, the "Showing" text and the pagination bar
  const hasFilters = Boolean(search || status);
  const showStatusFilter = currentTab.statuses.length > 1;
  const total = pagination?.total;
  const currentPage = pagination?.page || page;
  const totalPages = pagination?.total_pages || 1;
  const firstRow = (currentPage - 1) * PAGE_SIZE + 1;

  return (
    // pb-16 = space at the bottom so the fixed footer does not cover the content
    <div className="space-y-6 pb-16">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            My <span className="text-[#F97316]">Bookings</span>
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Respond to new requests and keep track of your accepted and past bookings.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshAll}
          disabled={loading}
          className={`${BUTTON} inline-flex items-center gap-2 text-[#0F172A]`}
        >
          <RefreshCw aria-hidden="true" className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </header>

      {/* Mock mode notice */}
      {isBookingMockMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-4 py-3 text-sm text-[#B45309]">
          <span>Mock data mode is on. These bookings are sample data, not from the server.</span>
          <button type="button" onClick={resetMockData} className="font-semibold underline hover:text-[#EA580C]">
            Reset mock data
          </button>
        </div>
      )}

      {/* Tab cards (same style as the Provider Dashboard KPI cards) */}
      <div role="tablist" aria-label="Booking tabs" className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {TABS.map((t) => {
          const selected = tab === t.key;
          const count = counts?.[t.key];
          const IconComp = t.Icon;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => changeTab(t.key)}
              className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-b-[3px] bg-gradient-to-b from-white via-white to-[#F8FAFC] p-5 text-left shadow-[0_8px_20px_-6px_rgba(15,23,42,0.12)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_16px_30px_-8px_rgba(15,23,42,0.16)] ${
                selected
                  ? "border-[#FED7AA] border-b-[#F97316] ring-2 ring-[#F97316]/20"
                  : "border-[#E2E8F0] border-b-[#CBD5E1]/90 hover:border-[#FED7AA]"
              }`}
            >
              {/* Coloured top bar */}
              <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${t.topBar}`} />

              <div className="flex items-start justify-between gap-3 pt-1">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">{t.label}</span>
                  <p className="mt-2 text-2xl font-extrabold leading-none tracking-tight tabular-nums text-[#0F172A] sm:text-[28px]">
                    {typeof count === "number" ? count : "—"}
                  </p>
                </div>
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-sm transition-transform duration-200 group-hover:scale-105 ${t.accent}`}
                >
                  <IconComp aria-hidden="true" className="h-5 w-5" />
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3 text-xs">
                <span className="truncate font-medium text-[#64748B]">{t.note}</span>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 font-semibold transition-colors ${
                    selected ? "text-[#F97316]" : "text-[#94A3B8] group-hover:text-[#F97316]"
                  }`}
                >
                  {selected ? "Viewing" : "View"}
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Search + filters card */}
      <section aria-label="Booking filters" className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <form onSubmit={handleSearch} className="flex flex-col gap-3 md:flex-row">
          <label className="relative flex-1" htmlFor="provider-booking-search">
            <span className="sr-only">Search bookings</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#64748B]"
            />
            <input
              id="provider-booking-search"
              type="search"
              maxLength={100}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by reference, service or city"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-3 pl-12 pr-4 text-sm text-[#0F172A] outline-none transition placeholder:text-[#64748B]/70 focus:border-[#EA580C] focus:bg-white focus:ring-4 focus:ring-[#F97316]/15"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-xl bg-[#F97316] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#EA580C]"
            >
              Search
            </button>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className={BUTTON}>
                Reset
              </button>
            )}
          </div>
        </form>

        {/* Status chips (only when the tab has more than one status) */}
        {showStatusFilter && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Filter by status">
            <button type="button" aria-pressed={status === ""} onClick={() => changeStatus("")} className={chipClass(status === "")}>
              All
            </button>
            {currentTab.statuses.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={status === s}
                onClick={() => changeStatus(s)}
                className={chipClass(status === s)}
              >
                {formatStatus(s)}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Message after Accept / Reject */}
      {notice && (
        <p
          role={notice.type === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.type === "error"
              ? "border-[#DC2626]/30 bg-red-50 text-[#DC2626]"
              : "border-[#15803D]/30 bg-green-50 text-[#15803D]"
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* Results */}
      <section aria-live="polite">
        {!loading && !error && typeof total === "number" && (
          <p className="mb-4 text-sm text-[#64748B]">
            {bookings.length ? (
              <>
                Showing{" "}
                <span className="font-bold text-[#0F172A]">
                  {firstRow}–{firstRow + bookings.length - 1}
                </span>{" "}
                of {total} {total === 1 ? "booking" : "bookings"}
              </>
            ) : (
              "0 bookings shown"
            )}
          </p>
        )}

        {loading ? (
          <StateMessage type="loading" title="Loading bookings..." />
        ) : error ? (
          <StateMessage type="error" message={error} onRetry={loadBookings} />
        ) : bookings.length === 0 ? (
          <StateMessage
            type="empty"
            title={hasFilters ? "No bookings match your search" : currentTab.emptyTitle}
            message={hasFilters ? "Try a different search or reset the filters." : currentTab.emptyHint}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {bookings.map((booking) => {
              const id = getBookingId(booking);
              // Buttons are shown only if the backend allows that action for this booking
              const actions = (booking.allowed_actions || []).map((a) => String(a).toUpperCase());
              const isBusy = busyId === id;
              return (
                <BookingCard key={id} booking={booking} show="customer" href={`/provider/bookings/${id}`}>
                  {actions.includes("REJECTED") && (
                    <button
                      type="button"
                      onClick={() => openReject(booking)}
                      disabled={Boolean(busyId)}
                      className="rounded-xl border border-[#DC2626]/40 px-4 py-2 text-sm font-semibold text-[#DC2626] transition hover:bg-red-50 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  )}
                  {actions.includes("ACCEPTED") && (
                    <button
                      type="button"
                      onClick={() => acceptBooking(booking)}
                      disabled={Boolean(busyId)}
                      className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#EA580C] disabled:opacity-60"
                    >
                      {isBusy ? "Accepting..." : "Accept"}
                    </button>
                  )}
                </BookingCard>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!error && totalPages > 1 && (
          <nav aria-label="Booking pages" className="mt-5 flex items-center justify-center gap-2 text-sm">
            <button
              type="button"
              className={BUTTON}
              disabled={loading || currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Previous
            </button>
            <span className="rounded-lg bg-[#FFF7ED] px-3 py-2 font-semibold text-[#9A3412]">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              className={BUTTON}
              disabled={loading || currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
            </button>
          </nav>
        )}
      </section>

      {/* Reject reason popup */}
      {rejectTarget && (
        <ReasonModal
          title={`Reject ${rejectTarget.booking_reference || "this booking"}?`}
          description="The customer will see your reason. This cannot be undone."
          label="Why are you rejecting this request?"
          placeholder="For example: I am not available on that day."
          confirmLabel="Reject request"
          loading={rejecting}
          error={rejectError}
          onConfirm={confirmReject}
          onClose={closeReject}
        />
      )}
    </div>
  );
}
