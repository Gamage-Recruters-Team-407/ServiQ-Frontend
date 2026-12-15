"use client";

/*
 * Customer > Book a service  (Dev7 - Booking Management)
 * ------------------------------------------------------
 * Booking request form. Opened with ?service_id=...&provider_id=...
 * (from Compare Providers, AI Assistant, Service Details, ...).
 *
 * Screens:
 *   1. "No service selected"  - when the URL has no service/provider
 *   2. Booking form           - location, date & time, requirements + "Your selection" box
 *   3. Success card           - after the request is sent
 *
 * Data: bookingService.createBooking(payload)
 * Names in "Your selection": loaded with serviceService (read-only GET requests).
 * If a name cannot be found, the short ID label is shown instead ("Service #ff3019").
 */

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { bookingService } from "@/services/bookingService";
import { serviceService } from "@/services/serviceService";
import BookingStatusBadge from "@/components/booking/BookingStatusBadge";
import StateMessage from "@/components/booking/StateMessage";
import { BOOKING_LINKS } from "@/components/booking/bookingLinks";
import {
  formatMoney,
  formatSchedule,
  getBookingId,
  getErrorMessage,
  getProviderLabel,
  getServiceLabel,
} from "@/components/booking/bookingHelpers";

const EMPTY_FORM = {
  address: "",
  city: "",
  state: "",
  postal_code: "",
  notes: "",
  service_requirements: "",
  start: "",
  end: "",
};

function inputClass(hasError) {
  return `mt-1 w-full rounded-xl border bg-white px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 disabled:bg-[#F8FAFC] ${
    hasError
      ? "border-[#DC2626] focus:ring-[#DC2626]/20"
      : "border-[#E2E8F0] focus:border-[#F97316] focus:ring-[#F97316]/20"
  }`;
}

// Browser-side checks (the backend checks again)
function validate(form) {
  const errors = {};
  if (!form.address.trim()) errors.address = "Address is required.";
  if (!form.city.trim()) errors.city = "City is required.";
  if (!form.start) errors.start = "Choose a start date and time.";
  if (!form.end) errors.end = "Choose an end date and time.";
  if (form.start && form.end) {
    const start = new Date(form.start);
    const end = new Date(form.end);
    if (start <= new Date()) errors.start = "Start time must be in the future.";
    if (end <= start) errors.end = "End time must be after the start time.";
  }
  return errors;
}

function Field({ id, label, required = false, error, className = "", children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium text-[#0F172A]">
        {label}
        {required && <span className="text-[#DC2626]"> *</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-[#DC2626]">
          {error}
        </p>
      )}
    </div>
  );
}

// API lists can come as data: [...] or data: { items / services / providers: [...] }
function toList(res) {
  const data = res?.data;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.services)) return data.services;
  if (Array.isArray(data?.providers)) return data.providers;
  return [];
}

// True when one of the object's ID fields equals the ID from the URL
function hasId(item, id, keys) {
  return keys.some((key) => item?.[key] && String(item[key]) === String(id));
}

// Load the service name and provider name for the "Your selection" box.
// Read-only GET requests. Any failure just returns "" (the ID label is shown instead).
async function loadSelectionNames(serviceId, providerId) {
  const [providersResult, servicesResult] = await Promise.allSettled([
    serviceService.getPublicProviders(),
    serviceService.getProviderServices(providerId),
  ]);

  // Provider name from the public provider list
  const providers = providersResult.status === "fulfilled" ? toList(providersResult.value) : [];
  const provider = providers.find((p) => hasId(p, providerId, ["provider_id", "user_id", "id", "_id"]));
  const providerName = provider?.name || provider?.business_name || "";

  // Service name from this provider's services, or from the service itself
  const services = servicesResult.status === "fulfilled" ? toList(servicesResult.value) : [];
  const service = services.find((item) => hasId(item, serviceId, ["id", "_id", "service_id"]));
  let serviceName = service?.name || service?.title || service?.service?.name || "";

  if (!serviceName) {
    try {
      const res = await serviceService.getServiceById(serviceId);
      serviceName = res?.data?.name || res?.data?.title || res?.data?.service?.name || "";
    } catch {
      serviceName = "";
    }
  }

  return { serviceName, providerName };
}

const backLink = (
  <Link href="/customer/bookings" className="text-sm font-semibold text-[#64748B] hover:text-[#EA580C]">
    ← Back to My Bookings
  </Link>
);

export default function CreateBookingPage() {
  return (
    <Suspense fallback={<StateMessage type="loading" title="Loading..." />}>
      <CreateBookingForm />
    </Suspense>
  );
}

function CreateBookingForm() {
  const searchParams = useSearchParams();
  // Accept both styles: service_id / serviceId and provider_id / providerId
  const serviceId = searchParams.get("service_id") || searchParams.get("serviceId") || "";
  const providerId = searchParams.get("provider_id") || searchParams.get("providerId") || "";

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);

  // Names for the "Your selection" box ("" until loaded / if not found)
  const [names, setNames] = useState({ serviceName: "", providerName: "" });

  useEffect(() => {
    if (!serviceId || !providerId) return;
    let active = true; // ignore the result if the page was left
    loadSelectionNames(serviceId, providerId).then((result) => {
      if (active) setNames(result);
    });
    return () => {
      active = false;
    };
  }, [serviceId, providerId]);

  // Used only to show labels for the selected service/provider
  // (getServiceLabel / getProviderLabel use the name first, then the short ID)
  const selection = {
    service_id: serviceId,
    provider_id: providerId,
    service_name: names.serviceName,
    provider_name: names.providerName,
  };

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const foundErrors = validate(form);
    setErrors(foundErrors);
    setSubmitError("");
    if (Object.values(foundErrors).some(Boolean)) return;

    // Send optional fields only when they have a value
    const serviceLocation = { address: form.address.trim(), city: form.city.trim() };
    ["state", "postal_code", "notes"].forEach((key) => {
      const value = form[key].trim();
      if (value) serviceLocation[key] = value;
    });

    const payload = {
      service_id: serviceId,
      provider_id: providerId,
      service_location: serviceLocation,
      slot: {
        start: new Date(form.start).toISOString(),
        end: new Date(form.end).toISOString(),
      },
    };
    const requirements = form.service_requirements.trim();
    if (requirements) payload.service_requirements = requirements;

    setSubmitting(true);
    try {
      const res = await bookingService.createBooking(payload);
      setCreated(res?.data || {});
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setSubmitError(getErrorMessage(err, "Could not create your booking. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  // No service/provider in the URL
  if (!serviceId || !providerId) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 pb-16">
        {backLink}
        <StateMessage
          type="error"
          title="No service selected"
          message="Please choose a service and a provider first, then press Book."
        />
      </div>
    );
  }

  // Success screen
  if (created) {
    const newId = getBookingId(created);
    return (
      <div className="mx-auto max-w-3xl space-y-4 pb-16">
        {backLink}
        <section className="rounded-2xl border border-[#15803D]/30 bg-white p-6 text-center shadow-sm">
          <span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-green-50 text-[#15803D]">
            <CheckCircle2 aria-hidden="true" className="h-7 w-7" />
          </span>
          <p className="text-sm font-semibold text-[#15803D]">Booking request sent</p>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">{created.booking_reference || "Your booking"}</h1>
          <div className="mt-2 flex justify-center">
            <BookingStatusBadge status={created.booking_status} />
          </div>
          <dl className="mx-auto mt-6 grid max-w-md gap-3 text-left text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[#64748B]">Service</dt>
              <dd className="text-right font-medium text-[#0F172A]">{getServiceLabel(created)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#64748B]">Schedule</dt>
              <dd className="text-right font-medium text-[#0F172A]">{formatSchedule(created.schedule)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#64748B]">Amount</dt>
              <dd className="text-right font-medium text-[#0F172A]">{formatMoney(created.total_amount, created.currency)}</dd>
            </div>
          </dl>
          <p className="mt-6 text-sm text-[#64748B]">The provider will review your request. You will see the update in My Bookings.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {/* "View booking" always shows when we have the new booking id */}
            {newId && (
              <Link
                href={`/customer/bookings/${newId}`}
                className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-[#EA580C]"
              >
                View booking
              </Link>
            )}
            {/* Dev9 chat: only for CONFIRMED bookings (same rule as the Booking Details page) */}
            {newId && String(created.booking_status || "").toUpperCase() === "CONFIRMED" && BOOKING_LINKS.customerChat && (
              <Link
                href={BOOKING_LINKS.customerChat(newId, getProviderLabel(created))}
                className="rounded-xl border border-[#F97316] px-4 py-2 text-sm font-semibold text-[#C2410C] hover:bg-[#FFF7ED]"
              >
                Message to provider
              </Link>
            )}
            <Link
              href="/customer/bookings"
              className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#0F172A] hover:border-[#F97316]"
            >
              Go to My Bookings
            </Link>
          </div>
        </section>
      </div>
    );
  }

  // Booking form
  return (
    <div className="pb-16">
      {backLink}

      <header className="mt-3">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
          Book a <span className="text-[#F97316]">service</span>
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">Tell the provider where and when you need the service.</p>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleSubmit} noValidate className="space-y-6 lg:col-span-2">
          {/* Location */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <h2 className="border-l-2 border-[#F97316] pl-2 text-base font-semibold text-[#0F172A]">Service location</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field id="address" label="Address" required error={errors.address} className="sm:col-span-2">
                <input
                  id="address"
                  name="address"
                  value={form.address}
                  onChange={updateField}
                  disabled={submitting}
                  aria-invalid={Boolean(errors.address)}
                  aria-describedby={errors.address ? "address-error" : undefined}
                  className={inputClass(errors.address)}
                />
              </Field>
              <Field id="city" label="City" required error={errors.city}>
                <input
                  id="city"
                  name="city"
                  value={form.city}
                  onChange={updateField}
                  disabled={submitting}
                  aria-invalid={Boolean(errors.city)}
                  aria-describedby={errors.city ? "city-error" : undefined}
                  className={inputClass(errors.city)}
                />
              </Field>
              <Field id="state" label="Province / State">
                <input id="state" name="state" value={form.state} onChange={updateField} disabled={submitting} className={inputClass(false)} />
              </Field>
              <Field id="postal_code" label="Postal code">
                <input
                  id="postal_code"
                  name="postal_code"
                  value={form.postal_code}
                  onChange={updateField}
                  disabled={submitting}
                  className={inputClass(false)}
                />
              </Field>
              <Field id="notes" label="Location notes">
                <input
                  id="notes"
                  name="notes"
                  value={form.notes}
                  onChange={updateField}
                  disabled={submitting}
                  placeholder="e.g. Second floor, blue gate"
                  className={inputClass(false)}
                />
              </Field>
            </div>
          </section>

          {/* Date and time */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <h2 className="border-l-2 border-[#F97316] pl-2 text-base font-semibold text-[#0F172A]">Date and time</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field id="start" label="Start" required error={errors.start}>
                <input
                  id="start"
                  name="start"
                  type="datetime-local"
                  value={form.start}
                  onChange={updateField}
                  disabled={submitting}
                  aria-invalid={Boolean(errors.start)}
                  aria-describedby={errors.start ? "start-error" : undefined}
                  className={inputClass(errors.start)}
                />
              </Field>
              <Field id="end" label="End" required error={errors.end}>
                <input
                  id="end"
                  name="end"
                  type="datetime-local"
                  value={form.end}
                  onChange={updateField}
                  disabled={submitting}
                  aria-invalid={Boolean(errors.end)}
                  aria-describedby={errors.end ? "end-error" : undefined}
                  className={inputClass(errors.end)}
                />
              </Field>
            </div>
          </section>

          {/* Requirements */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <Field id="service_requirements" label="What do you need? (optional)">
              <textarea
                id="service_requirements"
                name="service_requirements"
                rows={4}
                maxLength={1000}
                value={form.service_requirements}
                onChange={updateField}
                disabled={submitting}
                placeholder="Describe the problem or the work you need done."
                className={inputClass(false)}
              />
            </Field>
          </section>

          {submitError && (
            <p role="alert" className="rounded-xl border border-[#DC2626]/30 bg-red-50 px-4 py-3 text-sm text-[#DC2626]">
              {submitError}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Link
              href="/customer/bookings"
              className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#F97316] px-5 py-2 text-sm font-semibold text-white hover:bg-[#EA580C] disabled:opacity-60"
            >
              {submitting ? "Sending request..." : "Send booking request"}
            </button>
          </div>
        </form>

        {/* Summary */}
        <aside className="h-fit rounded-2xl border border-[#FED7AA] bg-[#FFF7ED] p-5 shadow-sm lg:sticky lg:top-4">
          <h2 className="border-l-2 border-[#F97316] pl-2 text-base font-semibold text-[#0F172A]">Your selection</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-[#64748B]">Service</dt>
              <dd className="font-medium text-[#0F172A]">{getServiceLabel(selection)}</dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Provider</dt>
              <dd className="font-medium text-[#0F172A]">{getProviderLabel(selection)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-[#64748B]">
            The final amount is shown after the booking is created. The provider must accept your request before it is confirmed.
          </p>
        </aside>
      </div>
    </div>
  );
}