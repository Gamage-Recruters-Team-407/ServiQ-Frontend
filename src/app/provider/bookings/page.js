"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { bookingService, isBookingMockMode } from "@/services/bookingService";
import BookingCard from "@/components/booking/BookingCard";
import Pagination from "@/components/booking/Pagination";
import ReasonModal from "@/components/booking/ReasonModal";
import StateMessage from "@/components/booking/StateMessage";
import { formatStatus, getBookingId, getErrorMessage } from "@/components/booking/bookingHelpers";

const TABS = [
  {
    key: "requests",
    label: "Requests",
    statuses: ["REQUESTED"],
    emptyTitle: "No new booking requests",
    emptyHint: "New requests from customers will appear here.",
  },
  {
    key: "accepted",
    label: "Accepted",
    statuses: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS", "DISPUTED"],
    emptyTitle: "No accepted bookings",
    emptyHint: "Bookings you accept will appear here.",
  },
  {
    key: "history",
    label: "History",
    statuses: ["COMPLETED", "CANCELLED", "REJECTED"],
    emptyTitle: "No past bookings yet",
    emptyHint: "Completed, cancelled and rejected bookings will appear here.",
  },
];
const PAGE_SIZE = 5;

const inputClass =
  "rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20";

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

  // Tab comes from the URL: ?tab=requests | accepted | history
  const tabParam = searchParams.get("tab");
  const tab = TABS.some((t) => t.key === tabParam) ? tabParam : "requests";
  const currentTab = TABS.find((t) => t.key === tab);

  const [status, setStatus] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [notice, setNotice] = useState(null); // { type: "success" | "error", text }
  const [busyId, setBusyId] = useState("");

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [rejectError, setRejectError] = useState("");

  const requestRef = useRef(0);

  const loadBookings = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const res = await bookingService.getProviderBookings({ tab, status, search, page, limit: PAGE_SIZE });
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

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  function changeTab(key) {
    if (key === tab) return;
    setStatus("");
    setSearch("");
    setSearchInput("");
    setPage(1);
    setNotice(null);
    router.replace(`${pathname}?tab=${key}`, { scroll: false });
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
    setNotice(null);
    setPage(1);
    loadBookings();
  }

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
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Could not accept this booking.") });
    } finally {
      setBusyId("");
    }
  }

  function openReject(booking) {
    setRejectError("");
    setNotice(null);
    setRejectTarget(booking);
  }

  const closeReject = useCallback(() => setRejectTarget(null), []);

  async function confirmReject(reason) {
    const id = getBookingId(rejectTarget);
    setRejecting(true);
    setRejectError("");
    try {
      await bookingService.rejectBooking(id, reason);
      setNotice({ type: "success", text: `${rejectTarget.booking_reference || "Booking"} rejected.` });
      setRejectTarget(null);
      await loadBookings();
    } catch (err) {
      setRejectError(getErrorMessage(err, "Could not reject this booking."));
    } finally {
      setRejecting(false);
    }
  }

  const hasFilters = Boolean(search || status);
  const showStatusFilter = currentTab.statuses.length > 1;

  return (
    <div className="mx-auto max-w-5xl">
      {/* Header */}
      <header>
        <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">Bookings</h1>
        <p className="mt-1 text-sm text-[#64748B]">Respond to new requests and keep track of your accepted and past bookings.</p>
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
        <label className="sr-only" htmlFor="provider-booking-search">Search bookings</label>
        <input
          id="provider-booking-search"
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by reference, service or city"
          className={`${inputClass} min-w-0 flex-1 sm:min-w-[260px]`}
        />
        {showStatusFilter && (
          <>
            <label className="sr-only" htmlFor="provider-booking-status">Filter by status</label>
            <select
              id="provider-booking-status"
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
          </>
        )}
        <button type="submit" className="rounded-lg bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E293B]">
          Search
        </button>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="px-2 text-sm font-semibold text-[#64748B] hover:text-[#EA580C]">
            Clear
          </button>
        )}
      </form>

      {/* Action result */}
      {notice && (
        <p
          role={notice.type === "error" ? "alert" : "status"}
          className={`mt-4 rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.type === "error"
              ? "border-[#DC2626]/30 bg-red-50 text-[#DC2626]"
              : "border-[#15803D]/30 bg-green-50 text-[#15803D]"
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* Content */}
      <section className="mt-6" aria-live="polite">
        {loading ? (
          <StateMessage type="loading" title="Loading bookings..." />
        ) : error ? (
          <StateMessage type="error" message={error} onRetry={loadBookings} />
        ) : bookings.length === 0 ? (
          <StateMessage
            type="empty"
            title={hasFilters ? "No bookings match your search" : currentTab.emptyTitle}
            message={hasFilters ? "Try a different search or clear the filters." : currentTab.emptyHint}
          />
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const id = getBookingId(booking);
              const actions = (booking.allowed_actions || []).map((a) => String(a).toUpperCase());
              const isBusy = busyId === id;
              return (
                <BookingCard key={id} booking={booking} show="customer" href={`/provider/bookings/${id}`}>
                  {actions.includes("REJECTED") && (
                    <button
                      type="button"
                      onClick={() => openReject(booking)}
                      disabled={Boolean(busyId)}
                      className="rounded-lg border border-[#DC2626]/40 px-4 py-2 text-sm font-semibold text-[#DC2626] hover:bg-red-50 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  )}
                  {actions.includes("ACCEPTED") && (
                    <button
                      type="button"
                      onClick={() => acceptBooking(booking)}
                      disabled={Boolean(busyId)}
                      className="rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-[#EA580C] disabled:opacity-60"
                    >
                      {isBusy ? "Accepting..." : "Accept"}
                    </button>
                  )}
                </BookingCard>
              );
            })}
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