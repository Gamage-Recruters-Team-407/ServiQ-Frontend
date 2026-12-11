"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Award, CalendarClock, Info, Printer, Share2, Star, Wallet } from "lucide-react";
import { useProviderComparison } from "@/components/compare/useProviderComparison";
import ProviderProfileModal from "@/components/compare/ProviderProfileModal";
import { AvailabilityBadge, NotListed, ProviderAvatar, Stars, Tag } from "@/components/compare/CompareUi";
import { BestPill, ComparisonGroup, gridStyle } from "@/components/compare/ComparisonTable";
import {
  COMPARE_PATH,
  DETAILS_PATH,
  PROVIDER_COLORS,
  bookingHref,
  emergencyLabel,
  findBest,
  firstName,
  inspectionFeeLabel,
  priceLabel,
  serviceAreaLabel,
  slotLabel,
  timeAgo,
  verificationLabel,
  withIds,
} from "@/components/compare/compareUtils";

const listed = (value) => (value === null || value === undefined || value === "Not listed" ? <NotListed /> : value);

function BookButton({ provider, className = "" }) {
  const href = bookingHref(provider);
  if (!href) {
    return (
      <span
        className={`block rounded-xl bg-slate-100 px-4 py-2.5 text-center text-sm font-semibold text-slate-400 ${className}`}
      >
        No bookable service yet
      </span>
    );
  }
  return (
    <Link
      href={href}
      className={`block rounded-xl bg-[#F97316] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[#EA580C] ${className}`}
    >
      Book {firstName(provider.name)}
    </Link>
  );
}

function ProfileButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="block w-full rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-center text-sm font-semibold hover:border-[#F97316] hover:text-[#C2410C]"
    >
      View Full Profile
    </button>
  );
}

function providerBadges(provider, best) {
  const badges = [{ label: verificationLabel(provider), tone: "green" }];
  if (provider.availability.status === "available_today") badges.push({ label: "Available Today", tone: "blue" });
  if (provider.availability.status === "limited") badges.push({ label: "Limited Slots", tone: "slate" });
  if (best.price === provider.id) badges.push({ label: "Best Budget", tone: "orange" });
  if (best.years === provider.id) badges.push({ label: "Most Experienced", tone: "orange" });
  return badges;
}

function SummaryTile({ icon: Icon, eyebrow, value, provider, description }) {
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
      <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-[#94A3B8]">
        <span className="rounded-lg bg-[#FFF7ED] p-1.5 text-[#F97316]">
          <Icon className="h-4 w-4" />
        </span>
        {eyebrow}
      </div>
      <p className="mt-3 text-2xl font-bold text-[#0F172A]">{value}</p>
      <p className="mt-1 text-sm font-semibold text-[#C2410C]">{provider}</p>
      <p className="mt-2 text-xs leading-relaxed text-[#64748B]">{description}</p>
    </div>
  );
}

function RecentFeedback({ provider }) {
  const [showAll, setShowAll] = useState(false);
  const reviews = provider.feedback.recent_reviews;
  if (!reviews.length) return <NotListed>No reviews yet</NotListed>;
  const visible = showAll ? reviews : reviews.slice(0, 1);

  return (
    <div className="space-y-2">
      {visible.map((review, index) => (
        <figure key={index} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#0F172A]">{review.customer}</span>
            <span className="text-[#94A3B8]">{timeAgo(review.submitted_at)}</span>
          </div>
          <Stars value={review.rating} size="h-3 w-3" />
          {review.text && <blockquote className="mt-1.5 text-xs italic text-[#475569]">“{review.text}”</blockquote>}
        </figure>
      ))}
      {reviews.length > 1 && (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="text-xs font-semibold text-[#C2410C] hover:text-[#9A3412]"
        >
          {showAll ? "Show less" : `View ${reviews.length - 1} more recent review${reviews.length > 2 ? "s" : ""} →`}
        </button>
      )}
    </div>
  );
}

export default function ComparisonDetails({ initialIds }) {
  const { selectedIds, compared, compareLoading, error } = useProviderComparison(initialIds, DETAILS_PATH);
  const [profile, setProfile] = useState(null);
  const [openSections, setOpenSections] = useState([true, true, true, true]);
  const [shareMessage, setShareMessage] = useState("");

  const best = findBest(compared);
  const byId = Object.fromEntries(compared.map((p) => [p.id, p]));
  const allOpen = openSections.every(Boolean);
  const compareHref = withIds(COMPARE_PATH, selectedIds);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Provider comparison", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareMessage("Link copied");
    } catch {
      setShareMessage("Could not share the link");
    }
    setTimeout(() => setShareMessage(""), 2500);
  };

  const sections = [
    {
      title: "Professional Information",
      rows: [
        { label: "Service Category", render: (p) => listed(p.categories.join(", ") || p.category) },
        {
          label: "Years of Experience",
          bestId: best.years,
          render: (p) => (
            <BestPill best={best.years === p.id} label="Most Experienced">
              {p.years} years
            </BestPill>
          ),
        },
        { label: "Service Area", render: (p) => listed(serviceAreaLabel(p.service_area)) },
        { label: "Verification Status", render: (p) => verificationLabel(p) },
        {
          label: "Services Offered",
          render: (p) =>
            p.services_offered.length ? (
              <ul className="list-disc space-y-0.5 pl-4">
                {p.services_offered.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            ) : (
              <NotListed>No active services yet</NotListed>
            ),
        },
      ],
    },
    {
      title: "Service Pricing & Fees",
      rows: [
        {
          label: "Starting Service Price",
          bestId: best.price,
          render: (p) => (
            <BestPill best={best.price === p.id} label="Best Value">
              {priceLabel(p.pricing)}
            </BestPill>
          ),
        },
        { label: "Pricing Basis", render: (p) => listed(p.pricing.pricing_basis) },
        { label: "Inspection / Visit Fee", render: (p) => listed(inspectionFeeLabel(p.pricing)) },
        { label: "Additional Charges", render: (p) => listed(p.pricing.additional_charges) },
      ],
    },
    {
      title: "Ratings & Customer Feedback",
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
        { label: "Verified Reviews", render: (p) => `${p.feedback.reviews} verified reviews` },
        { label: "Recent Customer Feedback", render: (p) => <RecentFeedback provider={p} /> },
      ],
    },
    {
      title: "Availability & Scheduling",
      rows: [
        { label: "Availability Status", render: (p) => <AvailabilityBadge availability={p.availability} /> },
        {
          label: "Next Available Slot",
          bestId: best.slot,
          render: (p) => (
            <BestPill best={best.slot === p.id} label="Fastest">
              {slotLabel(p.availability.next_slot)}
            </BestPill>
          ),
        },
        { label: "Emergency Call-outs", render: (p) => listed(emergencyLabel(p.availability.emergency_callouts)) },
      ],
    },
  ];

  if (!compareLoading && !compared.length) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-[#0F172A]">No providers selected</h1>
        <p className="mt-2 text-sm text-[#64748B]">{error || "Pick providers on the compare page first."}</p>
        <Link
          href={COMPARE_PATH}
          className="mt-5 inline-block rounded-xl bg-[#F97316] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#EA580C]"
        >
          Go to Compare Providers
        </Link>
      </div>
    );
  }

  const tiles = [
    best.price && {
      icon: Wallet,
      eyebrow: "LOWEST STARTING PRICE",
      value: priceLabel(byId[best.price].pricing),
      provider: byId[best.price].name,
      description: "Lowest listed starting rate. Final charges depend on the job scope.",
    },
    best.rating && {
      icon: Star,
      eyebrow: "CUSTOMER SATISFACTION",
      value: `${byId[best.rating].feedback.rating.toFixed(1)} / 5`,
      provider: `${byId[best.rating].name} · ${byId[best.rating].feedback.reviews} reviews`,
      description: "Highest average rating from published, verified customer reviews.",
    },
    best.years && {
      icon: Award,
      eyebrow: "SENIOR EXPERIENCE",
      value: `${byId[best.years].years} years`,
      provider: byId[best.years].name,
      description: "Most years of hands-on experience among the selected providers.",
    },
    best.slot && {
      icon: CalendarClock,
      eyebrow: "FASTEST AVAILABILITY",
      value: slotLabel(byId[best.slot].availability.next_slot),
      provider: byId[best.slot].name,
      description: "Earliest open slot based on the provider's published schedule.",
    },
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-7xl space-y-6 text-[#0F172A]">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold">Provider Comparison Details</h1>
          <Tag>{selectedIds.length} Selected</Tag>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Link
            href={compareHref}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold hover:border-[#F97316] hover:text-[#C2410C]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Comparison
          </Link>
          <button
            type="button"
            onClick={share}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold hover:border-[#F97316] hover:text-[#C2410C]"
          >
            <Share2 className="h-4 w-4" /> {shareMessage || "Share"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold hover:border-[#F97316] hover:text-[#C2410C]"
          >
            <Printer className="h-4 w-4" /> Print
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <section className="grid gap-5 md:grid-cols-3">
        {compared.map((provider) => (
          <article
            key={provider.id}
            id={`provider-${provider.id}`}
            className={`relative flex scroll-mt-24 flex-col rounded-2xl border bg-white p-5 ${
              best.rating === provider.id ? "border-2 border-[#F97316]" : "border-[#E2E8F0]"
            }`}
          >
            {best.rating === provider.id && (
              <span className="absolute -top-3 left-5 rounded-full bg-[#F97316] px-3 py-1 text-[11px] font-bold tracking-wide text-white">
                TOP RATED MATCH
              </span>
            )}
            <div className="flex items-center gap-3">
              <ProviderAvatar provider={provider} size={56} showVerified />
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold">{provider.name}</h2>
                <p className="truncate text-sm text-[#64748B]">
                  {[provider.category, provider.city].filter(Boolean).join(" · ") || provider.provider_type}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 text-sm">
              <Stars value={provider.feedback.rating} />
              <span className="font-semibold">{provider.feedback.rating.toFixed(1)}</span>
              <span className="text-[#64748B]">({provider.feedback.reviews} verified reviews)</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {providerBadges(provider, best).map((badge) => (
                <Tag key={badge.label} tone={badge.tone}>
                  {badge.label}
                </Tag>
              ))}
            </div>
            <div className="mt-4 flex-1 rounded-xl bg-[#F8FAFC] px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#94A3B8]">Starting Rate</p>
              <p className="text-xl font-bold">{priceLabel(provider.pricing)}</p>
            </div>
            <div className="mt-4 space-y-2 print:hidden">
              <BookButton provider={provider} />
              <ProfileButton onClick={() => setProfile(provider)} />
            </div>
          </article>
        ))}
        {compareLoading &&
          selectedIds.slice(compared.length).map((id) => (
            <div key={id} className="min-h-[300px] animate-pulse rounded-2xl border border-[#E2E8F0] bg-slate-50" />
          ))}
      </section>

      {tiles.length > 0 && (
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Quick Comparison Summary</h2>
              <p className="text-sm text-[#64748B]">
                Objective factual highlights from listed prices, verified reviews and published schedules.
              </p>
            </div>
            <Tag tone="slate">UNBIASED METRICS</Tag>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tiles.map((tile) => (
              <SummaryTile key={tile.eyebrow} {...tile} />
            ))}
          </div>
        </section>
      )}

      {compared.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 p-6">
            <div>
              <h2 className="text-lg font-bold">Detailed Provider Comparison</h2>
              <p className="text-sm text-[#64748B]">Every listed detail, section by section.</p>
            </div>
            <button
              type="button"
              onClick={() => setOpenSections(sections.map(() => !allOpen))}
              className="text-sm font-semibold text-[#C2410C] hover:text-[#9A3412] print:hidden"
            >
              {allOpen ? "Collapse All Sections" : "Expand All Sections"}
            </button>
          </div>
          <div className="overflow-x-auto">
            <div className="grid border-t border-[#E2E8F0]" style={gridStyle(compared.length)}>
              <div className="bg-[#F8FAFC] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                Criteria
              </div>
              {compared.map((provider, index) => (
                <div key={provider.id} className="flex items-center gap-2 px-5 py-3 text-sm font-bold">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: PROVIDER_COLORS[index] }} />
                  <span className="truncate">{provider.name}</span>
                </div>
              ))}
            </div>
            {sections.map((section, index) => (
              <ComparisonGroup
                key={section.title}
                index={index + 1}
                title={section.title}
                providers={compared}
                rows={section.rows}
                collapsible
                open={openSections[index]}
                onToggle={() => setOpenSections((open) => open.map((value, i) => (i === index ? !value : value)))}
              />
            ))}
          </div>
        </section>
      )}

      <div className="flex gap-3 rounded-2xl border border-[#FED7AA] bg-[#FFF7ED] p-4 text-sm text-[#9A3412]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Final service charges may vary based on the actual scope of work, materials and site conditions. Confirm the
          final quote with the provider before work begins.
        </p>
      </div>

      {compared.length > 0 && (
        <section className="rounded-2xl bg-[#0F172A] p-6 text-white print:hidden">
          <p className="text-xs font-bold tracking-wider text-[#FDBA74]">FINAL STEP</p>
          <h2 className="mt-1 text-xl font-bold">Ready to Choose Your Provider?</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {compared.map((provider) => (
              <div key={provider.id} className="flex flex-col rounded-2xl bg-white p-5 text-[#0F172A]">
                <div className="flex items-center gap-3">
                  <ProviderAvatar provider={provider} size={40} />
                  <div className="min-w-0">
                    <p className="truncate font-bold">{provider.name}</p>
                    <p className="flex items-center gap-1 text-xs text-[#64748B]">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {provider.feedback.rating.toFixed(1)} ({provider.feedback.reviews})
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-sm">
                    From <span className="font-bold">{priceLabel(provider.pricing)}</span>
                  </span>
                  {best.price === provider.id && <Tag>Best Value</Tag>}
                  {best.rating === provider.id && <Tag tone="green">Top Rated</Tag>}
                </div>
                <p className="mt-1 flex-1 text-xs text-[#64748B]">
                  Next slot: {slotLabel(provider.availability.next_slot)}
                </p>
                <div className="mt-4 space-y-2">
                  <BookButton provider={provider} />
                  <ProfileButton onClick={() => setProfile(provider)} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <ProviderProfileModal provider={profile} onClose={() => setProfile(null)} />
    </div>
  );
}
