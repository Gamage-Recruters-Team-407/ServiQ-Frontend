"use client";

/*
 * Customer > Booking Details  (Dev7 - Booking Management)
 * -------------------------------------------------------
 * One booking of the logged-in customer.
 * Left: reason box (if cancelled/rejected), summary, location (view or edit form), status history.
 * Right: Actions (Modify / Reschedule / Cancel) + links to other modules
 *        (Pay now -> Dev10 payment, Message to provider -> Dev9 chat).
 * Buttons only show when the backend allows them (allowed_actions / can_modify).
 * Data: bookingService.getBookingById / updateBooking / cancelBooking
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Briefcase, CalendarDays, ClipboardList, MapPin, StickyNote, Wallet } from "lucide-react";
import { useParams } from "next/navigation";
import { bookingService } from "@/services/bookingService";
import BookingStatusBadge from "@/components/booking/BookingStatusBadge";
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
  getErrorMessage,
  isNotFoundError,
  getProviderLabel,
  getServiceLabel,
} from "@/components/booking/bookingHelpers";

const inputClass =
  "mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20 disabled:bg-[#F8FAFC]";

function formFromBooking(booking) {
  const loc = booking?.service_location || {};
  return {
    address: loc.address || "",
    city: loc.city || "",
    state: loc.state || "",
    postal_code: loc.postal_code || "",
    notes: loc.notes || "",
    service_requirements: booking?.service_requirements || "",
  };
}

// status_history field names may differ in the real backend, so accept a few
function historyStatus(item) {
  return item?.status || item?.to_status || item?.to || "";
}
function historyTime(item) {
  return item?.changed_at || item?.created_at || item?.at || null;
}
function historyReason(item) {
  return item?.reason || item?.note || "";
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

export default function CustomerBookingDetailsPage() {
  const params = useParams();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [notice, setNotice] = useState("");

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(formFromBooking(null));
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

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
        const res = await bookingService.getBookingById(id);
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
  const canCancel = actions.includes("CANCELLED");
  const canModify = Boolean(booking?.can_modify);

  function startEdit() {
    setForm(formFromBooking(booking));
    setFormError("");
    setNotice("");
    setEditing(true);
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function saveChanges(event) {
    event.preventDefault();
    if (!form.address.trim() || !form.city.trim()) {
      setFormError("Address and city are required.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await bookingService.updateBooking(id, {
        service_location: {
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          postal_code: form.postal_code.trim(),
          notes: form.notes.trim(),
        },
        service_requirements: form.service_requirements.trim(),
      });
      setEditing(false);
      setNotice("Booking details updated.");
      await loadBooking({ silent: true });
    } catch (err) {
      setFormError(getErrorMessage(err, "Could not save your changes."));
    } finally {
      setSaving(false);
    }
  }

  function openCancel() {
    setCancelError("");
    setNotice("");
    setCancelOpen(true);
  }

  const closeCancel = useCallback(() => setCancelOpen(false), []);

  async function confirmCancel(reason) {
    setCancelling(true);
    setCancelError("");
    try {
      await bookingService.cancelBooking(id, reason);
      setCancelOpen(false);
      setEditing(false);
      setNotice("Your booking has been cancelled.");
      await loadBooking({ silent: true });
    } catch (err) {
      setCancelError(getErrorMessage(err, "Could not cancel this booking."));
    } finally {
      setCancelling(false);
    }
  }

  const backLink = (
    <Link href="/customer/bookings" className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-semibold text-[#475569] shadow-sm hover:border-[#F97316] hover:text-[#EA580C]">
      ← Back to My Bookings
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

  const history = [...(booking.status_history || [])].sort(
    (a, b) => new Date(historyTime(a)) - new Date(historyTime(b))
  );
  const reasonText = booking.cancellation_reason || booking.rejection_reason;
  const reasonTitle = booking.cancellation_reason ? "Cancellation reason" : "Rejection reason";
  // Links to other modules (Pay now: Dev10, Message provider: Dev9)
  const statusKey = String(booking.booking_status || "").toUpperCase();
  const showPayNow = ["REQUESTED", "ACCEPTED"].includes(statusKey);
  const payHref = statusKey === "ACCEPTED" && BOOKING_LINKS.payment ? BOOKING_LINKS.payment(id) : null;
  const payHint = statusKey === "REQUESTED" ? "Available after the provider accepts" : "Payment is coming soon";
  const showChat = ["ACCEPTED", "CONFIRMED"].includes(statusKey); // Dev9 rule (PR #63)
  const chatHref = BOOKING_LINKS.customerChat
    ? BOOKING_LINKS.customerChat(id, getProviderLabel(booking))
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
        <p role="status" className="mt-4 rounded-xl border border-[#15803D]/30 bg-green-50 px-4 py-3 text-sm font-medium text-[#15803D]">
          {notice}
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
              <Detail label="Provider" icon={Briefcase}>{getProviderLabel(booking)}</Detail>
              <Detail label="Amount" icon={Wallet}>{formatMoney(booking.total_amount, booking.currency)}</Detail>
              <Detail label="Schedule" icon={CalendarDays}>{formatSchedule(booking.schedule)}</Detail>
              <Detail label="Status" icon={BadgeCheck}>{formatStatus(booking.booking_status)}</Detail>
            </dl>
          </Card>

          {editing ? (
            <Card title="Edit location and requirements">
              <form onSubmit={saveChanges} className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-[#0F172A] sm:col-span-2">
                  Address <span className="text-[#DC2626]">*</span>
                  <input name="address" value={form.address} onChange={updateField} disabled={saving} className={inputClass} />
                </label>
                <label className="text-sm font-medium text-[#0F172A]">
                  City <span className="text-[#DC2626]">*</span>
                  <input name="city" value={form.city} onChange={updateField} disabled={saving} className={inputClass} />
                </label>
                <label className="text-sm font-medium text-[#0F172A]">
                  Province / State
                  <input name="state" value={form.state} onChange={updateField} disabled={saving} className={inputClass} />
                </label>
                <label className="text-sm font-medium text-[#0F172A]">
                  Postal code
                  <input name="postal_code" value={form.postal_code} onChange={updateField} disabled={saving} className={inputClass} />
                </label>
                <label className="text-sm font-medium text-[#0F172A]">
                  Location notes
                  <input name="notes" value={form.notes} onChange={updateField} disabled={saving} className={inputClass} />
                </label>
                <label className="text-sm font-medium text-[#0F172A] sm:col-span-2">
                  Service requirements
                  <textarea
                    name="service_requirements"
                    rows={3}
                    value={form.service_requirements}
                    onChange={updateField}
                    disabled={saving}
                    className={inputClass}
                  />
                </label>

                {formError && (
                  <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-[#DC2626] sm:col-span-2">
                    {formError}
                  </p>
                )}

                <div className="flex justify-end gap-2 sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    disabled={saving}
                    className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
                  >
                    Cancel editing
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-[#EA580C] disabled:opacity-60"
                  >
                    {saving ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            </Card>
          ) : (
            <Card title="Service location and requirements">
              <dl className="grid gap-4 sm:grid-cols-2">
                <Detail label="Address" icon={MapPin}>{formatLocation(booking.service_location)}</Detail>
                <Detail label="Location notes" icon={StickyNote}>{booking.service_location?.notes || "-"}</Detail>
                <div className="sm:col-span-2">
                  <Detail label="Requirements" icon={ClipboardList}>{booking.service_requirements || "-"}</Detail>
                </div>
              </dl>
            </Card>
          )}

          <Card title="Status history">
            {/* Progress line (Requested -> ... -> Completed) */}
            <BookingProgress
              status={booking.booking_status}
              history={booking.status_history || []}
              requestedAt={booking.requested_at}
            />
            {/* Full list with dates and reasons */}
            {history.length === 0 ? (
              <p className="mt-4 text-sm text-[#64748B]">No status changes recorded yet.</p>
            ) : (
              <ol className="mt-5 space-y-4 border-l-2 border-[#E2E8F0] pl-5 pt-1">
                {history.map((item, index) => (
                  <li key={`${historyStatus(item)}-${index}`} className="relative">
                    <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-[#F97316]" />
                    <p className="font-semibold text-[#0F172A]">{formatStatus(historyStatus(item))}</p>
                    <p className="text-xs text-[#64748B]">{formatDateTime(historyTime(item))}</p>
                    {historyReason(item) && <p className="mt-1 text-sm text-[#0F172A]">“{historyReason(item)}”</p>}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        {/* Right: actions */}
        <aside className="space-y-4">
          <Card title="Actions">
            {canModify || canCancel ? (
              <div className="flex flex-col gap-2">
                {canModify && !editing && (
                  <button
                    type="button"
                    onClick={startEdit}
                    className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-[#EA580C]"
                  >
                    Modify details
                  </button>
                )}
                {canModify && (
                  <button
                    type="button"
                    disabled
                    title="Rescheduling is handled by the Scheduling module"
                    className="cursor-not-allowed rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#64748B] opacity-70"
                  >
                    Reschedule (coming soon)
                  </button>
                )}
                {canCancel && (
                  <button
                    type="button"
                    onClick={openCancel}
                    className="rounded-xl border border-[#DC2626]/40 px-4 py-2 text-sm font-semibold text-[#DC2626] hover:bg-red-50"
                  >
                    Cancel booking
                  </button>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#64748B]">No actions are available for this booking right now.</p>
            )}
          </Card>

          {(showPayNow || showChat) && (
            <Card title="Payment and messages">
              <div className="flex flex-col gap-2">
                {showPayNow && (
                  <ModuleLinkButton href={payHref} label="Pay now" disabledHint={payHint} primary />
                )}
                {showChat && (
                  <ModuleLinkButton
                    href={chatHref}
                    label="Message to provider"
                    disabledHint="Messaging is coming soon"
                    primary
                  />
                )}
              </div>
            </Card>
          )}
        </aside>
      </div>

      {cancelOpen && (
        <ReasonModal
          title="Cancel this booking?"
          description="The provider will be told that you cancelled. This cannot be undone."
          label="Why are you cancelling?"
          placeholder="For example: My plans changed."
          confirmLabel="Cancel booking"
          loading={cancelling}
          error={cancelError}
          onConfirm={confirmCancel}
          onClose={closeCancel}
        />
      )}
    </div>
  );
}