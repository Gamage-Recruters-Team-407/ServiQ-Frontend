"use client";

import { useEffect, useState } from "react";
import BookingStatusBadge from "@/components/booking/BookingStatusBadge";
import BookingStatusTimeline from "@/components/booking/BookingStatusTimeline";
import Pagination from "@/components/booking/Pagination";
import {
  formatDateTime,
  formatLocation,
  formatMoney,
  formatSchedule,
  getBookingId,
  getCustomerLabel,
  getProviderLabel,
  getServiceLabel
} from "@/components/booking/bookingHelpers";
import { apiClient } from "@/services/api";
import { BOOKING_STATUSES } from "@/utils/constants";

const EMPTY_FILTERS = { search: "", status: "", from: "", to: "" };
const FIELD_STYLE = "rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]";
const BUTTON_STYLE = "rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm font-semibold text-[#9A3412] hover:bg-[#FFF7ED]";

function BookingDetails({ id, onClose }) {
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiClient(`/admin/bookings/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setBooking(data); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [id]);

  const fields = booking && [
    ["Customer", booking.customer_name || booking.customer_id],
    ["Provider", booking.provider_name || booking.provider_id],
    ["Service", booking.service_name || booking.service_id],
    ["Requested", formatDateTime(booking.requested_at)],
    ["Schedule", formatSchedule(booking.schedule)],
    ["Amount", formatMoney(booking.total_amount, booking.currency)],
    ["Location", formatLocation(booking.service_location)],
    ["Requirements", booking.service_requirements]
  ];

  return (
    <section aria-label="Booking details" className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-[#0F172A]">{booking?.booking_reference || "Booking details"}</h2>
        <button type="button" onClick={onClose} className={BUTTON_STYLE}>Close details</button>
      </div>
      {error && <p role="alert" className="text-sm text-[#DC2626]">{error}</p>}
      {!booking && !error && <p role="status" className="text-sm text-[#64748B]">Loading booking details...</p>}
      {booking && (
        <>
          <BookingStatusBadge status={booking.booking_status} />
          <dl className="grid gap-3 break-words text-sm sm:grid-cols-2">
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt className="font-semibold text-[#0F172A]">{label}</dt>
                <dd className="text-[#64748B]">{value || "-"}</dd>
              </div>
            ))}
          </dl>
          <h3 className="font-semibold text-[#0F172A]">Status history</h3>
          <BookingStatusTimeline history={booking.status_history || []} />
        </>
      )}
    </section>
  );
}

export default function AdminBookingsPage() {
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [request, setRequest] = useState({ filters: EMPTY_FILTERS, page: 1 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const { filters, page } = request;
    const query = new URLSearchParams({ page, limit: 15 });
    if (filters.search) query.set("search", filters.search);
    if (filters.status) query.set("status", filters.status);
    if (filters.from) query.set("from", new Date(`${filters.from}T00:00:00`).toISOString());
    if (filters.to) query.set("to", new Date(`${filters.to}T23:59:59.999`).toISOString());

    apiClient(`/admin/bookings?${query}`, { signal: controller.signal })
      .then((response) => { if (!controller.signal.aborted) setResult(response); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [request]);

  function load(filters, page = 1) {
    setError("");
    setResult(null);
    setSelectedId(null);
    setRequest({ filters, page });
  }

  function applyFilters(e) {
    e.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) {
      setFilterError("End date must be on or after the start date.");
      return;
    }
    setFilterError("");
    load({ ...draft, search: draft.search.trim() });
  }

  const bookings = result?.data ?? [];
  const pagination = result?.meta?.pagination;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-[#0F172A]">Booking Monitoring</h1>
      <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm">
            Search bookings
            <input type="search" maxLength={100} value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} placeholder="Reference or location" className={FIELD_STYLE} />
          </label>
          <label className="grid gap-1 text-sm">
            Status
            <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })} className={FIELD_STYLE}>
              <option value="">All statuses</option>
              {Object.values(BOOKING_STATUSES).map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Requested from
            <input type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} className={FIELD_STYLE} />
          </label>
          <label className="grid gap-1 text-sm">
            Requested to
            <input type="date" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} className={FIELD_STYLE} />
          </label>
          <button type="submit" className="rounded-lg bg-[#F97316] px-3 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#FB923C]">Apply filters</button>
          <button type="button" className={BUTTON_STYLE} onClick={() => { setDraft(EMPTY_FILTERS); setFilterError(""); load(EMPTY_FILTERS); }}>Reset</button>
        </form>
        {filterError && <p role="alert" className="text-sm text-[#DC2626]">{filterError}</p>}
        {error && (
          <div className="flex items-center gap-3">
            <p role="alert" className="text-sm text-[#DC2626]">{error}</p>
            <button type="button" className={BUTTON_STYLE} onClick={() => load(request.filters, request.page)}>Retry</button>
          </div>
        )}
        {!result && !error && <p role="status" className="text-sm text-[#64748B]">Loading bookings...</p>}
        {result && bookings.length === 0 && <p className="text-sm text-[#64748B]">No bookings match these filters.</p>}
        {bookings.length > 0 && (
          <div className="overflow-x-auto">
            <table className="min-w-full whitespace-nowrap text-left text-sm">
              <thead className="bg-[#FFF7ED] text-[#0F172A]">
                <tr>
                  {["Reference", "Customer", "Provider", "Service", "Schedule", "Status", "Details"].map((label) => (
                    <th key={label} scope="col" className="px-3 py-2">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {bookings.map((booking) => {
                  const id = getBookingId(booking);
                  return (
                    <tr key={id}>
                      <td className="px-3 py-3 font-medium">{booking.booking_reference || id}</td>
                      <td className="px-3 py-3">{getCustomerLabel(booking)}</td>
                      <td className="px-3 py-3">{getProviderLabel(booking)}</td>
                      <td className="px-3 py-3">{getServiceLabel(booking)}</td>
                      <td className="px-3 py-3">{formatSchedule(booking.schedule)}</td>
                      <td className="px-3 py-3"><BookingStatusBadge status={booking.booking_status} /></td>
                      <td className="px-3 py-3"><button type="button" className={BUTTON_STYLE} aria-expanded={id === selectedId} onClick={() => setSelectedId(id)}>View</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {pagination && <Pagination page={pagination.page} totalPages={pagination.total_pages} total={pagination.total} onChange={(page) => load(request.filters, page)} />}
      </div>
      {selectedId && <BookingDetails key={selectedId} id={selectedId} onClose={() => setSelectedId(null)} />}
    </div>
  );
}
