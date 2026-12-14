"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { serviceService } from "@/services/serviceService";
import { COMPARE_PATH, MAX_COMPARE, withIds } from "@/components/compare/compareUtils";

function priceText(pricing) {
  if (pricing?.starting_price === null || pricing?.starting_price === undefined) return "Price on request";
  const amount = Number(pricing.starting_price).toLocaleString("en-LK");
  return `${pricing.currency || "LKR"} ${amount}${pricing.unit === "hour" ? "/hr" : ""}`;
}

function availabilityText(availability) {
  return availability?.label || "Availability not listed";
}

function ProviderColumn({ provider, index, onRemove }) {
  return (
    <article className="min-w-[220px] flex-1 rounded-2xl border border-[#E2E8F0] bg-white p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[#64748B]">Provider {index + 1}</p>
        <button type="button" onClick={() => onRemove(provider.id)} className="text-xs font-semibold text-[#64748B] underline hover:text-[#EA580C]">
          Remove
        </button>
      </div>
      <h2 className="mt-2 text-lg font-extrabold">{provider.name}</h2>
      <p className="mt-1 text-xs text-[#64748B]">
        {[provider.category, provider.city].filter(Boolean).join(" · ") || provider.provider_type}
      </p>
      <div className="mt-3 flex items-center gap-1 text-sm">
        <span className="text-amber-500" aria-hidden="true">★</span>
        <span className="font-bold">{Number(provider.feedback?.rating || 0).toFixed(1)}</span>
        <span className="text-xs text-[#64748B]">({provider.feedback?.reviews || 0} reviews)</span>
      </div>
      <p className="mt-3 text-xs text-[#64748B]">Starting price</p>
      <p className="text-lg font-extrabold text-[#EA580C]">{priceText(provider.pricing)}</p>
      <span className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
        provider.verified ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-600"
      }`}>
        {provider.verified ? "Verified" : "Not verified"}
      </span>
    </article>
  );
}

export default function CompareProviders({ initialIds }) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState(initialIds);
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(initialIds.length > 0);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  const selectedKey = selectedIds.join(",");

  useEffect(() => {
    const ids = selectedKey ? selectedKey.split(",") : [];
    if (!ids.length) {
      return undefined;
    }

    let active = true;
    serviceService.compareProviders(ids)
      .then((response) => {
        if (!active) return;
        const data = response?.data || {};
        const list = Array.isArray(data.providers) ? data.providers : [];
        setProviders(list);
        const missing = new Set((data.missing_ids || []).map(String));
        if (missing.size) {
          const validIds = ids.filter((id) => !missing.has(id));
          setSelectedIds(validIds);
          router.replace(withIds(COMPARE_PATH, validIds), { scroll: false });
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError?.message || "Unable to compare providers.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedKey, retryCount, router]);

  const comparisonRows = useMemo(() => [
    { label: "Service categories", value: (provider) => provider.categories?.join(", ") || provider.category || "Not listed" },
    { label: "Experience", value: (provider) => `${provider.years ?? 0} years` },
    { label: "Verification", value: (provider) => provider.verified ? "Verified" : "Not verified" },
    { label: "Starting price", value: (provider) => priceText(provider.pricing) },
    { label: "Pricing basis", value: (provider) => provider.pricing?.pricing_basis || "Not listed" },
    { label: "Inspection fee", value: (provider) => provider.pricing?.inspection_fee === null ? provider.pricing?.inspection_fee_note || "Not listed" : `${provider.pricing.currency || "LKR"} ${Number(provider.pricing.inspection_fee).toLocaleString("en-LK")}` },
    { label: "Rating", value: (provider) => provider.feedback?.reviews ? `${Number(provider.feedback.rating || 0).toFixed(1)} / 5` : "No ratings yet" },
    { label: "Reviews", value: (provider) => `${provider.feedback?.reviews || 0} reviews` },
    { label: "Repeat hire rate", value: (provider) => provider.feedback?.repeat_hire_rate === null ? "Not listed" : `${provider.feedback?.repeat_hire_rate}%` },
    { label: "Location", value: (provider) => provider.city || "Not listed" },
    { label: "Service area", value: (provider) => [...(provider.service_area?.areas || []), ...(provider.service_area?.cities || [])].join(", ") || "Not listed" },
    { label: "Availability", value: (provider) => availabilityText(provider.availability) },
    { label: "Services offered", value: (provider) => provider.services_offered?.join(", ") || "No active services listed" }
  ], []);

  function removeProvider(id) {
    const nextIds = selectedIds.filter((item) => item !== id);
    setSelectedIds(nextIds);
    setProviders((current) => current.filter((provider) => provider.id !== id));
    setLoading(nextIds.length > 0);
    setError("");
    router.replace(withIds(COMPARE_PATH, nextIds), { scroll: false });
  }

  function retry() {
    setError("");
    setLoading(true);
    setRetryCount((count) => count + 1);
  }

  return (
    <section className="mx-auto max-w-7xl space-y-6 text-[#0F172A]">
      <nav className="text-sm text-[#64748B]" aria-label="Breadcrumb">
        <Link href="/customer/providerlist" className="font-semibold hover:text-[#EA580C]">Find Providers</Link>
        <span className="mx-2">/</span>
        <span className="font-semibold text-[#0F172A]">Compare Providers</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#EA580C]">Provider comparison</p>
          <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Compare providers</h1>
          <p className="mt-2 text-sm text-[#64748B]">Compare actual profile, service, pricing, feedback, and availability data.</p>
        </div>
        <Link href="/customer/providerlist" className="rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-4 py-2 text-sm font-bold text-[#C2410C] hover:bg-orange-100">
          Back to providers
        </Link>
      </header>

      {!selectedIds.length ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
          <h2 className="text-lg font-bold">Select at least one provider</h2>
          <p className="mt-2 text-sm text-[#64748B]">Choose up to {MAX_COMPARE} providers from the provider listing.</p>
          <Link href="/customer/providerlist" className="mt-4 inline-flex rounded-lg bg-[#F97316] px-4 py-2 text-sm font-bold text-white hover:bg-[#EA580C]">Browse providers</Link>
        </div>
      ) : loading ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center" role="status">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#FFEDD5] border-t-[#F97316]" />
          <p className="mt-3 text-sm text-[#64748B]">Loading provider comparison...</p>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
          <h2 className="text-lg font-bold">Comparison could not be loaded</h2>
          <p className="mt-2 text-sm text-red-700">{error}</p>
          <button type="button" onClick={retry} className="mt-4 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-bold text-white hover:bg-[#EA580C]">Retry</button>
        </div>
      ) : providers.length ? (
        <>
          {providers.length < 2 && (
            <p className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4 text-sm text-[#9A3412]">
              Select at least two providers for a side-by-side comparison. You can compare up to {MAX_COMPARE}.
            </p>
          )}
          <div className="flex flex-col gap-3 sm:flex-row">
            {providers.map((provider, index) => (
              <ProviderColumn key={provider.id} provider={provider} index={index} onRemove={removeProvider} />
            ))}
          </div>
          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="bg-[#F8FAFC]">
                  <th scope="col" className="w-52 px-5 py-4 text-xs font-bold uppercase tracking-wide text-[#64748B]">Comparison</th>
                  {providers.map((provider) => <th scope="col" key={provider.id} className="px-5 py-4 text-sm font-bold">{provider.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row) => (
                  <tr key={row.label} className="border-t border-[#E2E8F0]">
                    <th scope="row" className="bg-[#F8FAFC] px-5 py-4 text-sm font-medium text-[#64748B]">{row.label}</th>
                    {providers.map((provider) => <td key={provider.id} className="px-5 py-4 text-sm">{row.value(provider)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {providers.some((provider) => provider.feedback?.recent_reviews?.length) && (
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <h2 className="text-lg font-extrabold">Recent feedback</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {providers.map((provider) => provider.feedback?.recent_reviews?.length ? (
                  <article key={provider.id}>
                    <h3 className="text-sm font-bold">{provider.name}</h3>
                    {provider.feedback.recent_reviews.map((review, index) => (
                      <p key={`${provider.id}-${review.submitted_at || index}`} className="mt-2 text-sm text-[#64748B]">
                        <span className="font-semibold text-[#0F172A]">{review.customer}</span>
                        {" · "}★ {review.rating}
                        {review.text ? ` — ${review.text}` : ""}
                      </p>
                    ))}
                  </article>
                ) : null)}
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center">
          <h2 className="text-lg font-bold">No eligible providers found</h2>
          <p className="mt-2 text-sm text-[#64748B]">The selected providers may no longer be active or verified.</p>
          <Link href="/customer/providerlist" className="mt-4 inline-flex rounded-lg bg-[#F97316] px-4 py-2 text-sm font-bold text-white hover:bg-[#EA580C]">Choose other providers</Link>
        </div>
      )}
    </section>
  );
}
