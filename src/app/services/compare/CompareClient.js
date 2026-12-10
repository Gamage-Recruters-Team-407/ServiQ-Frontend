"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { serviceService } from "@/services/serviceService";

const MAX_COMPARE = 3;

function money(value) {
  if (value == null || value === "" || Number.isNaN(Number(value))) {
    return "Not listed";
  }
  return `LKR ${Number(value).toLocaleString("en-LK")}`;
}

function parseIds(searchParams) {
  const raw = searchParams.get("ids");
  if (!raw) return [];
  return raw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
    .slice(0, MAX_COMPARE);
}

function mapCatalogProvider(provider) {
  const skills = Array.isArray(provider.experience?.skills)
    ? provider.experience.skills.join(", ")
    : "";

  return {
    id: String(provider.provider_id),
    name: provider.name || "Provider",
    service: provider.service_categories?.[0]?.name || "Service not listed",
    city: provider.coverage_areas?.cities?.[0] || "Not listed",
    years: provider.experience?.years ?? 0,
    rating: provider.rating_average ?? 0,
    reviews: provider.rating_count ?? 0,
    price: null,
    unit: null,
    verified: true,
    available: true,
    skills: skills || null,
  };
}

const ROWS = [
  { key: "service", label: "Service" },
  { key: "price", label: "Starting price" },
  { key: "rating", label: "Rating" },
  { key: "experience", label: "Experience" },
  { key: "availability", label: "Availability" },
  { key: "location", label: "Location" },
  { key: "verified", label: "Verification" },
  { key: "skills", label: "Skills" },
];

export default function CompareClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialIds = useMemo(() => parseIds(searchParams), [searchParams]);

  const [selectedIds, setSelectedIds] = useState(initialIds);
  const [catalog, setCatalog] = useState([]);
  const [compared, setCompared] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [compareLoading, setCompareLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);

  useEffect(() => {
    setSelectedIds(initialIds);
  }, [initialIds]);

  useEffect(() => {
    const next = selectedIds.join(",");
    const current = searchParams.get("ids") || "";
    if (next === current) return;
    router.replace(next ? `/services/compare?ids=${next}` : "/services/compare");
  }, [selectedIds, router, searchParams]);

  useEffect(() => {
    let cancelled = false;

    async function loadCatalog() {
      setCatalogLoading(true);
      try {
        const response = await serviceService.getPublicProviders();
        const list = response?.data || response?.providers || [];
        const mapped = Array.isArray(list) ? list.map(mapCatalogProvider) : [];
        if (!cancelled) {
          setCatalog(mapped);
          // Drop selected ids that are not in the live catalog (old URL leftovers).
          const validIds = new Set(mapped.map((p) => p.id));
          setSelectedIds((prev) => prev.filter((id) => validIds.has(String(id))));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Could not load providers.");
          setCatalog([]);
        }
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    }

    loadCatalog();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadComparedProviders() {
      if (!selectedIds.length) {
        setCompared([]);
        setNeedsLogin(false);
        setCompareLoading(false);
        return;
      }

      setCompareLoading(true);
      setNeedsLogin(false);

      try {
        const response = await serviceService.compareProviders(selectedIds);
        const list = response?.data?.providers || response?.providers || [];
        if (!cancelled) {
          setCompared(Array.isArray(list) ? list : []);
          setError("");
        }
      } catch (err) {
        if (cancelled) return;
        if (err?.code === "AUTH_REQUIRED" || err?.status === 401) {
          setNeedsLogin(true);
          setError("Login with a customer account to compare providers.");
        } else {
          setError(err?.message || "Could not load provider comparison.");
        }
        setCompared([]);
      } finally {
        if (!cancelled) setCompareLoading(false);
      }
    }

    loadComparedProviders();
    return () => {
      cancelled = true;
    };
  }, [selectedIds]);

  const selected = useMemo(() => {
    const byId = new Map(
      [...catalog, ...compared].map((provider) => [String(provider.id), provider])
    );

    return selectedIds
      .map((id) => {
        const fromCompare = compared.find((p) => String(p.id) === String(id));
        const fromCatalog = byId.get(String(id));
        return fromCompare || fromCatalog || null;
      })
      .filter(Boolean);
  }, [selectedIds, catalog, compared]);

  const best = useMemo(() => {
    if (!selected.length) {
      return { priceId: null, ratingId: null, yearsId: null };
    }

    const withPrice = selected.filter((p) => p.price != null);
    const byPrice = withPrice.length
      ? [...withPrice].sort((a, b) => Number(a.price) - Number(b.price))[0]
      : null;
    const byRating = [...selected].sort(
      (a, b) => Number(b.rating) - Number(a.rating)
    )[0];
    const byYears = [...selected].sort(
      (a, b) => Number(b.years) - Number(a.years)
    )[0];

    return {
      priceId: byPrice?.id || null,
      ratingId: byRating.id,
      yearsId: byYears.id,
    };
  }, [selected]);

  function addProvider(id) {
    const nextId = String(id);
    setSelectedIds((prev) => {
      if (prev.includes(nextId) || prev.length >= MAX_COMPARE) return prev;
      return [...prev, nextId];
    });
  }

  function removeProvider(id) {
    const nextId = String(id);
    setSelectedIds((prev) => prev.filter((item) => item !== nextId));
  }

  function clearAll() {
    setSelectedIds([]);
  }

  function cellValue(provider, key) {
    switch (key) {
      case "service":
        return provider.service || "Not listed";
      case "price":
        return (
          <div>
            <p
              className={`text-base font-extrabold ${
                best.priceId === provider.id
                  ? "text-[#EA580C]"
                  : "text-[#0F172A]"
              }`}
            >
              {money(provider.price)}
            </p>
            {provider.unit && (
              <p className="text-[11px] text-[#64748B]">per {provider.unit}</p>
            )}
            {best.priceId === provider.id && provider.price != null && (
              <span className="mt-1 inline-block rounded-full bg-[#FFEDD5] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                Best price
              </span>
            )}
          </div>
        );
      case "rating":
        return (
          <div>
            <p className="text-sm font-bold text-[#0F172A]">
              <span className="text-amber-500">★ {provider.rating ?? 0}</span>
              <span className="text-[#64748B]"> · {provider.reviews ?? 0}</span>
            </p>
            {best.ratingId === provider.id && (
              <span className="mt-1 inline-block rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                Top rated
              </span>
            )}
          </div>
        );
      case "experience":
        return (
          <div>
            <p className="text-sm font-bold text-[#0F172A]">
              {provider.years ?? 0} years
            </p>
            {best.yearsId === provider.id && (
              <span className="mt-1 inline-block rounded-full bg-[#FFEDD5] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                Most experienced
              </span>
            )}
          </div>
        );
      case "availability":
        return provider.available ? (
          <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-bold text-[#15803D]">
            Available now
          </span>
        ) : (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-500">
            Unavailable
          </span>
        );
      case "location":
        return (
          <span className="text-sm text-[#475569]">
            📍 {provider.city || "Not listed"}
          </span>
        );
      case "verified":
        return provider.verified ? (
          <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-bold text-[#15803D]">
            ✓ Verified
          </span>
        ) : (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-500">
            Pending
          </span>
        );
      case "skills":
        return (
          <span className="text-xs leading-5 text-[#475569]">
            {provider.skills || "Not listed"}
          </span>
        );
      default:
        return null;
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF7ED] text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <Link href="/" className="text-lg font-extrabold tracking-tight">
            servi<span className="text-[#F97316]">Q</span>
          </Link>

          <nav className="hidden items-center gap-5 text-sm font-medium text-[#64748B] sm:flex">
            <Link href="/services" className="hover:text-[#F97316]">
              Services
            </Link>
            <Link href="/services/compare" className="text-[#F97316]">
              Compare
            </Link>
            <Link href="/customer/dashboard" className="hover:text-[#F97316]">
              Customer
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg px-3 py-2 text-xs font-bold text-[#64748B] hover:text-[#F97316]"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-[#F97316] px-3 py-2 text-xs font-bold text-white hover:bg-[#EA580C]"
            >
              Create Account
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Provider Comparison
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#64748B]">
              Compare up to {MAX_COMPARE} providers side by side using service,
              price, rating, experience and availability.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={clearAll}
              disabled={!selectedIds.length}
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-bold text-[#64748B] disabled:opacity-40"
            >
              Clear all
            </button>
            <Link
              href="/services"
              className="rounded-lg bg-[#F97316] px-3 py-2 text-xs font-bold text-white hover:bg-[#EA580C]"
            >
              Browse services
            </Link>
          </div>
        </div>

        {needsLogin && (
          <div className="mb-6 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-4 text-sm text-[#9A3412]">
            {error}{" "}
            <Link href="/login" className="font-bold underline">
              Login
            </Link>
          </div>
        )}

        {!needsLogin && error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="mb-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.06)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold">Add providers</h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Selected {selectedIds.length}/{MAX_COMPARE}
              </p>
            </div>
          </div>

          {catalogLoading ? (
            <div className="mt-5 rounded-xl bg-[#FFF7ED] p-5 text-sm text-[#64748B]">
              Loading providers from MongoDB...
            </div>
          ) : !catalog.length ? (
            <div className="mt-5 rounded-xl bg-[#FFF7ED] p-5 text-sm text-[#9A3412]">
              No eligible providers found. Providers must be Active, Verified,
              and have a completed profile.
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {catalog.map((provider) => {
                const isSelected = selectedIds.includes(String(provider.id));
                const isFull = selectedIds.length >= MAX_COMPARE && !isSelected;

                return (
                  <article
                    key={provider.id}
                    className={`rounded-xl border p-4 ${
                      isSelected
                        ? "border-[#F97316] bg-[#FFF7ED]"
                        : "border-[#E2E8F0] bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold">{provider.name}</h3>
                        <p className="mt-1 text-[11px] text-[#64748B]">
                          {provider.service} · 📍 {provider.city}
                        </p>
                      </div>
                      {provider.verified && (
                        <span className="rounded-full bg-green-50 px-2 py-1 text-[10px] font-bold text-[#15803D]">
                          Verified
                        </span>
                      )}
                    </div>

                    <p className="mt-3 text-xs text-[#64748B]">
                      <span className="font-bold text-amber-500">
                        ★ {provider.rating ?? 0}
                      </span>{" "}
                      · {provider.years ?? 0} yrs
                    </p>

                    <button
                      type="button"
                      disabled={isFull}
                      onClick={() =>
                        isSelected
                          ? removeProvider(String(provider.id))
                          : addProvider(String(provider.id))
                      }
                      className={`mt-3 w-full rounded-lg px-3 py-2 text-xs font-bold ${
                        isSelected
                          ? "bg-[#15803D] text-white"
                          : isFull
                            ? "cursor-not-allowed bg-slate-200 text-slate-500"
                            : "bg-[#F97316] text-white hover:bg-[#EA580C]"
                      }`}
                    >
                      {isSelected
                        ? "✓ Added"
                        : isFull
                          ? "Limit reached"
                          : "Add to compare"}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.06)] sm:p-6">
          <h2 className="text-lg font-extrabold">Side-by-side comparison</h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Best values are highlighted for price, rating and experience.
          </p>

          {compareLoading ? (
            <div className="mt-5 rounded-xl bg-[#FFF7ED] p-5 text-sm text-[#64748B]">
              Loading comparison...
            </div>
          ) : selected.length < 2 ? (
            <div className="mt-5 rounded-xl bg-[#FFF7ED] p-5 text-sm text-[#9A3412]">
              No providers selected. Add at least two providers above to compare.
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 min-w-36 border-b border-[#E2E8F0] bg-white px-3 py-3 text-left text-xs font-bold uppercase tracking-wide text-[#64748B]">
                      Criteria
                    </th>
                    {selected.map((provider) => (
                      <th
                        key={provider.id}
                        className="min-w-52 border-b border-[#E2E8F0] px-3 py-3 text-left align-top"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-extrabold">
                              {provider.name}
                            </p>
                            <p className="mt-1 text-[11px] text-[#64748B]">
                              {provider.service || "Service not listed"}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeProvider(String(provider.id))}
                            className="text-xs font-bold text-[#EA580C] hover:underline"
                            aria-label={`Remove ${provider.name}`}
                          >
                            Remove
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((row) => (
                    <tr key={row.key} className="align-top">
                      <th className="sticky left-0 z-10 border-b border-[#E2E8F0] bg-white px-3 py-4 text-left text-xs font-bold text-[#64748B]">
                        {row.label}
                      </th>
                      {selected.map((provider) => (
                        <td
                          key={`${provider.id}-${row.key}`}
                          className="border-b border-[#E2E8F0] px-3 py-4"
                        >
                          {cellValue(provider, row.key)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th className="sticky left-0 z-10 bg-white px-3 py-4 text-left text-xs font-bold text-[#64748B]">
                      Action
                    </th>
                    {selected.map((provider) => (
                      <td key={`${provider.id}-action`} className="px-3 py-4">
                        <Link
                          href={
                            provider.available
                              ? `/bookings/new?provider=${provider.id}`
                              : "#"
                          }
                          aria-disabled={!provider.available}
                          className={`inline-flex rounded-lg px-3 py-2 text-xs font-bold ${
                            provider.available
                              ? "bg-[#F97316] text-white hover:bg-[#EA580C]"
                              : "pointer-events-none bg-slate-200 text-slate-500"
                          }`}
                        >
                          {provider.available ? "Book provider" : "Unavailable"}
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-5 py-5 text-xs text-[#64748B] sm:px-8">
          <span>© 2026 ServiQ · Provider comparison</span>
        </div>
      </footer>
    </div>
  );
}
