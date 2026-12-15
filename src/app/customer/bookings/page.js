"use client";

/*
 * Customer > My Bookings  (Dev7 - Booking Management)
 * ---------------------------------------------------
 * Shows the logged-in customer's own bookings.
 *
 * Page layout (top to bottom):
 *   1. Header (+ "Test booking" button in mock mode only)
 *   2. View switch: "All bookings" / "Service progress & completion"
 *      (the progress view is Dev12's CompletionConfirmations component)
 *   3. Search + filters card: Active/History tabs, search box, status chips
 *   4. Booking cards (2 per row on large screens) + Previous / Next
 *
 * Data: bookingService.getBookings({ scope, status, search, page, limit })
 * Style follows the Customer "Find Providers" page (search card, chips, cards).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { bookingService, isBookingMockMode } from "@/services/bookingService";
import CompletionConfirmations from "@/components/customer/CompletionConfirmations";
import BookingCard from "@/components/booking/BookingCard";
import StateMessage from "@/components/booking/StateMessage";
import { formatStatus, getBookingId, getErrorMessage } from "@/components/booking/bookingHelpers";

// Tabs: "scope" sent to the API + the statuses that belong to each tab (used for the chips)
const TABS = [
  { key: "active", label: "Active", statuses: ["REQUESTED", "ACCEPTED", "CONFIRMED", "IN_PROGRESS", "DISPUTED"] },
  { key: "history", label: "History", statuses: ["COMPLETED", "CANCELLED", "REJECTED"] },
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

// Mock IDs (only used for the test button in mock mode)
const MOCK_SERVICE_ID = "665f00000000000000000301";
const MOCK_PROVIDER_ID = "665f00000000000000000201";

// White outline button (Reset / Previous / Next)
const BUTTON =
  "rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#9A3412] transition hover:bg-[#FFF7ED] disabled:opacity-50";

// Segmented buttons (view switch + Active/History tabs): orange when selected
function segmentClass(active) {
  return `rounded-lg px-4 py-2 text-sm font-semibold transition ${
    active ? "bg-[#F97316] text-white shadow-sm" : "text-[#64748B] hover:text-[#0F172A]"
  }`;
}

// Status chips (same style as the category chips on Find Providers)
function chipClass(active) {
  return `shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
    active
      ? "border-[#EA580C] bg-[#EA580C] text-white shadow-md shadow-[#EA580C]/25"
      : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#EA580C] hover:text-[#9A3412]"
  }`;
}

export default function CustomerBookingsPage() {
  // "bookings" = booking list, "progress" = Dev12's service progress view
  const [view, setView] = useState("bookings");
  // Filters: tab, status chip, search text (typed vs applied) and page number
  const [tab, setTab] = useState("active");
  const [status, setStatus] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // List data
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Ignore old responses if the user changes tab/filter quickly
  const requestRef = useRef(0);

  // Load one page of the customer's bookings
  const loadBookings = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const res = await bookingService.getBookings({
        scope: tab,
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
      setError(getErrorMessage(err, "Could not load your bookings."));
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [tab, status, search, page]);

  // Reload whenever tab / status / search / page changes
  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  // Switch Active <-> History (clears the status chip because the chips are different)
  function changeTab(key) {
    if (key === tab) return;
    setTab(key);
    setStatus("");
    setPage(1);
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
    setPage(1);
    loadBookings();
  }

  // Values used by the chips, the "Showing" text and the pagination bar
  const currentTab = TABS.find((t) => t.key === tab);
  const hasFilters = Boolean(search || status);
  const total = pagination?.total;
  const currentPage = pagination?.page || page;
  const totalPages = pagination?.total_pages || 1;
  const firstRow = (currentPage - 1) * PAGE_SIZE + 1;

  return (
    // pb-16 = space at the bottom so the fixed footer does not cover the content
    <div className="space-y-5 pb-16">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">My Bookings</h1>
          <p className="mt-1 text-sm text-[#64748B]">Track your service requests and see your past bookings.</p>
        </div>
        {isBookingMockMode && view === "bookings" && (
          <Link
            href={`/customer/bookings/new?service_id=${MOCK_SERVICE_ID}&provider_id=${MOCK_PROVIDER_ID}`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#EA580C]"
          >
            <Plus aria-hidden="true" className="h-4 w-4" /> Test booking
          </Link>
        )}
      </header>

      {/* View switch (bookings / service progress) */}
      <nav aria-label="Booking views" className="inline-flex flex-wrap rounded-xl border border-[#E2E8F0] bg-white p-1 shadow-sm">
        <button
          type="button"
          aria-pressed={view === "bookings"}
          onClick={() => setView("bookings")}
          className={segmentClass(view === "bookings")}
        >
          All bookings
        </button>
        <button
          type="button"
          aria-pressed={view === "progress"}
          onClick={() => setView("progress")}
          className={segmentClass(view === "progress")}
        >
          Service progress &amp; completion
        </button>
      </nav>

      {view === "progress" ? (
        <CompletionConfirmations />
      ) : (
        <>
          {/* Mock mode notice */}
          {isBookingMockMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-4 py-3 text-sm text-[#B45309]">
              <span>Mock data mode is on. These bookings are sample data, not from the server.</span>
              <button type="button" onClick={resetMockData} className="font-semibold underline hover:text-[#EA580C]">
                Reset mock data
              </button>
            </div>
          )}

          {/* Search + filters card */}
          <section aria-label="Booking filters" className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
            <div role="tablist" aria-label="Booking tabs" className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.key}
                  onClick={() => changeTab(t.key)}
                  className={segmentClass(tab === t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSearch} className="mt-3 flex flex-col gap-3 md:flex-row">
              <label className="relative flex-1" htmlFor="booking-search">
                <span className="sr-only">Search bookings</span>
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#64748B]"
                />
                <input
                  id="booking-search"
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

            {/* Status chips */}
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
          </section>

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
              <StateMessage type="loading" title="Loading your bookings..." />
            ) : error ? (
              <StateMessage type="error" message={error} onRetry={loadBookings} />
            ) : bookings.length === 0 ? (
              <StateMessage
                type="empty"
                title={hasFilters ? "No bookings match your search" : tab === "active" ? "No active bookings" : "No past bookings yet"}
                message={hasFilters ? "Try a different search or reset the filters." : "Your bookings will appear here."}
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {bookings.map((booking) => (
                  <BookingCard
                    key={getBookingId(booking)}
                    booking={booking}
                    show="provider"
                    href={`/customer/bookings/${getBookingId(booking)}`}
                  />
                ))}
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
        </>
      )}
    </div>
  );
}
