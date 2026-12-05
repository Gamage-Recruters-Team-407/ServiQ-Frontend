import Link from "next/link";
import BookingStatusBadge from "./BookingStatusBadge";
import {
  formatMoney,
  formatSchedule,
  getCustomerLabel,
  getProviderLabel,
  getServiceLabel,
} from "./bookingHelpers";

// One booking in a list. "show" decides whose name is shown: "provider" or "customer".
// "children" = extra buttons (e.g. Accept / Reject on provider pages).
export default function BookingCard({ booking, href, show = "provider", children }) {
  const personLabel = show === "customer" ? getCustomerLabel(booking) : getProviderLabel(booking);

  return (
    <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 transition hover:border-[#FDBA74] hover:shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-[#64748B]">
            {booking.booking_reference || "No reference"}
          </p>
          <h3 className="mt-1 truncate text-lg font-semibold text-[#0F172A]">{getServiceLabel(booking)}</h3>
          <p className="text-sm text-[#64748B]">{personLabel}</p>
        </div>
        <BookingStatusBadge status={booking.booking_status} />
      </div>

      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-[#64748B]">Schedule</dt>
          <dd className="font-medium text-[#0F172A]">{formatSchedule(booking.schedule)}</dd>
        </div>
        <div>
          <dt className="text-[#64748B]">Location</dt>
          <dd className="font-medium text-[#0F172A]">{booking.service_location?.city || "-"}</dd>
        </div>
        <div>
          <dt className="text-[#64748B]">Amount</dt>
          <dd className="font-medium text-[#0F172A]">{formatMoney(booking.total_amount, booking.currency)}</dd>
        </div>
      </dl>

      {(children || href) && (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
          {children}
          {href && (
            <Link
              href={href}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#0F172A] hover:border-[#F97316] hover:text-[#EA580C]"
            >
              View details
            </Link>
          )}
        </div>
      )}
    </article>
  );
}