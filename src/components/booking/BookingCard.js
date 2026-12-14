import Link from "next/link";
import { CalendarDays, MapPin, UserRound, Wallet } from "lucide-react";
import BookingStatusBadge from "./BookingStatusBadge";
import {
  formatMoney,
  formatSchedule,
  getCustomerLabel,
  getProviderLabel,
  getServiceLabel,
} from "./bookingHelpers";

/*
 * BookingCard  (Dev7 - Booking Management)
 * ----------------------------------------
 * One booking in a list. Used by:
 *   - Customer > My Bookings   (show="provider" -> shows the provider's name)
 *   - Provider > Bookings      (show="customer" -> shows the customer's name)
 *
 * Props:
 *   booking  - booking object from the API
 *   href     - link for the "View details" button
 *   show     - "provider" or "customer" (whose name to show)
 *   children - extra buttons, e.g. Accept / Reject on the provider page
 *
 * "View details" is a full-width orange button when there are no extra buttons,
 * and a smaller outline button when there are (so Accept stays the main action).
 */
export default function BookingCard({ booking, href, show = "provider", children }) {
  const personLabel = show === "customer" ? getCustomerLabel(booking) : getProviderLabel(booking);
  const personTitle = show === "customer" ? "Customer" : "Provider";

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-[#F97316]/50 hover:shadow-xl hover:shadow-[#EA580C]/10">
      {/* Top accent (shows on hover) */}
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#EA580C] to-[#F97316] opacity-0 transition group-hover:opacity-100" />

      {/* Reference + status */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            {booking.booking_reference || "No reference"}
          </p>
          <h3 className="mt-1 break-words text-lg font-extrabold leading-tight tracking-tight text-[#0F172A]">
            {getServiceLabel(booking)}
          </h3>
        </div>
        <div className="shrink-0">
          <BookingStatusBadge status={booking.booking_status} />
        </div>
      </div>

      {/* Person */}
      <p className="mt-3 inline-flex max-w-full items-center gap-1.5 self-start rounded-lg bg-[#FFF7ED] px-2.5 py-1 text-xs font-medium text-[#9A3412]">
        <UserRound aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        <span className="text-[#64748B]">{personTitle}:</span>
        <span className="break-words font-semibold capitalize">{personLabel}</span>
      </p>

      {/* Details */}
      <dl className="mt-4 space-y-2.5 rounded-xl bg-[#F8FAFC] p-3 text-sm">
        <div className="flex items-start gap-2.5">
          <dt className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white text-[#EA580C] shadow-sm">
            <CalendarDays aria-hidden="true" className="h-4 w-4" />
            <span className="sr-only">Schedule</span>
          </dt>
          <dd className="self-center font-medium text-[#0F172A]">{formatSchedule(booking.schedule)}</dd>
        </div>
        <div className="flex items-start gap-2.5">
          <dt className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white text-[#EA580C] shadow-sm">
            <MapPin aria-hidden="true" className="h-4 w-4" />
            <span className="sr-only">Location</span>
          </dt>
          <dd className="self-center font-medium text-[#0F172A]">{booking.service_location?.city || "-"}</dd>
        </div>
        <div className="flex items-start gap-2.5">
          <dt className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white text-[#EA580C] shadow-sm">
            <Wallet aria-hidden="true" className="h-4 w-4" />
            <span className="sr-only">Amount</span>
          </dt>
          <dd className="self-center font-bold tabular-nums text-[#0F172A]">
            {formatMoney(booking.total_amount, booking.currency)}
          </dd>
        </div>
      </dl>

      {/* Actions */}
      {(children || href) && (
        <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-4">
          {children}
          {href && (
            <Link
              href={href}
              className={
                children
                  ? "rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#0F172A] transition hover:border-[#F97316] hover:text-[#EA580C]"
                  : "w-full rounded-xl bg-[#EA580C] px-4 py-2.5 text-center text-sm font-bold text-white shadow-md shadow-[#EA580C]/25 transition hover:bg-[#C2410C]"
              }
            >
              View details
            </Link>
          )}
        </div>
      )}
    </article>
  );
}
