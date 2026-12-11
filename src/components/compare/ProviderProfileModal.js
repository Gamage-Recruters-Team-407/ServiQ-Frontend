"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { AvailabilityBadge, ProviderAvatar, Stars } from "./CompareUi";
import { bookingHref, firstName, priceLabel, serviceAreaLabel, slotLabel, verificationLabel } from "./compareUtils";

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-[#94A3B8]">{label}</dt>
      <dd className="mt-1 text-sm text-[#0F172A]">{children}</dd>
    </div>
  );
}

export default function ProviderProfileModal({ provider, onClose }) {
  if (!provider) return null;
  const href = bookingHref(provider);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="provider-profile-title"
        className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-4 border-b border-[#E2E8F0] p-5">
          <ProviderAvatar provider={provider} size={64} showVerified />
          <div className="min-w-0 flex-1">
            <h2 id="provider-profile-title" className="text-lg font-bold text-[#0F172A]">
              {provider.name}
            </h2>
            <p className="text-sm text-[#64748B]">
              {[provider.category, provider.city].filter(Boolean).join(" · ") || provider.provider_type}
            </p>
            <div className="mt-1 flex items-center gap-2 text-sm text-[#64748B]">
              <Stars value={provider.feedback.rating} />
              {provider.feedback.rating.toFixed(1)} ({provider.feedback.reviews} reviews)
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <dl className="grid gap-4 p-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Detail label="About">{provider.bio || "No bio provided yet."}</Detail>
          </div>
          <Detail label="Experience">{provider.years} years</Detail>
          <Detail label="Verification">{verificationLabel(provider)}</Detail>
          <Detail label="Starting price">{priceLabel(provider.pricing)}</Detail>
          <Detail label="Next available">{slotLabel(provider.availability.next_slot)}</Detail>
          <div className="sm:col-span-2">
            <Detail label="Service area">{serviceAreaLabel(provider.service_area)}</Detail>
          </div>
          <div className="sm:col-span-2">
            <Detail label="Services offered">
              {provider.services_offered.length ? provider.services_offered.join(", ") : "No active services yet."}
            </Detail>
          </div>
          {provider.skills.length > 0 && (
            <div className="sm:col-span-2">
              <Detail label="Skills">{provider.skills.join(", ")}</Detail>
            </div>
          )}
        </dl>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] p-5">
          <AvailabilityBadge availability={provider.availability} />
          {href ? (
            <Link
              href={href}
              className="rounded-xl bg-[#F97316] px-5 py-2 text-sm font-semibold text-white hover:bg-[#EA580C]"
            >
              Book {firstName(provider.name)}
            </Link>
          ) : (
            <span className="text-sm text-[#94A3B8]">No bookable service yet</span>
          )}
        </div>
      </div>
    </div>
  );
}
