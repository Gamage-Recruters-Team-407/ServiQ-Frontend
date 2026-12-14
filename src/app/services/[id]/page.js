"use client";

import Image from "next/image";
import Link from "next/link";
import AISearchPanel from "@/components/ai/AISearchPanel";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { serviceService } from "@/services/serviceService";
import { assetUrl } from "@/services/providerService";

const MAX_COMPARE = 3;
const DEFAULT_PROVIDER_FILTERS = {
  q: "",
  provider_type: "",
  location: "",
  price_min: "",
  price_max: "",
  min_rating: "",
  sort: "recommended"
};

function priceLabel(price) {
  if (typeof price?.amount !== "number") return "Price not provided";
  return `${price.currency || "LKR"} ${price.amount.toLocaleString("en-LK")}`;
}

function durationLabel(minutes) {
  if (typeof minutes !== "number" || minutes <= 0) return "Not provided";
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining ? `${hours} hr ${remaining} min` : `${hours} hour${hours === 1 ? "" : "s"}`;
}

function getProviderList(response) {
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.items)) return response.data.items;
  if (Array.isArray(response?.data?.providers)) return response.data.providers;
  return [];
}

export default function ServiceDetailsPage({
  basePath = "/services",
  showStandaloneHeader = true
}) {
  const params = useParams();
  const serviceId = typeof params?.id === "string" ? params.id : "";
  const [serviceState, setServiceState] = useState({ id: null, data: null, loading: true, error: "" });
  const [providerState, setProviderState] = useState({ id: null, queryKey: null, data: [], loading: false, error: "" });
  const [serviceRetry, setServiceRetry] = useState(0);
  const [providerRetry, setProviderRetry] = useState(0);
  const [providerFilters, setProviderFilters] = useState(DEFAULT_PROVIDER_FILTERS);
  const [appliedProviderFilters, setAppliedProviderFilters] = useState(DEFAULT_PROVIDER_FILTERS);
  const [selection, setSelection] = useState({ serviceId: null, ids: [] });
  const [selectionNotice, setSelectionNotice] = useState("");

  useEffect(() => {
    if (!serviceId) return undefined;
    let active = true;

    serviceService.getServiceById(serviceId)
      .then((response) => {
        const data = response?.data || null;
        if (!data) throw new Error("Service not found.");
        if (active) setServiceState({ id: serviceId, data, loading: false, error: "" });
      })
      .catch((loadError) => {
        if (active) {
          setServiceState({
            id: serviceId,
            data: null,
            loading: false,
            error: loadError?.message || "Unable to load this service."
          });
        }
      });

    return () => {
      active = false;
    };
  }, [serviceId, serviceRetry]);

  const service = serviceState.id === serviceId ? serviceState.data : null;
  const serviceLoading = !serviceId || serviceState.id !== serviceId || serviceState.loading;
  const serviceError = serviceState.id === serviceId ? serviceState.error : "";
  const serviceCategoryId = service?.category?.id;
  const serviceCurrency = service?.price?.currency;

  const providerQuery = useMemo(() => {
    if (!serviceCategoryId) return null;
    const query = { category_id: serviceCategoryId };
    Object.entries(appliedProviderFilters).forEach(([key, value]) => {
      if (value !== "") query[key] = value;
    });
    const needsCurrency = Boolean(query.price_min || query.price_max) || query.sort === "lowest_price";
    if (needsCurrency && serviceCurrency) query.currency = serviceCurrency;
    return query;
  }, [serviceCategoryId, serviceCurrency, appliedProviderFilters]);
  const providerQueryKey = providerQuery ? JSON.stringify(providerQuery) : null;

  useEffect(() => {
    if (!providerQuery) return undefined;
    let active = true;

    serviceService.discoverProviders(providerQuery)
      .then((response) => {
        if (active) setProviderState({
          id: providerQuery.category_id,
          queryKey: providerQueryKey,
          data: getProviderList(response),
          loading: false,
          error: ""
        });
      })
      .catch((loadError) => {
        if (active) setProviderState({
          id: providerQuery.category_id,
          queryKey: providerQueryKey,
          data: [],
          loading: false,
          error: loadError?.message || "Unable to load providers with these filters."
        });
      });

    return () => {
      active = false;
    };
  }, [providerQuery, providerQueryKey, providerRetry]);

  const providers = useMemo(
    () => providerState.id === serviceCategoryId && providerState.queryKey === providerQueryKey
      ? providerState.data
      : [],
    [providerState.data, providerState.id, providerState.queryKey, serviceCategoryId, providerQueryKey]
  );
  const providerLoading = Boolean(service && providerQuery) && (
    providerState.id !== serviceCategoryId ||
    providerState.queryKey !== providerQueryKey ||
    providerState.loading
  );
  const providerError = providerState.id === serviceCategoryId &&
    providerState.queryKey === providerQueryKey
    ? providerState.error
    : "";
  const selectedIds = selection.serviceId === serviceId ? selection.ids : [];
  const selectedProviderNames = providers.filter((entry) =>
    selectedIds.includes(String(entry.provider?.id))
  ).map((entry) => entry.provider?.name).filter(Boolean);
  const visibleProviders = providers;
  const images = Array.isArray(service?.images) ? service.images.filter(Boolean) : [];
  const supportedLocations = Array.isArray(service?.coverage?.supported_locations)
    ? service.coverage.supported_locations.filter(Boolean)
    : [];

  function retryService() {
    setServiceState({ id: serviceId, data: null, loading: true, error: "" });
    setServiceRetry((count) => count + 1);
  }

  function retryProviders() {
    setProviderState({
      id: service?.category?.id,
      queryKey: providerQueryKey,
      data: [],
      loading: true,
      error: ""
    });
    setProviderRetry((count) => count + 1);
  }

  function toggleProvider(providerId) {
    const id = String(providerId);
    setSelectionNotice("");
    if (selectedIds.includes(id)) {
      setSelection((current) => ({
        serviceId,
        ids: (current.serviceId === serviceId ? current.ids : []).filter((item) => item !== id)
      }));
      return;
    }
    if (selectedIds.length >= MAX_COMPARE) {
      setSelectionNotice(`You can compare up to ${MAX_COMPARE} providers.`);
      return;
    }
    setSelection((current) => {
      const currentIds = current.serviceId === serviceId ? current.ids : [];
      return currentIds.includes(id) ? current : { serviceId, ids: [...currentIds, id] };
    });
  }

  return (
    <div className="min-h-screen bg-[#FFF7ED] text-[#0F172A]">
      {showStandaloneHeader && (
        <header className="border-b border-[#E2E8F0] bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
            <Link href="/" className="text-2xl font-black text-[#0F172A]">
              servi<span className="text-[#F97316]">Q</span>
            </Link>
            <nav className="flex items-center gap-4 text-xs font-semibold sm:text-sm">
              <Link href="/" className="text-[#64748B] hover:text-[#EA580C]">Home</Link>
              <Link href={basePath} className="text-[#64748B] hover:text-[#EA580C]">Marketplace</Link>
              <span className="text-[#EA580C]">Service details</span>
            </nav>
          </div>
        </header>
      )}

      <main className="mx-auto max-w-7xl px-5 pb-12 pt-7 sm:px-8">
        <AISearchPanel />
        {serviceLoading ? (
          <div className="grid min-h-[420px] place-items-center rounded-2xl border border-[#E2E8F0] bg-white" role="status">
            <div className="text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#FFEDD5] border-t-[#F97316]" />
              <p className="mt-3 text-sm font-semibold text-[#64748B]">Loading service details...</p>
            </div>
          </div>
        ) : serviceError ? (
          <div className="rounded-2xl border border-red-200 bg-white p-8 text-center">
            <h1 className="text-xl font-extrabold">Service unavailable</h1>
            <p className="mt-2 text-sm text-red-700">{serviceError}</p>
            <button type="button" onClick={retryService} className="mt-4 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-bold text-white hover:bg-[#EA580C]">Retry</button>
          </div>
        ) : service ? (
          <>
            <Link href={basePath} className="text-sm font-semibold text-[#EA580C] hover:underline">← Back to Services</Link>

            <article className="mt-4 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
              {images.length > 0 && (
                <div className="grid gap-2 p-3 sm:grid-cols-2">
                  {images.slice(0, 4).map((image, index) => {
                    const imageUrl = assetUrl(image) || image;
                    return (
                      <div key={`${image}-${index}`} className={`relative h-56 overflow-hidden rounded-xl bg-[#FFF7ED] ${images.length === 1 ? "sm:col-span-2" : ""}`}>
                        <Image src={imageUrl} alt={`${service.name} ${index + 1}`} fill sizes="(max-width: 768px) 100vw, 50vw" unoptimized className="object-cover" />
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="p-5 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    {service.category?.name && <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#EA580C]">{service.category.name}</p>}
                    <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{service.name}</h1>
                  </div>
                  <div className="rounded-xl bg-[#FFF7ED] px-4 py-3">
                    <p className="text-[11px] text-[#64748B]">{service.price?.pricing_type || "Price"}</p>
                    <p className="text-xl font-extrabold text-[#EA580C]">{priceLabel(service.price)}</p>
                  </div>
                </div>

                {service.description && <p className="mt-5 max-w-4xl text-sm leading-7 text-[#475569]">{service.description}</p>}

                <dl className="mt-5 grid gap-3 border-t border-[#E2E8F0] pt-5 sm:grid-cols-2">
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <dt className="text-[11px] font-bold uppercase text-[#64748B]">Coverage area</dt>
                    <dd className="mt-1 text-sm font-semibold">{service.coverage?.coverage_area || "Not provided"}</dd>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <dt className="text-[11px] font-bold uppercase text-[#64748B]">Supported locations</dt>
                    <dd className="mt-1 text-sm font-semibold">{supportedLocations.length ? supportedLocations.join(", ") : "Not provided"}</dd>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <dt className="text-[11px] font-bold uppercase text-[#64748B]">Duration</dt>
                    <dd className="mt-1 text-sm font-semibold">{durationLabel(service.duration_minutes)}</dd>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] p-3">
                    <dt className="text-[11px] font-bold uppercase text-[#64748B]">Currency</dt>
                    <dd className="mt-1 text-sm font-semibold">{service.price?.currency || "Not provided"}</dd>
                  </div>
                </dl>
              </div>
            </article>

            <section className="mt-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6" aria-labelledby="providers-heading">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 id="providers-heading" className="text-xl font-extrabold">Providers in {service.category?.name || "this category"}</h2>
                  <p className="mt-1 text-xs text-[#64748B]">Providers offering services in this category, with their matching prices.</p>
                </div>
                {selectedIds.length >= 2 && (
                  <Link href={`/customer/compare?ids=${encodeURIComponent(selectedIds.join(","))}`} className="rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-3 py-2 text-xs font-bold text-[#C2410C] hover:bg-orange-100">
                    Compare selected providers
                  </Link>
                )}
              </div>

              <form
                className="mt-4 grid gap-3 rounded-xl bg-[#F8FAFC] p-4 sm:grid-cols-2 lg:grid-cols-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  setAppliedProviderFilters({ ...providerFilters });
                }}
              >
                <label className="text-xs font-semibold text-[#475569] sm:col-span-2">
                  Search provider or service
                  <input
                    type="search"
                    value={providerFilters.q}
                    onChange={(event) => setProviderFilters((current) => ({ ...current, q: event.target.value }))}
                    placeholder="Search by name or service"
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#F97316]"
                  />
                </label>
                <label className="text-xs font-semibold text-[#475569]">
                  Provider type
                  <select
                    value={providerFilters.provider_type}
                    onChange={(event) => setProviderFilters((current) => ({ ...current, provider_type: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#F97316]"
                  >
                    <option value="">All types</option>
                    <option value="Individual">Individual</option>
                    <option value="Business">Business</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-[#475569]">
                  Location
                  <input
                    type="search"
                    value={providerFilters.location}
                    onChange={(event) => setProviderFilters((current) => ({ ...current, location: event.target.value }))}
                    placeholder="City, region or area"
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#F97316]"
                  />
                </label>
                <label className="text-xs font-semibold text-[#475569]">
                  Minimum price ({service.price?.currency || "currency"})
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={providerFilters.price_min}
                    onChange={(event) => setProviderFilters((current) => ({ ...current, price_min: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#F97316]"
                  />
                </label>
                <label className="text-xs font-semibold text-[#475569]">
                  Maximum price ({service.price?.currency || "currency"})
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={providerFilters.price_max}
                    onChange={(event) => setProviderFilters((current) => ({ ...current, price_max: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#F97316]"
                  />
                </label>
                <label className="text-xs font-semibold text-[#475569]">
                  Minimum rating (0–5)
                  <input
                    type="number"
                    min="0"
                    max="5"
                    step="0.1"
                    value={providerFilters.min_rating}
                    onChange={(event) => setProviderFilters((current) => ({ ...current, min_rating: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#F97316]"
                  />
                </label>
                <label className="text-xs font-semibold text-[#475569]">
                  Sort providers
                  <select
                    value={providerFilters.sort}
                    onChange={(event) => setProviderFilters((current) => ({ ...current, sort: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#F97316]"
                  >
                    <option value="recommended">Recommended</option>
                    <option value="highest_rated">Highest rated</option>
                    <option value="lowest_price">Lowest price</option>
                    <option value="experience">Most experienced</option>
                  </select>
                </label>
                <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
                  <button type="submit" className="rounded-lg bg-[#F97316] px-4 py-2 text-xs font-bold text-white hover:bg-[#EA580C]">
                    Apply filters
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProviderFilters({ ...DEFAULT_PROVIDER_FILTERS });
                      setAppliedProviderFilters({ ...DEFAULT_PROVIDER_FILTERS });
                    }}
                    className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-bold text-[#64748B] hover:border-[#F97316] hover:text-[#EA580C]"
                  >
                    Clear filters
                  </button>
                </div>
              </form>

              {providerLoading ? (
                <p className="mt-4 rounded-xl bg-[#FFF7ED] p-4 text-sm text-[#64748B]" role="status">Loading providers...</p>
              ) : providerError ? (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <p>{providerError}</p>
                  <button type="button" onClick={retryProviders} className="mt-2 font-bold underline">Retry</button>
                </div>
              ) : visibleProviders.length ? (
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {visibleProviders.map((entry) => {
                    const provider = entry.provider || {};
                    const offers = Array.isArray(entry.services) ? entry.services : [];
                    const selected = selectedIds.includes(String(provider.id));

                    return (
                      <article key={provider.id} className={`flex flex-col rounded-xl border p-4 ${selected ? "border-[#F97316] bg-[#FFF7ED]" : "border-[#E2E8F0] bg-white"}`}>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-extrabold">{provider.name || "Provider"}</h3>
                          <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${provider.verified ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-600"}`}>
                            {provider.verified ? "Verified" : "Not verified"}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-[#64748B]">
                          {provider.provider_type || "Provider type not provided"}
                          {" · "}
                          {typeof provider.rating_average === "number"
                            ? `${provider.rating_average.toFixed(1)} (${provider.rating_count || 0} ratings)`
                            : "No rating"}
                        </p>
                        <p className="mt-2 text-xs text-[#64748B]">
                          Experience: {typeof provider.years_of_experience === "number" ? `${provider.years_of_experience} years` : "Not provided"}
                        </p>
                        {Array.isArray(provider.coverage_area?.cities) && provider.coverage_area.cities.length > 0 && (
                          <p className="mt-1 text-xs text-[#64748B]">
                            Provider locations: {provider.coverage_area.cities.join(", ")}
                          </p>
                        )}

                        <div className="mt-3">
                          <p className="text-[11px] font-bold uppercase text-[#64748B]">Matching services</p>
                          {offers.length ? (
                            <ul className="mt-1 space-y-2">
                              {offers.map((offer) => (
                                <li key={offer.id} className="rounded-lg bg-[#F8FAFC] p-3">
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <span className="text-sm font-semibold">{offer.name}</span>
                                    <span className="text-sm font-bold text-[#EA580C]">{priceLabel(offer.price)}</span>
                                  </div>
                                  {offer.price?.pricing_type && <p className="mt-1 text-[11px] text-[#64748B]">{offer.price.pricing_type}</p>}
                                  {offer.coverage?.coverage_area && <p className="mt-1 text-[11px] text-[#64748B]">Coverage: {offer.coverage.coverage_area}</p>}
                                  {Array.isArray(offer.coverage?.supported_locations) && offer.coverage.supported_locations.length > 0 && (
                                    <p className="mt-1 text-[11px] text-[#64748B]">Locations: {offer.coverage.supported_locations.join(", ")}</p>
                                  )}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-1 text-xs text-[#64748B]">No matching service details returned.</p>
                          )}
                        </div>

                        <div className="mt-auto grid grid-cols-2 gap-2 border-t border-[#E2E8F0] pt-3">
                          <button type="button" aria-pressed={selected} onClick={() => toggleProvider(provider.id)} className={`rounded-lg px-3 py-2 text-xs font-bold ${selected ? "border border-[#FDBA74] bg-[#FFF7ED] text-[#C2410C]" : "bg-[#F97316] text-white hover:bg-[#EA580C]"}`}>
                            {selected ? "Remove selection" : "Select provider"}
                          </button>
                          {offers[0]?.id && provider.id && (<Link href={`/customer/bookings/new?service_id=${encodeURIComponent(offers[0].id)}&provider_id=${encodeURIComponent(provider.id)}`} className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-center text-xs font-bold text-[#475569] hover:border-[#F97316] hover:text-[#EA580C]">
                            Continue to booking
                          </Link>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-4 rounded-xl bg-[#FFF7ED] p-5 text-center">
                  <p className="text-sm font-semibold text-[#9A3412]">
                    {providers.length ? "No providers match your search." : "No providers currently offer services in this category."}
                  </p>
                </div>
              )}

              {selectionNotice && <p role="status" className="mt-3 text-sm font-medium text-[#9A3412]">{selectionNotice}</p>}
              {selectedIds.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4">
                  <div>
                    <p className="text-sm font-bold">{selectedIds.length} provider{selectedIds.length === 1 ? "" : "s"} selected</p>
                    <p className="text-xs text-[#64748B]">
                      {selectedProviderNames.length
                        ? selectedProviderNames.join(", ")
                        : "Selections remain active when filters hide providers."}
                    </p>
                  </div>
                  <button type="button" onClick={() => { setSelection({ serviceId, ids: [] }); setSelectionNotice(""); }} className="text-xs font-bold text-[#EA580C] underline">
                    Clear selection
                  </button>
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
