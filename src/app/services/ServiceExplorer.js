"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { serviceService } from "@/services/serviceService";
import { assetUrl } from "@/services/providerService";

const PAGE_SIZE = 100;

function priceLabel(price) {
  if (typeof price?.amount !== "number") return "Price not provided";
  return `${price.currency || "LKR"} ${price.amount.toLocaleString("en-LK")}`;
}

function matchesCategory(service, categoryId) {
  if (categoryId === "All") return true;
  return String(service.category?.id || service.category_id || "") === String(categoryId);
}

function normalize(value) {
  return String(value || "").trim().toLowerCase().replace(/[\s_-]/g, "");
}

async function loadServices() {
  const firstResponse = await serviceService.getServices({ page: 1, limit: PAGE_SIZE });
  const firstPage = Array.isArray(firstResponse?.data) ? firstResponse.data : [];
  const totalPages = Math.max(1, Number(firstResponse?.meta?.pagination?.total_pages) || 1);
  if (totalPages <= 1) return firstPage;

  const remaining = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      serviceService.getServices({ page: index + 2, limit: PAGE_SIZE })
    )
  );
  return firstPage.concat(...remaining.map((response) =>
    Array.isArray(response?.data) ? response.data : []
  ));
}

export default function ServiceExplorer({
  initialCategory = "",
  initialQuery = "",
  basePath = "/services",
  showStandaloneHeader = true
}) {
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [categoryId, setCategoryId] = useState("All");
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([
      serviceService.getCategories(),
      loadServices()
    ])
      .then(([categoryResponse, serviceList]) => {
        if (!active) return;
        const categoryList = Array.isArray(categoryResponse?.data) ? categoryResponse.data : [];
        setCategories(categoryList);
        setServices(serviceList);

        if (initialCategory) {
          const target = normalize(initialCategory);
          const match = categoryList.find((item) =>
            [item.id, item.name, item.slug].some((value) => normalize(value) === target)
          );
          setCategoryId(match ? String(match.id) : "All");
        } else {
          setCategoryId("All");
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError?.message || "Unable to load marketplace services.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialCategory, retryCount]);

  const visibleServices = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return services.filter((service) => {
      const text = `${service.name || ""} ${service.description || ""} ${service.category?.name || ""}`.toLowerCase();
      return matchesCategory(service, categoryId) && (!keyword || text.includes(keyword));
    });
  }, [services, query, categoryId]);

  function retry() {
    setLoading(true);
    setError("");
    setRetryCount((count) => count + 1);
  }

  function clearFilters() {
    setQuery("");
    setCategoryId("All");
  }

  return (
    <div className="min-h-screen bg-[#FFF7ED] text-[#0F172A]">
      {showStandaloneHeader && (
        <header className="border-b border-[#E2E8F0] bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
            <Link href="/" className="text-2xl font-black text-[#0F172A]">
              servi<span className="text-[#F97316]">Q</span>
            </Link>
            <nav className="flex items-center gap-4 text-sm font-semibold">
              <Link href="/" className="text-[#64748B] hover:text-[#EA580C]">Home</Link>
              <span className="text-[#EA580C]">Explore services</span>
            </nav>
          </div>
        </header>
      )}

      <main className="mx-auto max-w-7xl px-5 pb-12 pt-7 sm:px-8">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#EA580C]">ServiQ Marketplace</p>
          <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Find a service</h1>
          <p className="mt-2 text-sm text-[#64748B]">Browse real service listings and their current prices.</p>
        </div>

        <section className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm" aria-label="Search and filter services">
          <label className="block">
            <span className="sr-only">Search services</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search services..."
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm outline-none focus:border-[#F97316]"
            />
          </label>

          {categories.length > 0 && (
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Service category">
              <button
                type="button"
                onClick={() => setCategoryId("All")}
                aria-pressed={categoryId === "All"}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold ${
                  categoryId === "All" ? "border-[#F97316] bg-[#F97316] text-white" : "border-[#E2E8F0] text-[#64748B] hover:border-[#F97316]"
                }`}
              >
                All services
              </button>
              {categories.map((category) => (
                <button
                  type="button"
                  key={category.id}
                  onClick={() => setCategoryId(String(category.id))}
                  aria-pressed={categoryId === String(category.id)}
                  className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold ${
                    categoryId === String(category.id) ? "border-[#F97316] bg-[#F97316] text-white" : "border-[#E2E8F0] text-[#64748B] hover:border-[#F97316]"
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>
          )}
        </section>

        {loading ? (
          <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading services">
            {[0, 1, 2].map((item) => <div key={item} className="h-80 animate-pulse rounded-2xl bg-white" />)}
          </div>
        ) : error ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-white p-8 text-center">
            <h2 className="text-lg font-extrabold">Services could not be loaded</h2>
            <p className="mt-2 text-sm text-red-700">{error}</p>
            <button type="button" onClick={retry} className="mt-4 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-bold text-white hover:bg-[#EA580C]">
              Retry
            </button>
          </div>
        ) : visibleServices.length ? (
          <>
            <p className="mb-4 mt-6 text-sm text-[#64748B]">
              Showing <span className="font-bold text-[#0F172A]">{visibleServices.length}</span> service{visibleServices.length === 1 ? "" : "s"}
            </p>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {visibleServices.map((service) => {
                const image = Array.isArray(service.images) ? service.images.find(Boolean) : null;
                const imageUrl = image ? assetUrl(image) || image : null;
                const coverage = service.coverage || {};
                const locations = Array.isArray(coverage.supported_locations) ? coverage.supported_locations.filter(Boolean) : [];

                return (
                  <article key={service.id} className="flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#FDBA74] hover:shadow-md">
                    {imageUrl ? (
                      <div className="relative h-48 bg-[#FFF7ED]">
                        <Image src={imageUrl} alt={service.name || "Service"} fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw" unoptimized className="object-cover" />
                      </div>
                    ) : (
                      <div className="grid h-48 place-items-center bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] text-5xl" aria-label="No service image available">🛠️</div>
                    )}
                    <div className="flex flex-1 flex-col p-5">
                      {service.category?.name && <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#EA580C]">{service.category.name}</p>}
                      <h2 className="mt-1 text-lg font-extrabold">{service.name}</h2>
                      {service.description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-[#64748B]">{service.description}</p>}
                      {coverage.coverage_area && <p className="mt-3 text-xs text-[#64748B]">Coverage: {coverage.coverage_area}</p>}
                      {locations.length > 0 && <p className="mt-1 line-clamp-2 text-xs text-[#64748B]">Locations: {locations.join(", ")}</p>}
                      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                        <div>
                          <p className="text-xs text-[#64748B]">{service.price?.pricing_type || "Price"}</p>
                          <p className="text-xl font-extrabold text-[#EA580C]">{priceLabel(service.price)}</p>
                        </div>
                        <Link href={`${basePath}/${encodeURIComponent(service.id)}`} className="rounded-lg bg-[#F97316] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#EA580C]">
                          View details
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
            <h2 className="text-lg font-extrabold">{services.length ? "No matching services" : "No services available"}</h2>
            <p className="mt-2 text-sm text-[#64748B]">
              {services.length ? "Try another search or category filter." : "Active service listings will appear here."}
            </p>
            {(query || categoryId !== "All") && (
              <button type="button" onClick={clearFilters} className="mt-4 text-sm font-bold text-[#EA580C] underline">
                Clear filters
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
