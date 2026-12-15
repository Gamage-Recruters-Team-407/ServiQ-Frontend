"use client";

/*
 * Admin > Booking Details  (Dev7 - Booking Management)
 * ----------------------------------------------------
 * Read-only view of one booking for the admin.
 * Left: reason box (if cancelled/rejected), summary, location, status history.
 * Right: record IDs + "Read-only" note.
 * Data: bookingService.getAdminBookingById(id)
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Briefcase, CalendarDays, ClipboardList, Clock, MapPin, StickyNote, UserRound, Wallet } from "lucide-react";
import { useParams } from "next/navigation";
import { bookingService } from "@/services/bookingService";
import BookingStatusBadge from "@/components/booking/BookingStatusBadge";
import BookingStatusTimeline from "@/components/booking/BookingStatusTimeline";
import StateMessage from "@/components/booking/StateMessage";
import BookingProgress from "@/components/booking/BookingProgress";
import {
  formatDateTime,
  formatLocation,
  formatMoney,
  formatSchedule,
  formatStatus,
  getCustomerLabel,
  getErrorMessage,
  getProviderLabel,
  getServiceLabel,
  isNotFoundError,
} from "@/components/booking/bookingHelpers";

// White card with an orange bar before the title (same style as the list pages)
function Card({ title, children }) {
  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
      <h2 className="border-l-2 border-[#F97316] pl-2 text-base font-semibold text-[#0F172A]">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

// One label + value. "icon" is optional (a lucide-react icon shown in a small orange box)
function Detail({ label, icon: Icon, children }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-[#FED7AA]/70 bg-[#FFF7ED]/50 p-3">
      {Icon && (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#EA580C] shadow-sm">
          <Icon aria-hidden="true" className="h-4 w-4" />
        </span>
      )}
      <div className="min-w-0">
        <dt className="text-sm text-[#64748B]">{label}</dt>
        <dd className="mt-0.5 break-words font-medium text-[#0F172A]">{children}</dd>
      </div>
    </div>
  );
}

export default function AdminBookingDetailsPage() {
  const params = useParams();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);

  const requestRef = useRef(0);

  const loadBooking = useCallback(async () => {
    if (!id) return;
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    setNotFound(false);
    try {
      const res = await bookingService.getAdminBookingById(id);
      if (requestId !== requestRef.current) return;
      setBooking(res?.data || null);
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setBooking(null);
      setNotFound(isNotFoundError(err));
      setError(getErrorMessage(err, "Could not load this booking."));
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  const backLink = (
    <Link href="/admin/bookings" className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-semibold text-[#475569] shadow-sm hover:border-[#F97316] hover:text-[#EA580C]">
      ← Back to Booking Monitoring
    </Link>
  );

  if (loading) {
    return (
      <div className="space-y-4 pb-16">
        {backLink}
        <StateMessage type="loading" title="Loading booking..." />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="space-y-4 pb-16">
        {backLink}
        <StateMessage type="empty" title="Booking not found" message="This booking does not exist." />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="space-y-4 pb-16">
        {backLink}
        <StateMessage type="error" message={error || "This booking could not be found."} onRetry={loadBooking} />
      </div>
    );
  }

  const reasonText = booking.cancellation_reason || booking.rejection_reason;
  const reasonTitle = booking.cancellation_reason ? "Cancellation reason (customer)" : "Rejection reason (provider)";

  return (
    <div className="pb-16">
      {backLink}

      {/* Header */}
      <header className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="inline-block rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#9A3412]">
            {booking.booking_reference || "No reference"}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">{getServiceLabel(booking)}</h1>
          <p className="mt-1 text-sm text-[#64748B]">Requested on {formatDateTime(booking.requested_at)}</p>
        </div>
        <BookingStatusBadge status={booking.booking_status} />
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Left: details */}
        <div className="space-y-6 lg:col-span-2">
          {reasonText && (
            <section className="rounded-2xl border border-[#DC2626]/30 bg-red-50 p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-[#DC2626]">{reasonTitle}</h2>
              <p className="mt-1 text-sm text-[#0F172A]">{reasonText}</p>
            </section>
          )}

          <Card title="Booking summary">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail label="Customer" icon={UserRound}>{getCustomerLabel(booking)}</Detail>
              <Detail label="Provider" icon={Briefcase}>{getProviderLabel(booking)}</Detail>
              <Detail label="Schedule" icon={CalendarDays}>{formatSchedule(booking.schedule)}</Detail>
              <Detail label="Amount" icon={Wallet}>{formatMoney(booking.total_amount, booking.currency)}</Detail>
              <Detail label="Status" icon={BadgeCheck}>{formatStatus(booking.booking_status)}</Detail>
              <Detail label="Requested at" icon={Clock}>{formatDateTime(booking.requested_at)}</Detail>
            </dl>
          </Card>

          <Card title="Service location and requirements">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail label="Address" icon={MapPin}>{formatLocation(booking.service_location)}</Detail>
              <Detail label="Location notes" icon={StickyNote}>{booking.service_location?.notes || "-"}</Detail>
              <div className="sm:col-span-2">
                <Detail label="Requirements" icon={ClipboardList}>{booking.service_requirements || "-"}</Detail>
              </div>
            </dl>
          </Card>

          <Card title="Status history">
            {/* Progress line (Requested -> ... -> Completed) */}
            <BookingProgress
              status={booking.booking_status}
              history={booking.status_history || []}
              requestedAt={booking.requested_at}
            />
            {/* Full list with dates and reasons */}
            <div className="mt-5 border-t border-[#F1F5F9] pt-4">
              <BookingStatusTimeline history={booking.status_history || []} />
            </div>
          </Card>
        </div>

        {/* Right: record info */}
        <aside className="space-y-4">
          <Card title="Record IDs">
            <dl className="space-y-3 text-sm">
              {[
                ["Booking ID", booking.id || booking._id],
                ["Customer ID", booking.customer_id],
                ["Provider ID", booking.provider_id],
                ["Service ID", booking.service_id],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[#64748B]">{label}</dt>
                  <dd className="break-all font-mono text-xs text-[#0F172A]">{value || "-"}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <section className="rounded-2xl border border-[#E2E8F0] bg-[#FFF7ED] p-5 text-sm text-[#64748B]">
            <h2 className="font-semibold text-[#0F172A]">Read-only</h2>
            <p className="mt-1">
              Admins can view bookings here. Status changes are made by customers and providers.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}