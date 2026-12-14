"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { bookingService } from "@/services/bookingService";

const pageClass = "-m-4 min-h-[calc(100vh-4rem)] bg-[#f8f6fc] p-4 text-[#252e40] sm:-m-8 sm:p-7";
const sectionClass = "mb-4 grid gap-3 rounded-xl border border-[#eee8e2] bg-white p-4";
const cardClass = "rounded-lg border border-[#eee8e2] p-3.5";
const primaryLinkClass = "inline-flex min-h-9 items-center justify-center rounded-lg bg-[#f27618] px-3 text-xs font-bold text-white no-underline hover:bg-[#dc650c]";
const secondaryLinkClass = "text-xs text-[#a64b0b] underline";

function formatDate(value) {
  if (!value) return "Date not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date not available"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function CompletionConfirmations() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    bookingService.getServiceProgress()
      .then((response) => {
        if (!Array.isArray(response.data)) {
          throw new Error("The service progress response was invalid.");
        }
        if (active) setBookings(response.data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Unable to load your service bookings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const active = bookings.filter((booking) =>
    ["Requested", "Accepted", "Confirmed", "In Progress", "Disputed"].includes(booking.booking_status)
  );
  const pending = bookings.filter((booking) =>
    booking.booking_status === "Completed" && !booking.completion?.completion_confirmation
  );
  const confirmed = bookings.filter((booking) =>
    booking.booking_status === "Completed" && booking.completion?.completion_confirmation
  );

  return (
    <div className={pageClass}>
      <header className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row">
        <div>
          <p className="m-0 text-xs font-semibold text-[#a64b0b]">Customer Portal / My Bookings</p>
          <h1 className="my-1 text-2xl font-bold text-[#252e40]">My Service Bookings</h1>
          <span className="text-sm text-[#756d6a]">Track active appointments and review completed services.</span>
        </div>
        <Link className={secondaryLinkClass} href="/customer/dashboard">Back to Dashboard</Link>
      </header>
      {error && <p className="rounded-lg bg-[#fff2f0] px-3 py-2 text-sm text-[#9f3025]" role="alert">{error}</p>}
      {loading ? (
        <p className="p-4 text-sm text-[#756d6a]" role="status">Loading your bookings...</p>
      ) : (
        <>
          <section className={sectionClass}>
            <div className="mb-1 flex items-center justify-between gap-4">
              <div><h2 className="m-0 text-base font-bold text-[#252e40]">Active Services</h2><p className="mt-1 text-xs text-[#756d6a]">Follow service progress and appointment updates.</p></div>
              <span className="rounded-full bg-[#fff0dd] px-2 py-1 text-[11px] font-bold text-[#9e4b10]">{active.length} active</span>
            </div>
            {active.length ? active.map((booking) => (
              <article className={cardClass} key={booking.id}>
                <div className="flex items-start justify-between gap-4">
                  <div><h3 className="m-0 text-sm font-bold text-[#252e40]">{booking.service_name}</h3><p className="mt-1 text-xs text-[#756d6a]">{booking.booking_reference} | {booking.provider_name}</p></div>
                  <span className="whitespace-nowrap rounded-full bg-[#fff0dd] px-2 py-1 text-[11px] font-bold text-[#9e4b10]">{booking.booking_status}</span>
                </div>
                <dl className="mt-3 grid grid-cols-1 gap-3 border-t border-[#f0ebe8] pt-3 sm:grid-cols-2">
                  <div className="grid gap-1"><dt className="text-[11px] text-[#817772]">Appointment</dt><dd className="m-0 text-xs text-[#333a49]">{formatDate(booking.scheduled_start)}</dd></div>
                  <div className="grid gap-1"><dt className="text-[11px] text-[#817772]">Location</dt><dd className="m-0 text-xs text-[#333a49]">{[booking.service_location?.address, booking.service_location?.city].filter(Boolean).join(", ") || "Not provided"}</dd></div>
                </dl>
                <div className="mt-3 flex justify-end">
                  <Link className={primaryLinkClass} href={`/customer/bookings/${booking.id}/track`}>Track Service</Link>
                </div>
              </article>
            )) : <p className="p-4 text-sm text-[#756d6a]">You have no active services right now.</p>}
          </section>

          <section className={sectionClass}>
            <div className="mb-1 flex items-center justify-between gap-4">
              <div><h2 className="m-0 text-base font-bold text-[#252e40]">Awaiting your confirmation</h2><p className="mt-1 text-xs text-[#756d6a]">Review the completion details before confirming the service.</p></div>
              <span className="rounded-full bg-[#fff0dd] px-2 py-1 text-[11px] font-bold text-[#9e4b10]">{pending.length} pending</span>
            </div>
            {pending.length ? pending.map((booking) => (
              <article className={cardClass} key={booking.id}>
                <div className="flex items-start justify-between gap-4">
                  <div><h3 className="m-0 text-sm font-bold text-[#252e40]">{booking.service_name}</h3><p className="mt-1 text-xs text-[#756d6a]">{booking.booking_reference} | {booking.provider_name}</p></div>
                  <span className="whitespace-nowrap rounded-full bg-[#fff0dd] px-2 py-1 text-[11px] font-bold text-[#9e4b10]">Needs confirmation</span>
                </div>
                <dl className="mt-3 grid grid-cols-1 gap-3 border-t border-[#f0ebe8] pt-3 sm:grid-cols-2">
                  <div className="grid gap-1"><dt className="text-[11px] text-[#817772]">Completed</dt><dd className="m-0 text-xs text-[#333a49]">{formatDate(booking.completion?.completion_datetime)}</dd></div>
                  <div className="grid gap-1"><dt className="text-[11px] text-[#817772]">Location</dt><dd className="m-0 text-xs text-[#333a49]">{[booking.service_location?.address, booking.service_location?.city].filter(Boolean).join(", ") || "Not provided"}</dd></div>
                </dl>
                {booking.completion?.completion_notes && <p className="my-3 rounded-md bg-[#f7f6fc] p-3 text-sm text-[#4c5260]">{booking.completion.completion_notes}</p>}
                <div className="mt-3 flex flex-col-reverse justify-end gap-3 sm:flex-row sm:items-center">
                  <Link className={secondaryLinkClass} href={`/customer/bookings/${booking.id}/track`}>Track service</Link>
                  <Link className={primaryLinkClass} href={`/customer/bookings/${booking.id}/completion`}>Review &amp; Confirm</Link>
                </div>
              </article>
            )) : <p className="p-4 text-sm text-[#756d6a]">There are no services awaiting confirmation.</p>}
          </section>

          {confirmed.length > 0 && (
            <section className={sectionClass}>
              <div><h2 className="m-0 text-base font-bold text-[#252e40]">Confirmed services</h2><p className="mt-1 text-xs text-[#756d6a]">Your completed services.</p></div>
              {confirmed.map((booking) => (
                <article className="flex flex-col items-start justify-between gap-3 rounded-lg border border-[#eee8e2] p-3.5 sm:flex-row sm:items-center" key={booking.id}>
                  <div><h3 className="m-0 text-sm font-bold text-[#252e40]">{booking.service_name}</h3><p className="mt-1 text-xs text-[#756d6a]">{booking.booking_reference} | Confirmed {formatDate(booking.completion?.confirmed_by_customer_at)}</p></div>
                  <Link className="text-xs font-semibold text-[#a64b0b]" href={`/customer/bookings/${booking.id}/completion`}>View details</Link>
                </article>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
