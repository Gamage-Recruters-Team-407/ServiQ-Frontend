"use client";

/*
 * Provider > Booking Details  (Dev7 - Booking Management)
 * -------------------------------------------------------
 * One booking assigned to the logged-in provider.
 * Left: reason box (if cancelled/rejected), summary, location + requirements, status history.
 * Right: Actions (Accept / Reject when the backend allows) + Message customer (Dev9 chat).
 * Data: bookingService.getProviderBookingById / acceptBooking / rejectBooking
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BadgeCheck, CalendarDays, ClipboardList, MapPin, StickyNote, UserRound, Wallet } from "lucide-react";
import { useParams } from "next/navigation";
import { bookingService } from "@/services/bookingService";
import BookingStatusBadge from "@/components/booking/BookingStatusBadge";
import BookingStatusTimeline from "@/components/booking/BookingStatusTimeline";
import ReasonModal from "@/components/booking/ReasonModal";
import ModuleLinkButton from "@/components/booking/ModuleLinkButton";
import { BOOKING_LINKS } from "@/components/booking/bookingLinks";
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
  isNotFoundError,
  getServiceLabel,
} from "@/components/booking/bookingHelpers";

// Which tab of /provider/bookings this booking belongs to (for the Back link)
function tabForStatus(status) {
  const s = String(status || "").toUpperCase();
  if (s === "REQUESTED") return "requests";
  if (["COMPLETED", "CANCELLED", "REJECTED"].includes(s)) return "history";
  return "accepted";
}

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

export default function ProviderBookingDetailsPage() {
  const params = useParams();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [notice, setNotice] = useState(null); // { type: "success" | "error", text }

  const [accepting, setAccepting] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectError, setRejectError] = useState("");

  const requestRef = useRef(0);

  // silent = true -> refresh data without showing the full-page loading state
  const loadBooking = useCallback(
    async ({ silent = false } = {}) => {
      if (!id) return;
      const requestId = ++requestRef.current;
      if (!silent) {
        setLoading(true);
        setError("");
        setNotFound(false);
      }
      try {
        const res = await bookingService.getProviderBookingById(id);
        if (requestId !== requestRef.current) return;
        setBooking(res?.data || null);
      } catch (err) {
        if (requestId !== requestRef.current) return;
        if (!silent) {
          setBooking(null);
          setNotFound(isNotFoundError(err));
          setError(getErrorMessage(err, "Could not load this booking."));
        }
      } finally {
        if (requestId === requestRef.current && !silent) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  const actions = (booking?.allowed_actions || []).map((a) => String(a).toUpperCase());
  const canAccept = actions.includes("ACCEPTED");
  const canReject = actions.includes("REJECTED");
  const busy = accepting || rejecting;

  async function handleAccept() {
    if (busy) return;
    setAccepting(true);
    setNotice(null);
    try {
      await bookingService.acceptBooking(id);
      setNotice({ type: "success", text: "You accepted this booking." });
      await loadBooking({ silent: true });
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err, "Could not accept this booking.") });
    } finally {
      setAccepting(false);
    }
  }

  function openReject() {
    setRejectError("");
    setNotice(null);
    setRejectOpen(true);
  }

  const closeReject = useCallback(() => setRejectOpen(false), []);

  async function confirmReject(reason) {
    setRejecting(true);
    setRejectError("");
    try {
      await bookingService.rejectBooking(id, reason);
      setRejectOpen(false);
      setNotice({ type: "success", text: "You rejected this booking request." });
      await loadBooking({ silent: true });
    } catch (err) {
      setRejectError(getErrorMessage(err, "Could not reject this booking."));
    } finally {
      setRejecting(false);
    }
  }

  const backLink = (
    <Link
      href={booking ? `/provider/bookings?tab=${tabForStatus(booking.booking_status)}` : "/provider/bookings"}
      className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-semibold text-[#475569] shadow-sm hover:border-[#F97316] hover:text-[#EA580C]"
    >
      ← Back to Bookings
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
        <StateMessage
          type="empty"
          title="Booking not found"
          message="This booking does not exist, or you do not have access to it."
        />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="space-y-4 pb-16">
        {backLink}
        <StateMessage type="error" message={error || "This booking could not be found."} onRetry={() => loadBooking()} />
      </div>
    );
  }

  const reasonText = booking.cancellation_reason || booking.rejection_reason;
  const reasonTitle = booking.cancellation_reason ? "Cancelled by the customer" : "Rejection reason";
  const status = String(booking.booking_status || "").toUpperCase();
  const isActiveJob = ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"].includes(status);
  // Link to Dev9's chat
  const showChat = status === "CONFIRMED";
  const chatHref = BOOKING_LINKS.providerChat
    ? BOOKING_LINKS.providerChat(id, getCustomerLabel(booking))
    : null;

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
              <Detail label="Amount" icon={Wallet}>{formatMoney(booking.total_amount, booking.currency)}</Detail>
              <Detail label="Schedule" icon={CalendarDays}>{formatSchedule(booking.schedule)}</Detail>
              <Detail label="Status" icon={BadgeCheck}>{formatStatus(booking.booking_status)}</Detail>
            </dl>
          </Card>

          <Card title="Where and what">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail label="Service address" icon={MapPin}>{formatLocation(booking.service_location)}</Detail>
              <Detail label="Location notes" icon={StickyNote}>{booking.service_location?.notes || "-"}</Detail>
              <div className="sm:col-span-2">
                <Detail label="Customer requirements" icon={ClipboardList}>{booking.service_requirements || "-"}</Detail>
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

        {/* Right: actions */}
        <aside className="space-y-4">
          <Card title="Actions">
            {canAccept || canReject ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-[#64748B]">Please respond to this request.</p>
                {canAccept && (
                  <button
                    type="button"
                    onClick={handleAccept}
                    disabled={busy}
                    className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-[#EA580C] disabled:opacity-60"
                  >
                    {accepting ? "Accepting..." : "Accept booking"}
                  </button>
                )}
                {canReject && (
                  <button
                    type="button"
                    onClick={openReject}
                    disabled={busy}
                    className="rounded-xl border border-[#DC2626]/40 px-4 py-2 text-sm font-semibold text-[#DC2626] hover:bg-red-50 disabled:opacity-50"
                  >
                    Reject request
                  </button>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#64748B]">
                {isActiveJob
                  ? "No booking actions needed. Service progress is updated from Ongoing Services."
                  : "No actions are available for this booking right now."}
              </p>
            )}
          </Card>

          {showChat && (
            <Card title="Messages">
              <div className="flex flex-col">
                <ModuleLinkButton href={chatHref} label="Message customer" disabledHint="Messaging is coming soon" />
              </div>
            </Card>
          )}
        </aside>
      </div>

      {rejectOpen && (
        <ReasonModal
          title={`Reject ${booking.booking_reference || "this booking"}?`}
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