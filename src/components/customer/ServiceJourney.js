"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { bookingService } from "@/services/bookingService";

const pageClass = "-m-4 min-h-[calc(100vh-4rem)] bg-[#f8f6fc] p-4 text-[#252e40] sm:-m-8 sm:p-7";
const cardClass = "min-w-0 rounded-xl border border-[#eee8e2] bg-white p-4 shadow-sm";
const primaryButtonClass = "inline-flex min-h-10 items-center justify-center rounded-md border border-[#f27618] bg-[#f27618] px-4 py-2 text-center text-xs font-bold text-white no-underline hover:bg-[#dc650c] disabled:cursor-wait disabled:opacity-60";
const secondaryButtonClass = "inline-flex min-h-10 items-center justify-center rounded-md border border-[#e9e1dc] bg-white px-4 py-2 text-center text-xs font-semibold text-[#32394a] no-underline";
const sectionTitleClass = "m-0 text-sm font-bold text-[#252e40]";
const mutedClass = "text-sm leading-6 text-[#756d6a]";
const statusClass = "inline-flex items-center justify-center rounded-full bg-[#fff0dd] px-2.5 py-1 text-[11px] font-bold text-[#98480f]";

const STEPS = [
  { status: "Accepted", title: "Booking Accepted", description: "Your booking has been accepted by the service provider." },
  { status: "Confirmed", title: "Appointment Confirmed", description: "The appointment date and service details are confirmed." },
  { status: "Started", title: "Provider Arrived", description: "Your provider arrived at the service location." },
  { status: "In Progress", title: "Service In Progress", description: "The provider is currently working on your service." },
  { status: "Completed", title: "Service Completed", description: "The provider has marked the service as complete." }
];

function formatDate(value, options = { dateStyle: "medium", timeStyle: "short" }) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat(undefined, options).format(date);
}

function getLocation(location = {}) {
  return [location.address, location.city, location.state, location.postal_code]
    .filter(Boolean)
    .join(", ") || "Location not provided";
}

function getEvidenceHref(value) {
  if (typeof value !== "string") return "";
  if (value.startsWith("/") || /^https?:\/\//i.test(value)) return value;
  return "";
}

async function fetchCustomerBooking(bookingId) {
  const response = await bookingService.getServiceProgress();
  if (!Array.isArray(response.data)) {
    throw new Error("The service progress response was invalid.");
  }
  return response.data.find((item) => item.id === bookingId) || null;
}

function getStatusDescription(status) {
  if (status === "Requested") return "Your booking is waiting for the service provider to respond.";
  if (status === "Completed") return "The provider has completed the work. Please review the completion details.";
  if (status === "In Progress") return "Your provider is working on the service. Progress updates will appear here.";
  if (status === "Confirmed") return "Your appointment is confirmed. You can follow each update here.";
  if (status === "Accepted") return "Your provider accepted the booking. Appointment details will appear here.";
  if (status === "Disputed") return "There is an open dispute for this service. Check Disputes for updates.";
  return "Your booking is waiting for the next update from the service provider.";
}

function BookingFacts({ booking }) {
  return (
    <dl className="m-0 grid gap-0">
      <div className="grid grid-cols-[minmax(85px,0.8fr)_minmax(0,1.2fr)] gap-2 border-b border-[#f0ebe8] py-2.5 last:border-0"><dt className="text-[11px] text-[#817772]">Booking reference</dt><dd className="m-0 break-words text-xs font-semibold text-[#303748]">{booking.booking_reference || "Not available"}</dd></div>
      <div className="grid grid-cols-[minmax(85px,0.8fr)_minmax(0,1.2fr)] gap-2 border-b border-[#f0ebe8] py-2.5 last:border-0"><dt className="text-[11px] text-[#817772]">Service</dt><dd className="m-0 break-words text-xs font-semibold text-[#303748]">{booking.service_name || "Service"}</dd></div>
      <div className="grid grid-cols-[minmax(85px,0.8fr)_minmax(0,1.2fr)] gap-2 border-b border-[#f0ebe8] py-2.5 last:border-0"><dt className="text-[11px] text-[#817772]">Appointment</dt><dd className="m-0 break-words text-xs font-semibold text-[#303748]">{formatDate(booking.scheduled_start)}</dd></div>
      <div className="grid grid-cols-[minmax(85px,0.8fr)_minmax(0,1.2fr)] gap-2 border-b border-[#f0ebe8] py-2.5 last:border-0"><dt className="text-[11px] text-[#817772]">Location</dt><dd className="m-0 break-words text-xs font-semibold text-[#303748]">{getLocation(booking.service_location)}</dd></div>
      {booking.total_amount != null && (
        <div className="grid grid-cols-[minmax(85px,0.8fr)_minmax(0,1.2fr)] gap-2 border-b border-[#f0ebe8] py-2.5 last:border-0"><dt className="text-[11px] text-[#817772]">Service total</dt><dd className="m-0 break-words text-xs font-semibold text-[#303748]">{booking.currency || "LKR"} {Number(booking.total_amount).toLocaleString()}</dd></div>
      )}
    </dl>
  );
}

function ServiceTimeline({ booking }) {
  const milestones = booking.completion?.milestones || [];
  const currentIndex = STEPS.findIndex((step) => step.status === booking.booking_status);
  const completeIndex = booking.booking_status === "Completed" ? STEPS.length : currentIndex;

  return (
    <ol className="m-0 grid list-none gap-0 p-0">
      {STEPS.map((step, index) => {
        const milestone = milestones.find((item) => item.status === step.status);
        const complete = index < completeIndex || booking.booking_status === "Completed";
        const current = index === currentIndex && booking.booking_status !== "Completed";
        return (
          <li className={`relative grid min-h-[4.25rem] grid-cols-[1.8rem_minmax(0,1fr)] gap-3 before:absolute before:bottom-[-0.15rem] before:left-[0.76rem] before:top-[1.65rem] before:w-0.5 before:content-[''] last:before:hidden ${complete || current ? "before:bg-[#97510f]" : "before:bg-[#e7ddd6]"}`} key={step.status}>
            <span className={`z-10 grid h-6 w-6 place-items-center rounded-full border bg-white text-sm ${complete ? "border-[#965414] bg-[#965414] text-white" : current ? "border-4 border-[#ffd5b5] bg-[#f27618] text-white" : "border-[#e7ddd6] text-[#817772]"}`} aria-hidden="true">
              {complete ? "✓" : current ? "•" : ""}
            </span>
            <div className="min-w-0 pb-4 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-xs font-bold text-[#2b3344]">{step.title}</strong>
                {current && <span className="rounded-full bg-[#ffead8] px-2 py-0.5 text-[10px] font-bold uppercase text-[#9a480c]">Current</span>}
                {milestone?.updated_at && <time className="ml-auto text-[11px] text-[#796f68]">{formatDate(milestone.updated_at, { dateStyle: "medium", timeStyle: "short" })}</time>}
              </div>
              <p className="mt-1 text-xs leading-5 text-[#786e69]">{milestone?.note || step.description}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function ProviderCard({ booking }) {
  return (
    <section className={cardClass}>
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#fff0dd] text-sm font-extrabold text-[#a64b0b]" aria-hidden="true">
          {(booking.provider_name || "SP").split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
        </span>
        <div><p className="mb-1 text-[11px] text-[#817772]">Service provider</p><h2 className="m-0 text-sm font-bold text-[#252e40]">{booking.provider_name || "Provider details unavailable"}</h2></div>
      </div>
      <Link className={`${secondaryButtonClass} w-full`} href="/customer/messages">Message Provider</Link>
    </section>
  );
}

function TrackingView({ booking, bookingId }) {
  return (
    <>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(260px,0.85fr)]">
        <div className="grid min-w-0 content-start gap-4">
          <section className={cardClass}>
            <div className="flex items-start justify-between gap-3 border-b border-[#f0ebe8] pb-4">
              <div>
                <p className="mb-1 text-[11px] font-extrabold tracking-widest text-[#a64b0b]">SERVICE BOOKING</p>
                <h2 className="m-0 text-lg font-bold text-[#252e40]">{booking.service_name || "Service"}</h2>
                <p className="mt-1 text-xs text-[#756d6a]">{booking.booking_reference || "Booking reference unavailable"}</p>
              </div>
              <span className={statusClass}>{booking.booking_status || "Pending"}</span>
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-lg border border-[#f4d2b2] bg-[#fff8f2] p-3.5 text-[#a64b0b]">
              <span className="mt-0.5 text-xs" aria-hidden="true">●</span>
              <div><strong className="text-sm text-[#283044]">{booking.booking_status || "Booking requested"}</strong><p className="mt-1 text-xs leading-5 text-[#756d6a]">{getStatusDescription(booking.booking_status)}</p></div>
            </div>
            <div className="mb-3 mt-5 flex items-end justify-between gap-3">
              <div><h2 className={sectionTitleClass}>Service Progress</h2><p className="mt-1 text-xs text-[#756d6a]">Updates from your provider, in order.</p></div>
            </div>
            <ServiceTimeline booking={booking} />
          </section>
          {booking.booking_status === "Completed" && (
            <section className="flex flex-col items-start justify-between gap-4 rounded-lg border border-[#f4d2b2] bg-[#fff8f2] p-4 sm:flex-row sm:items-center">
              <div><h2 className="m-0 text-sm font-bold text-[#2e3346]">Service completion details are ready</h2><p className="mt-1 text-xs leading-5 text-[#69677b]">Review the provider&apos;s completion notes and supporting documents.</p></div>
              <Link className={primaryButtonClass} href={`/customer/bookings/${bookingId}/completion`}>View Completion Details</Link>
            </section>
          )}
        </div>
        <aside className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-1">
          <ProviderCard booking={booking} />
          <section className={cardClass}>
            <div className="mb-3"><h2 className={sectionTitleClass}>Booking Details</h2><p className="mt-1 text-xs text-[#756d6a]">Your appointment information.</p></div>
            <BookingFacts booking={booking} />
          </section>
          <section className="rounded-lg border border-[#e8e4fa] bg-[#f2f1ff] p-4">
            <h2 className="m-0 text-sm font-bold text-[#2e3346]">Need help?</h2>
            <p className="my-2 text-xs leading-5 text-[#69677b]">Contact support if you have a question or need to report an issue with this service.</p>
            <Link className="text-xs font-bold text-[#a64b0b] no-underline" href="/customer/disputes">Get Help</Link>
          </section>
        </aside>
      </div>
    </>
  );
}

function CompletionView({ booking, bookingId }) {
  const confirmed = booking.completion?.completion_confirmation;
  const evidence = booking.completion?.evidence_urls || [];
  const completionDate = booking.completion?.completion_datetime;
  const milestones = booking.completion?.milestones || [];
  const startedAt = milestones.find((item) => item.status === "Started" || item.status === "In Progress")?.updated_at;
  const completedAt = completionDate || milestones.find((item) => item.status === "Completed")?.updated_at;

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(260px,0.85fr)]">
      <div className="grid min-w-0 content-start gap-4">
        {booking.booking_status === "Completed" ? (
          <>
            <section className="mb-4 flex items-start gap-3 rounded-lg border border-[#f4d2b2] bg-[#fff8f2] p-3.5 sm:items-center">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full font-extrabold text-white ${confirmed ? "bg-[#26734b]" : "bg-[#f27618]"}`} aria-hidden="true">{confirmed ? "✓" : "!"}</span>
              <div className="min-w-0 flex-1">
                <strong className="text-sm text-[#283044]">{confirmed ? "Completion confirmed" : "Service marked complete"}</strong>
                <p className="mt-1 text-xs leading-5 text-[#756d6a]">{confirmed
                  ? `You confirmed this service on ${formatDate(booking.completion?.confirmed_by_customer_at)}.`
                  : "Review the work details below. You can confirm once you are satisfied with the completed service."}</p>
              </div>
              <span className={`${statusClass} ${confirmed ? "bg-[#e8f7ef] text-[#26734b]" : ""}`}>{confirmed ? "Confirmed" : "Awaiting confirmation"}</span>
            </section>
            <section className={cardClass}>
              <div className="flex items-start justify-between gap-3 border-b border-[#f0ebe8] pb-4">
                <div><p className="mb-1 text-[11px] font-extrabold tracking-widest text-[#a64b0b]">COMPLETION DETAILS</p><h2 className="m-0 text-lg font-bold text-[#252e40]">{booking.service_name || "Service"}</h2><p className="mt-1 text-xs text-[#756d6a]">{booking.booking_reference || "Booking reference unavailable"}</p></div>
                <span className={`${statusClass} bg-[#e8f7ef] text-[#26734b]`}>Completed</span>
              </div>
              <div className="my-4 grid grid-cols-1 gap-3 border-y border-[#f0ebe8] py-3 sm:grid-cols-3">
                <div className="grid content-start gap-1"><span className="text-[11px] text-[#817772]">Completed on</span><strong className="break-words text-xs text-[#303748]">{formatDate(completedAt)}</strong></div>
                <div className="grid content-start gap-1"><span className="text-[11px] text-[#817772]">Service provider</span><strong className="break-words text-xs text-[#303748]">{booking.provider_name || "Not available"}</strong></div>
                <div className="grid content-start gap-1"><span className="text-[11px] text-[#817772]">Service location</span><strong className="break-words text-xs text-[#303748]">{getLocation(booking.service_location)}</strong></div>
              </div>
              <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg bg-[#f8f6fc] p-3 sm:grid-cols-2">
                <div className="grid gap-1"><span className="text-[11px] text-[#817772]">Service Started</span><strong className="text-xs text-[#303748]">{formatDate(startedAt, { timeStyle: "short" })}</strong></div>
                <div className="grid gap-1"><span className="text-[11px] text-[#817772]">Provider Marked Completed</span><strong className="text-xs text-[#303748]">{formatDate(completedAt, { timeStyle: "short" })}</strong></div>
              </div>
              <div className="mb-3 mt-5"><h2 className={sectionTitleClass}>Provider&apos;s Completion Notes</h2><p className="mt-1 text-xs text-[#756d6a]">Details recorded when the service was marked complete.</p></div>
              <p className="m-0 whitespace-pre-wrap rounded-md bg-[#f8f6fc] p-3 text-sm leading-6 text-[#4c5260]">{booking.completion?.completion_notes || "The provider did not add completion notes."}</p>
              <div className="mb-3 mt-5"><h2 className={sectionTitleClass}>Supporting Documents</h2><p className="mt-1 text-xs text-[#756d6a]">Photos or documents attached to the service record.</p></div>
              {evidence.length ? (
                <ul className="grid gap-2 pl-5 text-xs text-[#4c5260]">
                  {evidence.map((item, index) => {
                    const href = getEvidenceHref(item);
                    return <li key={`${item}-${index}`}>{href
                      ? <a className="text-[#a64b0b] underline" href={href} target="_blank" rel="noreferrer">Completion attachment {index + 1}</a>
                      : <span>Completion attachment {index + 1}</span>}</li>;
                  })}
                </ul>
              ) : <p className={mutedClass}>No supporting documents were attached.</p>}
              <div className="mt-5 flex flex-col-reverse flex-wrap justify-end gap-3 border-t border-[#f0ebe8] pt-4 sm:flex-row">
                <Link className={secondaryButtonClass} href={`/customer/bookings/${bookingId}/track`}>Back to Service Tracking</Link>
                {!confirmed && <Link className={primaryButtonClass} href={`/customer/bookings/${bookingId}/completion/confirm`}>Review &amp; Confirm Completion</Link>}
              </div>
            </section>
          </>
        ) : (
          <section className={cardClass}>
            <p className="mb-1 text-[11px] font-extrabold tracking-widest text-[#a64b0b]">COMPLETION DETAILS</p>
            <h2 className="m-0 text-lg font-bold text-[#252e40]">Service not marked complete yet</h2>
            <p className={`${mutedClass} my-3`}>Your provider has not marked this service as complete. You can check the latest progress below.</p>
            <Link className={primaryButtonClass} href={`/customer/bookings/${bookingId}/track`}>Track Service</Link>
          </section>
        )}
      </div>
      <aside className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-1">
        <ProviderCard booking={booking} />
        <section className={cardClass}>
          <div className="mb-3"><h2 className={sectionTitleClass}>Booking Details</h2><p className="mt-1 text-xs text-[#756d6a]">Appointment summary.</p></div>
          <BookingFacts booking={booking} />
        </section>
      </aside>
    </div>
  );
}

function ConfirmationView({ booking, bookingId, onConfirm, saving, message, error }) {
  const canConfirm = booking.booking_status === "Completed" && !booking.completion?.completion_confirmation;

  return (
    <section className="mx-auto max-w-3xl rounded-xl border border-[#eee8e2] bg-white p-4 shadow-sm sm:p-8">
      <p className="mb-1 text-[11px] font-extrabold tracking-widest text-[#a64b0b]">CUSTOMER CONFIRMATION</p>
      <h2 className="m-0 text-xl font-bold text-[#252e40]">{booking.completion?.completion_confirmation ? "Completion already confirmed" : "Confirm Service Completion"}</h2>
      <p className="my-2 mb-5 text-sm leading-6 text-[#756d6a]">
        {booking.completion?.completion_confirmation
          ? "This completed service has already been confirmed."
          : "Please review the service summary before confirming that the work is complete."}
      </p>
      <div className="mb-4 flex items-start gap-3 rounded-lg border border-[#f4d2b2] bg-[#fff8f2] p-3.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#ffecd7] font-extrabold text-[#a64b0b]" aria-hidden="true">{booking.completion?.completion_confirmation ? "✓" : "◷"}</span>
        <div>
          <strong className="text-sm text-[#303748]">{booking.completion?.completion_confirmation ? "Completion Confirmed" : "Awaiting Your Confirmation"}</strong>
          <p className="mt-1 text-xs leading-5 text-[#756d6a]">{booking.completion?.completion_confirmation
            ? "Your provider's completed work has been confirmed."
            : "Your provider has marked this service as complete. Please review the details before confirming."}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 rounded-lg border border-[#eee8e2] bg-[#fcfbfe] p-3.5">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#e8f7ef] font-extrabold text-[#26734b]" aria-hidden="true">✓</div>
        <div className="grid min-w-0 flex-1 gap-1"><strong className="text-sm text-[#303748]">{booking.service_name || "Service"}</strong><span className="text-xs text-[#756d6a]">{booking.booking_reference || "Booking reference unavailable"}</span></div>
        <span className={`${statusClass} ${booking.booking_status === "Completed" ? "bg-[#e8f7ef] text-[#26734b]" : ""}`}>{booking.booking_status || "Pending"}</span>
      </div>
      <BookingFacts booking={booking} />
      {booking.completion?.completion_notes && (
        <div className="mt-4 rounded-md bg-[#f8f6fc] p-3 text-sm leading-6 text-[#4c5260]"><strong className="text-xs text-[#303748]">Provider&apos;s note</strong><p className="mb-0 mt-1">{booking.completion.completion_notes}</p></div>
      )}
      {error && <p className="mt-4 rounded-lg bg-[#fff2f0] px-3 py-2 text-sm text-[#9f3025]" role="alert">{error}</p>}
      {message && <p className="mt-4 rounded-lg bg-[#e8f7ef] px-3 py-2 text-sm text-[#26734b]" role="status">{message}</p>}
      <div className="mt-5 flex flex-col-reverse flex-wrap justify-end gap-3 border-t border-[#f0ebe8] pt-4 sm:flex-row">
        <Link className={secondaryButtonClass} href={`/customer/bookings/${bookingId}/completion`}>Back to Completion Details</Link>
        {canConfirm && <button className={primaryButtonClass} disabled={saving} onClick={onConfirm} type="button">{saving ? "Confirming..." : "Confirm Service Completion"}</button>}
      </div>
      <p className="mt-4 text-center text-xs text-[#756d6a]">Something wrong with your service? <Link className="font-bold text-[#a64b0b]" href="/customer/disputes">Report an Issue</Link></p>
      {!canConfirm && !booking.completion?.completion_confirmation && (
        <p className={`${mutedClass} mt-3`}>Confirmation becomes available after your provider marks the service complete.</p>
      )}
    </section>
  );
}

export default function ServiceJourney({ bookingId, screen }) {
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetchCustomerBooking(bookingId)
      .then((matchedBooking) => {
        if (!active) return;
        setBooking(matchedBooking);
        if (!matchedBooking) setError("This booking was not found or is not available in your account.");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Unable to load this service booking.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookingId]);

  async function handleConfirm() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await bookingService.confirmServiceCompletion(bookingId);
      if (!response.data?.completion_confirmation) {
        throw new Error("The completion confirmation response was invalid.");
      }
      setMessage(response.message || "Service completion confirmed.");
      setBooking((currentBooking) => currentBooking
        ? {
            ...currentBooking,
            completion: { ...currentBooking.completion, ...response.data }
          }
        : currentBooking);
    } catch (requestError) {
      setError(requestError.message || "Unable to confirm service completion.");
    } finally {
      setSaving(false);
    }
  }

  const pageTitle = screen === "track"
    ? "Track Your Service"
    : screen === "confirm"
      ? "Confirm Service Completion"
      : "Service Completion Details";

  return (
    <div className={pageClass}>
      <nav className="mb-2 flex flex-wrap items-center gap-2 text-xs text-[#807772]" aria-label="Breadcrumb">
        <Link className="text-[#a64b0b] no-underline" href="/customer/bookings">My Bookings</Link><span>/</span>
        <Link className="text-[#a64b0b] no-underline" href={`/customer/bookings/${bookingId}/track`}>Booking Details</Link><span>/</span>
        <span aria-current="page">{pageTitle}</span>
      </nav>
      <header className="mb-5 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
        <div><h1 className="m-0 text-2xl font-bold text-[#202a3d]">{pageTitle}</h1><p className="mt-1 text-sm text-[#756d6a]">View your service updates and appointment information.</p></div>
        <Link className="whitespace-nowrap text-xs text-[#a64b0b] no-underline" href="/customer/bookings">Back to My Bookings</Link>
      </header>
      {loading ? (
        <p className="text-sm text-[#756d6a]" role="status">Loading service details...</p>
      ) : error && !booking ? (
        <p className="rounded-lg bg-[#fff2f0] px-3 py-2 text-sm text-[#9f3025]" role="alert">{error}</p>
      ) : screen === "track" ? (
        <TrackingView booking={booking} bookingId={bookingId} />
      ) : screen === "confirm" ? (
        <ConfirmationView booking={booking} bookingId={bookingId} onConfirm={handleConfirm} saving={saving} message={message} error={error} />
      ) : (
        <CompletionView booking={booking} bookingId={bookingId} />
      )}
    </div>
  );
}
