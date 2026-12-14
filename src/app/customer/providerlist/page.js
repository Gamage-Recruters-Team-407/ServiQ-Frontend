"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getCustomerProviderList } from "@/services/publicProviderService";
import { assetUrl } from "@/services/providerService";

const MAX_COMPARE = 3;

function StarRating({ value = 0, count = 0 }) {
  const rating = Number(value) || 0;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
      <span className="text-amber-500" aria-hidden="true">★</span>
      <span className="font-bold text-[#0F172A]">{rating.toFixed(1)}</span>
      <span>({count} reviews)</span>
    </span>
  );
}

export default function CustomerProvidersPage() {
  const router = useRouter();
  const [providers, setProviders] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("rating");
  const [notice, setNotice] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    let active = true;
    getCustomerProviderList()
      .then((response) => {
        if (!active) return;
        if (response?.success === false) {
          setError(response.message || "Unable to load providers.");
          return;
        }
        setProviders(Array.isArray(response?.data) ? response.data : []);
      })
      .catch((loadError) => {
        if (active) setError(loadError?.message || "Unable to load providers. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadVersion]);

  const categories = useMemo(() => {
    const names = new Set();
    providers.forEach((provider) => {
      (provider.service_categories || []).forEach((item) => {
        if (item.name) names.add(item.name);
      });
    });
    return ["All", ...names];
  }, [providers]);

  const visibleProviders = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    const filtered = providers.filter((provider) => {
      const categoriesForProvider = provider.service_categories || [];
      const matchesCategory = category === "All" || categoriesForProvider.some((item) => item.name === category);
      const searchText = [
        provider.name,
        provider.provider_type,
        ...(categoriesForProvider.map((item) => item.name)),
        ...(provider.coverage_areas?.cities || []),
        ...(provider.coverage_areas?.regions || []),
        ...(provider.coverage_areas?.areas || [])
      ].join(" ").toLowerCase();
      return matchesCategory && (!keyword || searchText.includes(keyword));
    });

    return filtered.sort((a, b) => {
      if (sort === "experience") return (b.experience?.years || 0) - (a.experience?.years || 0);
      if (sort === "reviews") return (b.rating_count || 0) - (a.rating_count || 0);
      return Number(b.rating_average || 0) - Number(a.rating_average || 0);
    });
  }, [providers, query, category, sort]);

  const toggleComparison = useCallback((providerId) => {
    setNotice("");
    if (selectedIds.includes(providerId)) {
      setSelectedIds((current) => current.filter((id) => id !== providerId));
    } else if (selectedIds.length >= MAX_COMPARE) {
      setNotice(`You can compare up to ${MAX_COMPARE} providers. Remove one to add another.`);
    } else {
      setSelectedIds((current) => current.includes(providerId) ? current : [...current, providerId]);
    }
  }, [selectedIds]);

  const clearSelection = () => {
    setSelectedIds([]);
    setNotice("");
  };

  const startComparison = () => {
    if (selectedIds.length < 2) return;
    router.push(`/customer/compare?ids=${encodeURIComponent(selectedIds.join(","))}`);
  };

  const retry = () => {
    setLoading(true);
    setError("");
    setReloadVersion((version) => version + 1);
  };

  const providerNameById = new Map(providers.map((provider) => [String(provider.provider_id), provider.name]));

  return (
    <section className={`mx-auto max-w-7xl text-[#0F172A] ${selectedIds.length ? "pb-32" : "pb-8"}`}>
      <header className="mb-6">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#EA580C]">ServiQ Marketplace</p>
        <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Find a Provider</h1>
        <p className="mt-2 text-sm text-[#64748B]">Browse verified providers and compare up to three side by side.</p>
      </header>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row">
          <label className="flex-1">
            <span className="sr-only">Search providers</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name, service, or location"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm outline-none focus:border-[#F97316]"
            />
          </label>
          <label className="md:w-56">
            <span className="sr-only">Sort providers</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              className="w-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm outline-none focus:border-[#F97316]"
            >
              <option value="rating">Top rated</option>
              <option value="reviews">Most reviewed</option>
              <option value="experience">Most experienced</option>
            </select>
          </label>
        </div>
        {categories.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {categories.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setCategory(name)}
                aria-pressed={category === name}
                className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold ${
                  category === name
                    ? "border-[#F97316] bg-[#F97316] text-white"
                    : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#F97316]"
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </div>

      {notice && (
        <p role="status" className="mt-4 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-4 py-3 text-sm font-medium text-[#9A3412]">
          {notice}
        </p>
      )}

      {loading ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading providers">
          {[0, 1, 2].map((item) => <div key={item} className="h-72 animate-pulse rounded-2xl bg-white shadow-sm" />)}
        </div>
      ) : error ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
          <h2 className="text-lg font-bold">Unable to load providers</h2>
          <p className="mt-2 text-sm text-red-700">{error}</p>
          <button type="button" onClick={retry} className="mt-4 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-bold text-white hover:bg-[#EA580C]">
            Try again
          </button>
        </div>
      ) : (
        <>
          <p className="mb-4 mt-6 text-sm text-[#64748B]">
            Showing <span className="font-bold text-[#0F172A]">{visibleProviders.length}</span> of {providers.length} providers
          </p>
          {visibleProviders.length ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleProviders.map((provider) => {
                const id = String(provider.provider_id);
                const selected = selectedIds.includes(id);
                const image = assetUrl(provider.profile_image) || "/images/default-avatar.svg";
                const coverage = [
                  ...(provider.coverage_areas?.areas || []),
                  ...(provider.coverage_areas?.cities || [])
                ].filter(Boolean);

                return (
                  <article key={id} className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition ${
                    selected ? "border-[#F97316] ring-2 ring-[#F97316]/15" : "border-[#E2E8F0] hover:border-[#FDBA74] hover:shadow-md"
                  }`}>
                    <div className="flex items-start gap-4">
                      <Image
                        src={image}
                        alt={provider.name || "Provider"}
                        width={64}
                        height={64}
                        unoptimized
                        className="h-16 w-16 shrink-0 rounded-full border-2 border-[#FFF7ED] bg-[#F8FAFC] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h2 className="break-words text-lg font-extrabold">{provider.name}</h2>
                          <span className="rounded-full bg-green-50 px-2 py-1 text-[10px] font-bold text-green-700">Verified</span>
                        </div>
                        <p className="mt-1 text-xs capitalize text-[#64748B]">{provider.provider_type}</p>
                        <div className="mt-2"><StarRating value={provider.rating_average} count={provider.rating_count} /></div>
                      </div>
                    </div>

                    <div className="mt-5">
                      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#64748B]">Services offered</p>
                      <div className="flex flex-wrap gap-2">
                        {(provider.service_categories || []).length ? provider.service_categories.slice(0, 6).map((item) => (
                          <span key={item.id} className="rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-3 py-1 text-xs font-semibold text-[#9A3412]">{item.name}</span>
                        )) : <span className="text-sm text-[#64748B]">No active services listed</span>}
                      </div>
                    </div>

                    <p className="mt-4 line-clamp-2 min-h-10 text-xs leading-5 text-[#64748B]">
                      {provider.experience?.bio || "No description provided."}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#475569]">
                      <span>{provider.experience?.years || 0} years experience</span>
                      {provider.phone_number && <a className="font-semibold hover:text-[#EA580C]" href={`tel:${provider.phone_number.replace(/[^\d+]/g, "")}`}>Call provider</a>}
                    </div>

                    <p className="mt-3 rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs text-[#475569]">
                      Coverage: {coverage.length ? [...new Set(coverage)].join(", ") : "Not provided"}
                    </p>

                    <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleComparison(id)}
                        className={`rounded-lg px-3 py-2.5 text-xs font-bold transition ${
                          selected
                            ? "border border-[#FDBA74] bg-[#FFF7ED] text-[#C2410C] hover:bg-orange-100"
                            : "bg-[#F97316] text-white hover:bg-[#EA580C]"
                        }`}
                      >
                        {selected ? "Remove from Compare" : "Add to Compare"}
                      </button>
                      <Link
                        href={`/customer/availability?providerId=${encodeURIComponent(provider.user_id)}`}
                        className="rounded-lg border border-[#E2E8F0] px-3 py-2.5 text-center text-xs font-bold text-[#475569] hover:border-[#F97316] hover:text-[#EA580C]"
                      >
                        Check Availability
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
              <h2 className="text-lg font-bold">{providers.length ? "No matching providers" : "No providers available"}</h2>
              <p className="mt-2 text-sm text-[#64748B]">
                {providers.length ? "Try another search or category." : "Verified providers will appear here when available."}
              </p>
            </div>
          )}
        </>
      )}

      {selectedIds.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#FED7AA] bg-white/95 p-3 shadow-[0_-8px_24px_rgba(15,23,42,0.12)] backdrop-blur sm:p-4">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0F172A]">
                {selectedIds.length} of {MAX_COMPARE} providers selected
              </p>
              <div className="mt-1 flex flex-wrap gap-2">
                {selectedIds.map((id) => (
                  <button key={id} type="button" onClick={() => toggleComparison(id)} className="max-w-48 truncate rounded-full bg-[#FFF7ED] px-3 py-1 text-xs font-semibold text-[#9A3412]" aria-label={`Remove ${providerNameById.get(id) || "provider"} from comparison`}>
                    {providerNameById.get(id) || "Provider"} ×
                  </button>
                ))}
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={clearSelection} className="rounded-lg border border-[#E2E8F0] px-4 py-2.5 text-xs font-bold text-[#64748B] hover:border-[#F97316] hover:text-[#EA580C]">
                Clear Selection
              </button>
              <button type="button" onClick={startComparison} disabled={selectedIds.length < 2} className="rounded-lg bg-[#F97316] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:bg-slate-300">
                Compare Providers
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
