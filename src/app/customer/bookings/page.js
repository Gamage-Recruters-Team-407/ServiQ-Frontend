"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { bookingService, isBookingMockMode } from "@/services/bookingService";
import CompletionConfirmations from "@/components/customer/CompletionConfirmations";
import BookingCard from "@/components/booking/BookingCard";
import Pagination from "@/components/booking/Pagination";
import StateMessage from "@/components/booking/StateMessage";
import { formatStatus, getBookingId, getErrorMessage } from "@/components/booking/bookingHelpers";

const TABS = [
  { key: "active", label: "Active", statuses: ["REQUESTED", "ACCEPTED", "CONFIRMED", "IN_PROGRESS", "DISPUTED"] },
  { key: "history", label: "History", statuses: ["COMPLETED", "CANCELLED", "REJECTED"] },
];
const PAGE_SIZE = 5;

// Mock IDs (only used for the test button in mock mode)
const MOCK_SERVICE_ID = "665f00000000000000000301";
const MOCK_PROVIDER_ID = "665f00000000000000000201";

const inputClass =
  "rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20";

export default function CustomerBookingsPage() {
  const [view, setView] = useState("bookings");
  const [tab, setTab] = useState("active");
  const [status, setStatus] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Ignore old responses if the user changes tab/filter quickly
  const requestRef = useRef(0);

  const loadBookings = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const res = await bookingService.getBookings({ scope: tab, status, search, page, limit: PAGE_SIZE });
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

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  function changeTab(key) {
    if (key === tab) return;
    setTab(key);
    setStatus("");
    setPage(1);
  }

  function handleSearch(event) {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setStatus("");
    setPage(1);
  }

  function resetMockData() {
    bookingService.resetMockBookings?.();
    setPage(1);
    loadBookings();
  }

  const currentTab = TABS.find((t) => t.key === tab);
  const hasFilters = Boolean(search || status);

  return (
    <>
      <nav className="mx-auto mb-4 flex max-w-5xl gap-2" aria-label="Booking views">
        <button type="button" onClick={() => setView("bookings")} className="rounded-lg border px-3 py-2 text-sm font-semibold">
          All bookings
        </button>
        <button type="button" onClick={() => setView("progress")} className="rounded-lg border px-3 py-2 text-sm font-semibold">
          Service progress &amp; completion
        </button>
      </nav>
      {view === "progress" ? <CompletionConfirmations /> : (
    <div className="mx-auto max-w-5xl">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">My Bookings</h1>
          <p className="mt-1 text-sm text-[#64748B]">Track your service requests and see your past bookings.</p>
        </div>
        {isBookingMockMode && (
          <Link
            href={`/customer/bookings/new?service_id=${MOCK_SERVICE_ID}&provider_id=${MOCK_PROVIDER_ID}`}
            className="rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-[#EA580C]"
          >
            + Test booking
          </Link>
        )}
      </header>

      {/* Mock mode notice */}
      {isBookingMockMode && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-4 py-3 text-sm text-[#B45309]">
          <span>Mock data mode is on. These bookings are sample data, not from the server.</span>
          <button type="button" onClick={resetMockData} className="font-semibold underline hover:text-[#EA580C]">
            Reset mock data
          </button>
        </div>
      )}

      {/* Tabs */}
      <div role="tablist" aria-label="Booking tabs" className="mt-6 inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => changeTab(t.key)}
            className={`rounded-lg px-5 py-2 text-sm font-semibold transition ${
              tab === t.key ? "bg-[#F97316] text-white" : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <form onSubmit={handleSearch} className="mt-4 flex flex-wrap gap-3">
        <label className="sr-only" htmlFor="booking-search">Search bookings</label>
        <input
          id="booking-search"
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by reference, service or city"
          className={`${inputClass} min-w-0 flex-1 sm:min-w-[260px]`}
        />
        <label className="sr-only" htmlFor="booking-status">Filter by status</label>
        <select
          id="booking-status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className={inputClass}
        >
          <option value="">All statuses</option>
          {currentTab.statuses.map((s) => (
            <option key={s} value={s}>{formatStatus(s)}</option>
          ))}
        </select>
        <button type="submit" className="rounded-lg bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B]">
          Search
        </button>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="px-2 text-sm font-semibold text-[#64748B] hover:text-[#EA580C]">
            Clear
          </button>
        )}
      </form>

      {/* Content */}
      <section className="mt-6" aria-live="polite">
        {loading ? (
          <StateMessage type="loading" title="Loading your bookings..." />
        ) : error ? (
          <StateMessage type="error" message={error} onRetry={loadBookings} />
        ) : bookings.length === 0 ? (
          <StateMessage
            type="empty"
            title={hasFilters ? "No bookings match your search" : tab === "active" ? "No active bookings" : "No past bookings yet"}
            message={hasFilters ? "Try a different search or clear the filters." : "Your bookings will appear here."}
          />
        ) : (
          <div className="space-y-4">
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

        <Pagination
          page={pagination?.page || page}
          totalPages={pagination?.total_pages}
          total={pagination?.total}
          onChange={setPage}
          disabled={loading}
        />
      </section>
    </div>
      )}
    </>
  );
}
