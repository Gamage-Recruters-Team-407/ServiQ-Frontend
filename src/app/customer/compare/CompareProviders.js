"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Plus, ShieldCheck, X } from "lucide-react";
import { useProviderComparison } from "@/components/compare/useProviderComparison";
import ProviderPicker from "@/components/compare/ProviderPicker";
import ProviderProfileModal from "@/components/compare/ProviderProfileModal";
import { AvailabilityBadge, NotListed, ProviderAvatar, Stars, Tag } from "@/components/compare/CompareUi";
import { BestPill, ComparisonGroup, gridStyle } from "@/components/compare/ComparisonTable";
import {
  AVAILABILITY_STYLES,
  COMPARE_PATH,
  DETAILS_PATH,
  MAX_COMPARE,
  emergencyLabel,
  findBest,
  inspectionFeeLabel,
  priceLabel,
  slotLabel,
  verificationLabel,
  withIds,
} from "@/components/compare/compareUtils";

const listed = (value) => (value === null || value === undefined || value === "Not listed" ? <NotListed /> : value);

function categoryBadge(providers) {
  const categories = [...new Set(providers.map((p) => p.category).filter(Boolean))];
  if (!categories.length) return null;
  return categories.length === 1 ? `Category: ${categories[0]}` : `Categories: ${categories.join(", ")}`;
}

function SelectedProviderCard({ provider, index, highlighted, onRemove }) {
  return (
    <article
      className={`relative rounded-2xl border bg-white p-5 ${
        highlighted ? "border-2 border-[#F97316] shadow-[0_8px_24px_rgba(249,115,22,0.12)]" : "border-[#E2E8F0]"
      }`}
    >
      {highlighted && (
        <span className="absolute -top-3 left-5 rounded-full bg-[#F97316] px-3 py-1 text-[11px] font-bold tracking-wide text-white">
          HIGHEST RATED
        </span>
      )}
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold tracking-wider text-[#94A3B8]">PROVIDER {index + 1}</span>
        <button
          type="button"
          onClick={() => onRemove(provider.id)}
          className="rounded-full p-1 text-[#94A3B8] hover:bg-slate-100 hover:text-[#0F172A]"
          aria-label={`Remove ${provider.name}`}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <ProviderAvatar provider={provider} size={52} showVerified />
        <div className="min-w-0">
          <h3 className="truncate font-bold text-[#0F172A]">{provider.name}</h3>
          <p className="truncate text-sm text-[#64748B]">
            {[provider.category, provider.city].filter(Boolean).join(" · ") || provider.provider_type}
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 text-sm">
        <Stars value={provider.feedback.rating} />
        <span className="font-semibold text-[#0F172A]">{provider.feedback.rating.toFixed(1)}</span>
        <span className="text-[#64748B]">({provider.feedback.reviews} reviews)</span>
      </div>
      <p className="mt-3 text-sm text-[#64748B]">
        Starting from <span className="font-bold text-[#0F172A]">{priceLabel(provider.pricing)}</span>
      </p>
      <AvailabilityBadge availability={provider.availability} className="mt-3" />
    </article>
  );
}

function EmptySlot({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#E2E8F0] bg-white text-sm font-semibold text-[#64748B] hover:border-[#F97316] hover:text-[#C2410C]"
    >
      <Plus className="h-6 w-6" />
      Add a provider
    </button>
  );
}

export default function CompareProviders({ initialIds }) {
  const { selectedIds, catalog, catalogLoading, compared, compareLoading, error, addProvider, removeProvider } =
    useProviderComparison(initialIds, COMPARE_PATH);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [profile, setProfile] = useState(null);

  const best = findBest(compared);
  const badge = categoryBadge(compared);
  const detailsHref = withIds(DETAILS_PATH, selectedIds);

  const groups = [
    {
      title: "Basic Information",
      rows: [
        { label: "Service Category", render: (p) => listed(p.category) },
        { label: "Location", render: (p) => listed(p.city) },
        {
          label: "Years of Experience",
          bestId: best.years,
          render: (p) => <BestPill best={best.years === p.id}>{p.years} years</BestPill>,
        },
        {
          label: "Verified Status",
          render: (p) => (
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
              <ShieldCheck className="h-4 w-4" /> {verificationLabel(p)}
            </span>
          ),
        },
      ],
    },
    {
      title: "Pricing",
      rows: [
        {
          label: "Starting Price",
          bestId: best.price,
          render: (p) => (
            <BestPill best={best.price === p.id} label="Best Value">
              {priceLabel(p.pricing)}
            </BestPill>
          ),
        },
        { label: "Pricing Basis", render: (p) => listed(p.pricing.pricing_basis) },
        { label: "Inspection Fee", render: (p) => listed(inspectionFeeLabel(p.pricing)) },
      ],
    },
    {
      title: "Customer Feedback",
      rows: [
        {
          label: "Average Rating",
          bestId: best.rating,
          render: (p) =>
            p.feedback.reviews ? (
              <span className="inline-flex flex-col gap-1">
                <BestPill best={best.rating === p.id} label="Top Rated">
                  {p.feedback.rating.toFixed(1)} / 5.0
                </BestPill>
                <Stars value={p.feedback.rating} size="h-3.5 w-3.5" />
              </span>
            ) : (
              <NotListed>No ratings yet</NotListed>
            ),
        },
        { label: "Total Reviews", render: (p) => `${p.feedback.reviews} Verified Reviews` },
        {
          label: "Repeat Hire Rate",
          bestId: best.repeat,
          render: (p) =>
            p.feedback.repeat_hire_rate === null ? (
              <NotListed>Not enough completed jobs</NotListed>
            ) : (
              <div className="space-y-1.5">
                <span className="font-semibold">{p.feedback.repeat_hire_rate}%</span>
                <div className="h-1.5 w-full max-w-[160px] rounded-full bg-slate-100">
                  <div
                    className="h-1.5 rounded-full bg-[#F97316]"
                    style={{ width: `${p.feedback.repeat_hire_rate}%` }}
                  />
                </div>
              </div>
            ),
        },
      ],
    },
    {
      title: "Availability & Scheduling",
      rows: [
        {
          label: "Availability Status",
          render: (p) => (
            <span className="inline-flex items-center gap-2 font-medium">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  (AVAILABILITY_STYLES[p.availability.status] || AVAILABILITY_STYLES.unavailable).dot
                }`}
              />
              {p.availability.label}
            </span>
          ),
        },
        {
          label: "Next Available Appointment",
          bestId: best.slot,
          render: (p) => <BestPill best={best.slot === p.id}>{slotLabel(p.availability.next_slot)}</BestPill>,
        },
        { label: "Emergency Call-outs", render: (p) => listed(emergencyLabel(p.availability.emergency_callouts)) },
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 text-[#0F172A]">
      <nav className="flex items-center gap-1.5 text-sm text-[#64748B]" aria-label="Breadcrumb">
        <Link href="/customer/dashboard" className="hover:text-[#C2410C]">
          Dashboard
        </Link>
        <ChevronRight className="h-4 w-4" />
        <Link href="/customer/providerlist" className="hover:text-[#C2410C]">
          Find Providers
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="font-semibold text-[#0F172A]">Compare Providers</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/customer/providerlist"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C2410C] hover:text-[#9A3412]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Providers
          </Link>
          <h1 className="mt-2 text-3xl font-bold">Compare Providers</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Review experience, pricing, feedback and availability side by side before you book.
          </p>
        </div>
        {badge && <Tag>{badge}</Tag>}
      </header>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">Selected Providers</h2>
            <p className="text-sm text-[#64748B]">You can compare up to {MAX_COMPARE} service professionals</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-[#64748B]">
              {selectedIds.length} of {MAX_COMPARE} comparison slots filled
            </span>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-semibold hover:border-[#F97316] hover:text-[#C2410C]"
            >
              Change Providers
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {compared.map((provider, index) => (
            <SelectedProviderCard
              key={provider.id}
              provider={provider}
              index={index}
              highlighted={best.rating === provider.id}
              onRemove={removeProvider}
            />
          ))}
          {compareLoading &&
            selectedIds.slice(compared.length).map((id) => (
              <div key={id} className="min-h-[220px] animate-pulse rounded-2xl border border-[#E2E8F0] bg-slate-50" />
            ))}
          {Array.from({ length: MAX_COMPARE - selectedIds.length }, (_, i) => (
            <EmptySlot key={`empty-${i}`} onClick={() => setPickerOpen(true)} />
          ))}
        </div>
      </section>

      {compared.length >= 2 ? (
        <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 p-6">
            <div>
              <h2 className="text-lg font-bold">Side-by-Side Comparison</h2>
              <p className="text-sm text-[#64748B]">
                Detailed breakdown across experience, pricing, credentials, and scheduling
              </p>
            </div>
            <Link href={detailsHref} className="text-sm font-semibold text-[#C2410C] hover:text-[#9A3412]">
              Open detailed view →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <div className="grid border-t border-[#E2E8F0]" style={gridStyle(compared.length)}>
              <div className="bg-[#F8FAFC] px-5 py-4 text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                Providers
              </div>
              {compared.map((provider) => (
                <div key={provider.id} className="flex items-start gap-3 px-5 py-4">
                  <ProviderAvatar provider={provider} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{provider.name}</p>
                    <p className="truncate text-xs text-[#64748B]">{provider.category || provider.provider_type}</p>
                    {best.rating === provider.id && (
                      <span className="mt-1 inline-block">
                        <Tag>Top Pick</Tag>
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeProvider(provider.id)}
                    className="rounded-full p-1 text-[#94A3B8] hover:bg-slate-100 hover:text-[#0F172A]"
                    aria-label={`Remove ${provider.name}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            {groups.map((group, index) => (
              <ComparisonGroup
                key={group.title}
                index={index + 1}
                title={group.title}
                providers={compared}
                rows={group.rows}
              />
            ))}

            <div className="grid border-t border-[#E2E8F0]" style={gridStyle(compared.length)}>
              <div className="bg-[#F8FAFC] px-5 py-4 text-sm font-medium text-[#64748B]">Actions</div>
              {compared.map((provider) => (
                <div key={provider.id} className="flex flex-wrap gap-2 px-5 py-4">
                  <Link
                    href={`${detailsHref}#provider-${provider.id}`}
                    className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-[#EA580C]"
                  >
                    View Details
                  </Link>
                  <button
                    type="button"
                    onClick={() => setProfile(provider)}
                    className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-semibold hover:border-[#F97316] hover:text-[#C2410C]"
                  >
                    View Profile
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : (
        !compareLoading && (
          <div className="rounded-2xl border border-dashed border-[#FED7AA] bg-white p-6 text-center text-sm text-[#64748B]">
            Select at least 2 providers to see the side-by-side comparison.
          </div>
        )
      )}

      <ProviderPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        catalog={catalog}
        loading={catalogLoading}
        selectedIds={selectedIds}
        onAdd={addProvider}
        onRemove={removeProvider}
      />
      <ProviderProfileModal provider={profile} onClose={() => setProfile(null)} />
    </div>
  );
}
