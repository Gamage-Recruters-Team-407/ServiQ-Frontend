"use client";

/*
 * Admin > Booking Monitoring  (Dev7 - Booking Management)
 * --------------------------------------------------------
 * Read-only list of every booking on the platform.
 *
 * Page layout (top to bottom):
 *   1. Header + Refresh button
 *   2. Mock mode notice (only when NEXT_PUBLIC_USE_MOCK_BOOKINGS=true)
 *   3. 4 summary cards (Total / Awaiting response / Completed / Cancelled)
 *   4. Filters card (Search + Status + Created from/to -> "Apply filters" / "Reset")
 *   5. Bookings table card + pagination ("Showing x–y of N")
 *
 * Data: bookingService.getAdminBookings({ status, search, from, to, page, limit })
 * Date filter: the backend filters on requested_at (= created time).
 * Style follows the Admin "Payment Monitoring" page so the admin area looks the same.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarCheck, CheckCircle2, Clock, Eye, RefreshCw, Search, XCircle } from "lucide-react";
import StatCard from "@/components/admin/StatCard";
import { bookingService, isBookingMockMode } from "@/services/bookingService";
import BookingStatusBadge from "@/components/booking/BookingStatusBadge";
import StateMessage from "@/components/booking/StateMessage";
import {
  formatMoney,
  formatSchedule,
  formatStatus,
  getBookingId,
  getCustomerLabel,
  getErrorMessage,
  getProviderLabel,
  getServiceLabel,
} from "@/components/booking/bookingHelpers";

// All booking statuses shown in the Status dropdown (uppercase = internal key)
const ALL_STATUSES = [
  "REQUESTED",
  "ACCEPTED",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "DISPUTED",
];
// How many bookings are shown per page
const PAGE_SIZE = 10;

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

// Shared Tailwind class strings (same look as the Payment Monitoring page)
const INPUT =
  "rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20";
const BUTTON =
  "rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#9A3412] hover:bg-[#FFF7ED] disabled:opacity-50";
const PRIMARY_BUTTON =
  "rounded-xl bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#EA580C] disabled:opacity-50";

// Summary cards: each count comes from one small request (limit 1) using pagination.total
const STAT_CARDS = [
  { key: "all", title: "Total bookings", status: "", icon: CalendarCheck, tone: "neutral", note: "All bookings on the platform" },
  { key: "requested", title: "Awaiting response", status: "REQUESTED", icon: Clock, tone: "warning", note: "Waiting for the provider" },
  { key: "completed", title: "Completed", status: "COMPLETED", icon: CheckCircle2, tone: "positive", note: "Services finished" },
  { key: "cancelled", title: "Cancelled", status: "CANCELLED", icon: XCircle, tone: "danger", note: "Cancelled bookings" },
];

// Date format for the small "created on" text under each reference (Sri Lanka time)
const CREATED_DATE = new Intl.DateTimeFormat("en-LK", {
  timeZone: "Asia/Colombo",
  dateStyle: "medium",
});

// Returns "" when the date is missing or invalid, so nothing is shown
// Turn the date picker value ("2026-12-14") into a full time for the API.
// Uses the user's local day (Sri Lanka), so "to" includes the whole last day:
//   from -> 2026-12-14 00:00:00.000 local,  to -> 2026-12-14 23:59:59.999 local
// Returns "" when no date is chosen.
function toApiDate(value, endOfDay = false) {
  if (!value) return "";
  const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00"}`);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function formatCreated(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? CREATED_DATE.format(date) : "";
}

export default function AdminBookingsPage() {
  // Draft values (what the admin is typing/selecting)
  const [searchInput, setSearchInput] = useState("");
  const [statusInput, setStatusInput] = useState("");
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [filterError, setFilterError] = useState("");
  // Applied values (what is sent to the API)
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  // Table data
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Summary card numbers: { all: 162, requested: 1, ... } (null = not loaded / failed)
  const [stats, setStats] = useState(null);

  // Request counters: if a newer request starts, older responses are ignored
  const requestRef = useRef(0);
  const statsRef = useRef(0);

  // Load one page of bookings for the table
  const loadBookings = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const res = await bookingService.getAdminBookings({
        status: toApiStatus(status),
        search,
        from: toApiDate(from),
        to: toApiDate(to, true),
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
  }, [status, search, from, to, page]);

  // Load the 4 summary card numbers.
  // Each card asks for 1 booking only and reads pagination.total (read-only GET requests).
  // allSettled: if one card fails, the other cards still show their numbers.
  const loadStats = useCallback(async () => {
    const requestId = ++statsRef.current;
    setStats(null);
    const results = await Promise.allSettled(
      STAT_CARDS.map((card) => bookingService.getAdminBookings({ status: toApiStatus(card.status), page: 1, limit: 1 }))
    );
    if (requestId !== statsRef.current) return;
    const next = {};
    STAT_CARDS.forEach((card, index) => {
      const result = results[index];
      const total = result.status === "fulfilled" ? result.value?.meta?.pagination?.total : undefined;
      next[card.key] = typeof total === "number" ? total : null;
    });
    setStats(next);
  }, []);

  // Reload the table whenever status / search / page changes
  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  // Load the summary cards once when the page opens
  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // "Apply filters": copy the typed values into the applied values and go to page 1
  function applyFilters(event) {
    event.preventDefault();
    // Same check as the Payment Monitoring page
    if (fromInput && toInput && fromInput > toInput) {
      setFilterError("End date must be on or after the start date.");
      return;
    }
    setFilterError("");
    setSearch(searchInput.trim());
    setStatus(statusInput);
    setFrom(fromInput);
    setTo(toInput);
    setPage(1);
  }

  // "Reset": clear everything and show all bookings again
  function resetFilters() {
    setSearchInput("");
    setStatusInput("");
    setFromInput("");
    setToInput("");
    setFilterError("");
    setSearch("");
    setStatus("");
    setFrom("");
    setTo("");
    setPage(1);
  }

  // "Refresh": reload both the table and the summary cards
  function refreshAll() {
    loadBookings();
    loadStats();
  }

  // Mock mode only: put the sample bookings back to their starting state
  function resetMockData() {
    bookingService.resetMockBookings?.();
    setPage(1);
    refreshAll();
  }

  // Values used by the empty message and the pagination bar
  const hasFilters = Boolean(search || status || from || to);
  const total = pagination?.total;
  const currentPage = pagination?.page || page;
  const totalPages = pagination?.total_pages || 1;
  const firstRow = (currentPage - 1) * PAGE_SIZE + 1; // e.g. page 2 -> starts at row 11

  return (
    // pb-16 = space at the bottom so the fixed footer does not cover the content
    <div className="space-y-5 pb-16">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">Booking Monitoring</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            View all bookings on the platform. This page is read-only.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshAll}
          disabled={loading}
          className={`${BUTTON} inline-flex items-center gap-2`}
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

      {/* Summary cards */}
      <section aria-label="Booking summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {STAT_CARDS.map((card) => {
          const value = stats?.[card.key];
          return (
            <StatCard
              key={card.key}
              title={card.title}
              icon={card.icon}
              changeTone={card.tone}
              value={typeof value === "number" ? value.toLocaleString() : "—"}
              change={stats ? card.note : undefined}
            />
          );
        })}
      </section>

      {/* Filters */}
      <section aria-label="Booking filters" className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3 text-[#475569]">
          <label className="grid min-w-52 flex-1 gap-1 text-sm" htmlFor="admin-booking-search">
            Search
            <span className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                id="admin-booking-search"
                type="search"
                maxLength={100}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Reference, service or city"
                className={`${INPUT} w-full pl-9`}
              />
            </span>
          </label>
          <label className="grid gap-1 text-sm" htmlFor="admin-booking-status">
            Status
            <select
              id="admin-booking-status"
              value={statusInput}
              onChange={(e) => setStatusInput(e.target.value)}
              className={INPUT}
            >
              <option value="">All statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{formatStatus(s)}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm" htmlFor="admin-booking-from">
            Created from
            <input
              id="admin-booking-from"
              type="date"
              value={fromInput}
              onChange={(e) => setFromInput(e.target.value)}
              className={INPUT}
            />
          </label>
          <label className="grid gap-1 text-sm" htmlFor="admin-booking-to">
            Created to
            <input
              id="admin-booking-to"
              type="date"
              value={toInput}
              onChange={(e) => setToInput(e.target.value)}
              className={INPUT}
            />
          </label>
          <button type="submit" className={PRIMARY_BUTTON}>Apply filters</button>
          <button type="button" onClick={resetFilters} className={BUTTON}>Reset</button>
        </form>
        {filterError && <p role="alert" className="mt-2 text-sm text-[#DC2626]">{filterError}</p>}
      </section>

      {/* Table card */}
      <section
        aria-labelledby="admin-bookings-title"
        aria-live="polite"
        className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-5"
      >
        <h2 id="admin-bookings-title" className="border-l-2 border-[#F97316] pl-2 text-base font-semibold text-[#0F172A]">
          All bookings
        </h2>

        {loading ? (
          <StateMessage type="loading" title="Loading bookings..." />
        ) : error ? (
          <StateMessage type="error" message={error} onRetry={loadBookings} />
        ) : bookings.length === 0 ? (
          <StateMessage
            type="empty"
            title={hasFilters ? "No bookings match your filters" : "No bookings yet"}
            message={hasFilters ? "Try a different search or reset the filters." : "Bookings will appear here when customers make requests."}
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="min-w-[900px] w-full text-left text-sm">
              <thead className="whitespace-nowrap bg-[#FFF7ED] text-xs text-[#475569]">
                <tr>
                  {["Reference", "Service", "Customer", "Provider", "Schedule", "Amount", "Status", "Action"].map((label) => (
                    <th key={label} scope="col" className="px-3 py-2 font-semibold">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[#0F172A]">
                {bookings.map((booking) => {
                  const id = getBookingId(booking);
                  const created = formatCreated(booking.created_at);
                  return (
                    <tr key={id} className="hover:bg-[#F8FAFC]">
                      <td className="whitespace-nowrap px-3 py-3 font-semibold">
                        <span className="block">{booking.booking_reference || "-"}</span>
                        {created && <span className="text-xs font-normal text-[#64748B]">{created}</span>}
                      </td>
                      <td className="min-w-32 px-3 py-3 font-medium">{getServiceLabel(booking)}</td>
                      <td className="min-w-28 px-3 py-3">{getCustomerLabel(booking)}</td>
                      <td className="min-w-28 px-3 py-3">{getProviderLabel(booking)}</td>
                      <td className="px-3 py-3 text-[#64748B]">{formatSchedule(booking.schedule)}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums">
                        {formatMoney(booking.total_amount, booking.currency)}
                      </td>
                      <td className="px-3 py-3"><BookingStatusBadge status={booking.booking_status} /></td>
                      <td className="px-3 py-3">
                        <Link
                          href={`/admin/bookings/${id}`}
                          aria-label={`View ${booking.booking_reference || "booking"}`}
                          className={`${BUTTON} inline-flex items-center gap-1.5 whitespace-nowrap`}
                        >
                          <Eye aria-hidden="true" className="h-3.5 w-3.5" /> View details
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!error && typeof total === "number" && (
          <nav aria-label="Booking pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-[#64748B]">
              {bookings.length
                ? `Showing ${firstRow}–${firstRow + bookings.length - 1} of ${total} bookings`
                : "0 bookings shown"}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                className={BUTTON}
                disabled={loading || currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
              >
                Previous
              </button>
              <span className="self-center rounded-lg bg-[#FFF7ED] px-3 py-2 font-semibold text-[#9A3412]">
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
            </div>
          </nav>
        )}
      </section>
    </div>
  );
}
