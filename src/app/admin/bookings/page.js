"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { bookingService, isBookingMockMode } from "@/services/bookingService";
import BookingStatusBadge from "@/components/booking/BookingStatusBadge";
import Pagination from "@/components/booking/Pagination";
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
const PAGE_SIZE = 10;

const inputClass =
  "rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20";

export default function AdminBookingsPage() {
  const [status, setStatus] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const requestRef = useRef(0);

  const loadBookings = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const res = await bookingService.getAdminBookings({ status, search, page, limit: PAGE_SIZE });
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
  }, [status, search, page]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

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

  const hasFilters = Boolean(search || status);
  const total = pagination?.total;

  return (
    <div className="mx-auto max-w-6xl">
      {/* Header */}
      <header>
        <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">Booking Monitoring</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          View all bookings on the platform. This page is read-only.
        </p>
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

      {/* Filters */}
      <form onSubmit={handleSearch} className="mt-6 flex flex-wrap gap-3">
        <label className="sr-only" htmlFor="admin-booking-search">Search bookings</label>
        <input
          id="admin-booking-search"
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by reference, service or city"
          className={`${inputClass} min-w-0 flex-1 sm:min-w-[260px]`}
        />
        <label className="sr-only" htmlFor="admin-booking-status">Filter by status</label>
        <select
          id="admin-booking-status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className={inputClass}
        >
          <option value="">All statuses</option>
          {ALL_STATUSES.map((s) => (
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
        {!loading && !error && typeof total === "number" && (
          <p className="mb-3 text-sm text-[#64748B]">
            {total} {total === 1 ? "booking" : "bookings"} found
          </p>
        )}

        {loading ? (
          <StateMessage type="loading" title="Loading bookings..." />
        ) : error ? (
          <StateMessage type="error" message={error} onRetry={loadBookings} />
        ) : bookings.length === 0 ? (
          <StateMessage
            type="empty"
            title={hasFilters ? "No bookings match your search" : "No bookings yet"}
            message={hasFilters ? "Try a different search or clear the filters." : "Bookings will appear here when customers make requests."}
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-[#FFF7ED] text-xs uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Reference</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Service</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Customer</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Provider</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Schedule</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Amount</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[#0F172A]">
                {bookings.map((booking) => {
                  const id = getBookingId(booking);
                  return (
                    <tr key={id} className="hover:bg-[#FFF7ED]/60">
                      <td className="whitespace-nowrap px-4 py-3 font-semibold">{booking.booking_reference || "-"}</td>
                      <td className="px-4 py-3">{getServiceLabel(booking)}</td>
                      <td className="px-4 py-3">{getCustomerLabel(booking)}</td>
                      <td className="px-4 py-3">{getProviderLabel(booking)}</td>
                      <td className="px-4 py-3 text-[#64748B]">{formatSchedule(booking.schedule)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">{formatMoney(booking.total_amount, booking.currency)}</td>
                      <td className="px-4 py-3"><BookingStatusBadge status={booking.booking_status} /></td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/admin/bookings/${id}`} className="font-semibold text-[#EA580C] hover:underline">
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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
  );
}