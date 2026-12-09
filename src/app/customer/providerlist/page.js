"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getCustomerProviderList } from "@/services/publicProviderService";

export default function CustomerProvidersPage() {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("rating");

  useEffect(() => {
    fetchProviders();
  }, []);

  const fetchProviders = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getCustomerProviderList();

      if (response.success) {
        setProviders(response.data || []);
      } else {
        setError(response.message || "Unable to load providers");
      }
    } catch (err) {
      console.error("Provider loading error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load providers. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const categories = useMemo(() => {
    const names = new Set();
    providers.forEach((p) =>
      (p.service_categories || []).forEach((c) => names.add(c.name))
    );
    return ["All", ...names];
  }, [providers]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = providers.filter((p) => {
      const matchesCategory =
        category === "All" ||
        (p.service_categories || []).some((c) => c.name === category);

      const haystack = [
        p.name,
        p.provider_type,
        ...(p.service_categories || []).map((c) => c.name),
        ...(p.coverage_areas?.cities || []),
        ...(p.coverage_areas?.areas || []),
      ]
        .join(" ")
        .toLowerCase();

      return matchesCategory && (!q || haystack.includes(q));
    });

    return list.sort((a, b) => {
      if (sort === "experience")
        return (b.experience?.years || 0) - (a.experience?.years || 0);
      if (sort === "reviews")
        return (b.rating_count || 0) - (a.rating_count || 0);
      return Number(b.rating_average || 0) - Number(a.rating_average || 0);
    });
  }, [providers, query, category, sort]);

  /* ---------- Error ---------- */
  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f1f4f7] px-4">
        <div className="w-full max-w-md rounded-3xl border border-[#e1e6ec] bg-white p-10 text-center shadow-xl shadow-slate-300/30">
          <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-red-50 text-red-500">
            <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v5M12 16.5v.01" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-[#27313c]">Something went wrong</h2>
          <p className="mt-2 text-sm text-[#708090]">{error}</p>
          <button
            onClick={fetchProviders}
            className="mt-6 rounded-xl bg-[#b45605] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#e7730b]/25 transition hover:bg-[#e7730b]"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
  <div>
      {/* ---------- Hero ---------- */}
     

      {/* ---------- Search / filter bar ---------- */}
      <div>
        <div >
          <div className="flex flex-col gap-3 md:flex-row">
            <label className="relative flex-1">
              <span className="sr-only">Search providers</span>
              <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#708090]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, service, or city"
                className="w-full rounded-2xl border border-[#e1e6ec] bg-[#f1f4f7] py-3.5 pl-12 pr-4 text-sm outline-none transition placeholder:text-[#708090]/70 focus:border-[#e7730b] focus:bg-white focus:ring-4 focus:ring-[#fa7814]/15"
              />
            </label>

            <label className="md:w-56">
              <span className="sr-only">Sort providers</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="w-full rounded-2xl border border-[#e1e6ec] bg-white px-4 py-3.5 text-sm font-medium outline-none transition focus:border-[#e7730b] focus:ring-4 focus:ring-[#fa7814]/15"
              >
                <option value="rating">Top rated</option>
                <option value="reviews">Most reviewed</option>
                <option value="experience">Most experienced</option>
              </select>
            </label>
          </div>

          {categories.length > 1 && (
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
              {categories.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setCategory(name)}
                  aria-pressed={category === name}
                  className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                    category === name
                      ? "border-[#e7730b] bg-[#e7730b] text-white shadow-md shadow-[#e7730b]/25"
                      : "border-[#e1e6ec] bg-white text-[#708090] hover:border-[#e7730b] hover:text-[#b45605]"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ---------- Results ---------- */}
      <main className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-8">
        {!loading && (
          <p className="mb-6 text-sm text-[#708090]">
            Showing{" "}
            <span className="font-bold text-[#27313c]">{visible.length}</span>{" "}
            of {providers.length} providers
          </p>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="animate-pulse overflow-hidden rounded-3xl border border-[#e1e6ec] bg-white">
                <div className="h-20 bg-[#e1e6ec]" />
                <div className="space-y-3 p-4">
                  <div className="-mt-12 h-16 w-16 rounded-full border-4 border-white bg-[#cfd6de]" />
                  <div className="h-4 w-1/2 rounded bg-[#e1e6ec]" />
                  <div className="h-3 w-1/3 rounded bg-[#e1e6ec]" />
                  <div className="h-3 w-full rounded bg-[#e1e6ec]" />
                  <div className="h-3 w-4/5 rounded bg-[#e1e6ec]" />
                  <div className="h-11 rounded-xl bg-[#e1e6ec]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && visible.length === 0 && (
          <div className="rounded-3xl border border-dashed border-[#cfd6de] bg-white p-14 text-center">
            <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-[#fff3e8] text-[#e7730b]">
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </div>
            <h2 className="text-xl font-bold">
              {providers.length === 0 ? "No Providers Available" : "No matching providers"}
            </h2>
            <p className="mt-2 text-sm text-[#708090]">
              {providers.length === 0
                ? "There are currently no verified providers available."
                : "Try a different search or clear the filters."}
            </p>
            {providers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setCategory("All");
                }}
                className="mt-6 rounded-xl border border-[#e7730b] bg-[#fff3e8] px-5 py-2.5 text-sm font-semibold text-[#b45605] transition hover:bg-[#b45605] hover:text-white"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {/* Provider cards */}
        {!loading && visible.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visible.map((provider) => {
              const cities = provider.coverage_areas?.cities || [];
              const regions = provider.coverage_areas?.regions || [];
              const areas = provider.coverage_areas?.areas || [];
              const places = [...cities, ...areas, ...regions];
              const rating = Number(provider.rating_average || 0);

              return (
                <article
                  key={provider.provider_id}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-[#e1e6ec] bg-white shadow-sm transition duration-300 hover:-translate-y-1.5 hover:border-[#fa7814]/50 hover:shadow-2xl hover:shadow-[#e7730b]/15"
                >
                  {/* Cover */}
                  <div className="relative h-20 bg-gradient-to-r from-[#708090] to-[#8d9bab]">
                    <div className="absolute -right-6 -top-10 h-32 w-32 rounded-full bg-white/10" />
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#27313c] shadow">
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#fa7814]" fill="currentColor">
                        <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9Z" />
                      </svg>
                      {rating.toFixed(1)}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col px-4 pb-4">
                    {/* Avatar + identity */}
                    <div className="-mt-9 flex items-end gap-3">
                      <img
                        src={provider.profile_image || "/images/default-avatar.svg"}
                        alt={provider.name}
                        className="relative z-10 h-16 w-16 shrink-0 rounded-full border-4 border-white bg-[#f1f4f7] object-cover shadow-lg"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "/images/default-avatar.svg";
                        }}
                      />
                      <div className="min-w-0 pb-1">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#fff3e8] px-2 py-0.5 text-[10px] font-bold text-[#b45605]">
                          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <path d="m5 12 5 5 9-10" />
                          </svg>
                          Verified
                        </span>
                      </div>
                    </div>

                    <h2 className="mt-2 truncate text-lg font-extrabold tracking-tight">
                      {provider.name}
                    </h2>
                    <p className="text-sm font-semibold capitalize text-[#e7730b]">
                      {provider.provider_type}
                    </p>

                    {/* Stats */}
                    <div className="mt-3 grid grid-cols-2 divide-x divide-[#e1e6ec] rounded-2xl bg-[#f1f4f7] py-2 text-center">
                      <div>
                        <p className="text-base font-bold">{provider.experience?.years || 0}</p>
                        <p className="text-[11px] font-medium text-[#708090]">Years experience</p>
                      </div>
                      <div>
                        <p className="text-base font-bold">{provider.rating_count || 0}</p>
                        <p className="text-[11px] font-medium text-[#708090]">Reviews</p>
                      </div>
                    </div>

                    {/* Bio */}
                    <p className="mt-3 line-clamp-2 text-xs leading-5 text-[#5b6875]">
                      {provider.experience?.bio || "No description available."}
                    </p>

                    {/* Categories */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {provider.service_categories?.length > 0 ? (
                        provider.service_categories.slice(0, 4).map((c) => (
                          <span
                            key={c.id}
                            className="rounded-full border border-[#e1e6ec] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#27313c] transition group-hover:border-[#fa7814]/40 group-hover:bg-[#fff3e8]"
                          >
                            {c.name}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-[#708090]/70">No categories provided</span>
                      )}
                      {provider.service_categories?.length > 4 && (
                        <span className="rounded-full bg-[#f1f4f7] px-2.5 py-0.5 text-[11px] font-semibold text-[#708090]">
                          +{provider.service_categories.length - 4}
                        </span>
                      )}
                    </div>

                    {/* Coverage */}
                    <div className="mt-3 flex items-start gap-2 rounded-2xl border border-[#e1e6ec] p-2.5">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#fff3e8] text-[#e7730b]">
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z" />
                          <circle cx="12" cy="10" r="2.5" />
                        </svg>
                      </span>
                      <div className="min-w-0 text-xs">
                        <p className="font-semibold">
                          {places.length > 0
                            ? places.slice(0, 3).join(", ")
                            : "Coverage not provided"}
                          {places.length > 3 && (
                            <span className="font-medium text-[#708090]"> +{places.length - 3} more</span>
                          )}
                        </p>
                        <p className="text-[11px] text-[#708090]">
                          Service radius {provider.coverage_areas?.radius_km || 25} km
                        </p>
                      </div>
                    </div>

                    {/* CTA */}
                    <Link
                      href={`/customer/availability/${provider.user_id}`}
                      className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-[#b45605] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-[#e7730b]/25 transition hover:bg-[#e7730b]"
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="5" width="18" height="16" rx="3" />
                        <path d="M8 3v4M16 3v4M3 10h18" />
                      </svg>
                      Check Availability
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}