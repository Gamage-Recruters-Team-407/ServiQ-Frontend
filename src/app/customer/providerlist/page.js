"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { getCustomerProviderList } from "@/services/publicProviderService";
import { assetUrl } from "@/services/providerService";
import ProviderAvailability from "@/components/schedule/ProviderAvailability";
import AISearchPanel from "@/components/ai/AISearchPanel";
import { BriefcaseBusiness } from "lucide-react";

const MAX_COMPARE = 3;

// Cards per page for each screen width (same breakpoints as the card grid)
function getPageSize() {
  if (window.innerWidth >= 1536) return 8; // 4 columns x 2 rows
  if (window.innerWidth >= 1280) return 9; // 3 columns x 3 rows
  if (window.innerWidth >= 768) return 6;  // 2 columns x 3 rows
  return 4;                                // phone: 1 column x 4 rows
}

function subscribeToResize(callback) {
  window.addEventListener("resize", callback);
  return () => window.removeEventListener("resize", callback);
}

export default function CustomerProvidersPage() {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [aiSearchResults, setAiSearchResults] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [compareIds, setCompareIds] = useState([]);
  const [page, setPage] = useState(1);
  const panelRef = useRef(null);
  const gridRef = useRef(null);
  // Updates when the window is resized (8 is used during server rendering)
  const pageSize = useSyncExternalStore(subscribeToResize, getPageSize, () => 8);

  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    let active = true;

    getCustomerProviderList()
      .then((response) => {
        if (!active) return;

        if (response.success) {
          setProviders(response.data || []);
        } else {
          setError(response.message || "Unable to load providers");
        }
      })
      .catch((err) => {
        if (!active) return;

        console.error("Provider loading error:", err);
        setError(
          err.response?.data?.message ||
          err.message ||
          "Unable to load providers. Please try again."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadVersion]);

  const fetchProviders = () => {
    setLoading(true);
    setError("");
    setReloadVersion((version) => version + 1);
  };

  function handleAISearchResults(results) {
    setAiSearchResults(results);
    setQuery("");
    setPage(1);
    if (results !== null) {
      setSelectedId(null);
      setCompareIds([]);
    }
  }

  function handleAISearchQueryChange(value) {
    setQuery(value);
    setAiSearchResults(null);
    setSelectedId(null);
    setPage(1);
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = providers.filter((p) => {
      const haystack = [
        p.name,
        p.provider_type,
        ...(p.service_categories || []).map((c) => c.name),
        ...(p.coverage_areas?.cities || []),
        ...(p.coverage_areas?.regions || []),
        ...(p.coverage_areas?.areas || []),
      ]
        .join(" ")
        .toLowerCase();

      return !q || haystack.includes(q);
    });

    list.sort((a, b) => {
      return Number(b.rating_average || 0) - Number(a.rating_average || 0);
    });

    if (aiSearchResults === null) return list;

    const providersById = new Map(
      list.map((provider) => [String(provider.provider_id), provider])
    );
    const rankedProviderIds = Array.from(
      new Set(
        aiSearchResults
          .map((result) => String(result.providerId || ""))
          .filter(Boolean)
      )
    );
    return rankedProviderIds
      .map((providerId) => providersById.get(providerId))
      .filter(Boolean);
  }, [providers, query, aiSearchResults]);

  // Open, switch or close the calendar with animation
  const showAvailability = useCallback((id) => {
    const update = () => {
      flushSync(() => setSelectedId(id));
      if (id !== null) {
        panelRef.current?.scrollIntoView({ behavior: "instant", block: "start" });
      }
    };

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Older browsers, or users who turned motion off: change without animation
    if (!document.startViewTransition || reduceMotion) {
      update();
      return;
    }

    document.startViewTransition(update);
  }, []);

  useEffect(() => {
    const requestedProviderId = new URLSearchParams(window.location.search).get("providerId");
    const requestedProvider = providers.find(
      (provider) => String(provider.provider_id) === requestedProviderId
    );
    if (!requestedProvider) {
      return;
    }

    showAvailability(requestedProvider.provider_id);
  }, [providers, showAvailability]);

  // The opened provider goes on top; all others move below it
  const selectedProvider = providers.find((p) => p.provider_id === selectedId);
  const others = visible.filter((p) => p.provider_id !== selectedId);

  // Pagination: show only the cards of the current page
  const totalPages = Math.max(1, Math.ceil(others.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageProviders = others.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const goToPage = (number) => {
    setPage(number);
    gridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const toggleComparison = (id) => {
    const providerId = String(id);

    setCompareIds((current) => {
      if (current.includes(providerId)) {
        return current.filter((item) => item !== providerId);
      }

      if (current.length >= MAX_COMPARE) return current;

      return [...current, providerId];
    });
  };

  const renderCard = (provider) => {
    const rating = Number(provider.rating_average || 0);
    const phoneNumber = provider.phone_number?.trim();
    const phoneLink = phoneNumber?.replace(/[^\d+]/g, "");
    const services = provider.service_categories || [];
    const isOpen = provider.provider_id === selectedId;

    return (
      <article
        key={provider.provider_id}
        // Same name before and after the move, so the browser glides the card
        style={{ viewTransitionName: `provider-${provider.provider_id}` }}
        className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white p-5 shadow-sm transition duration-300 ${
          isOpen
            ? "border-[#e7730b] ring-2 ring-[#fa7814]/20"
            : "border-[#e1e6ec] hover:-translate-y-1 hover:border-[#fa7814]/50 hover:shadow-xl hover:shadow-[#e7730b]/10"
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="ml-1.5 inline-block h-4 w-4 align-[-2px] text-[#e7730b]"
          fill="currentColor"
          aria-label="Verified"
        >
          <path d="M12 2l2.4 2.1 3.2-.3 1 3 2.7 1.8-1 3.1 1 3.1-2.7 1.8-1 3-3.2-.3L12 22l-2.4-2.1-3.2.3-1-3-2.7-1.8 1-3.1-1-3.1L5.4 7.8l1-3 3.2.3Z" />
          <path d="m8.5 12 2.5 2.5 4.5-5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {/* Top accent */}
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#e7730b] to-[#fa7814] opacity-0 transition group-hover:opacity-100" />

        {/* Identity: avatar, NAME, BUSINESS TYPE */}
        <div className="flex items-start gap-4">
          <img
            src={assetUrl(provider.profile_image) || "/images/default-avatar.svg"}
            alt={provider.name}
            className="h-16 w-16 shrink-0 rounded-full border-2 border-[#fff3e8] bg-[#f1f4f7] object-cover shadow"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = "/images/default-avatar.svg";
            }}
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              {/* Full name - wraps instead of cutting */}
              <h2 className="min-w-0 break-words text-lg font-extrabold capitalize leading-tight tracking-tight text-[#27313c]">
                {provider.name}
              </h2>

              <div className="flex flex-col items-start gap-1.5">
                {/* Rating */}
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#f1f4f7] px-2 py-0.5 text-xs font-bold text-[#27313c]">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#fa7814]" fill="currentColor">
                    <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9Z" />
                  </svg>
                  {rating.toFixed(1)}
                </span>

                {/* Business Type */}
                <p className="inline-flex max-w-full items-center gap-1 rounded-lg bg-[#fff3e8] px-2 py-1 text-[11px] font-normal capitalize leading-snug text-[#b45605]">
                  <BriefcaseBusiness className="h-2.5 w-2.5 shrink-0" strokeWidth={2} />
                  <span className="break-words">{provider.provider_type}</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* SERVICES */}
        <div className="mt-5">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#708090]">
            Services offered
          </p>
          <div className="flex flex-wrap gap-2">
            {services.length > 0 ? (
              services.slice(0, 6).map((c) => (
                <span
                  key={c.id}
                  className="rounded-full border border-[#fa7814]/30 bg-white px-3 py-1 text-xs font-semibold text-[#27313c] shadow-sm transition group-hover:border-[#e7730b] group-hover:bg-[#fff3e8] group-hover:text-[#b45605]"
                >
                  {c.name}
                </span>
              ))
            ) : (
              <span className="text-sm text-[#708090]/70">No services provided</span>
            )}
            {services.length > 6 && (
              <span className="rounded-full bg-[#f1f4f7] px-3 py-1 text-xs font-bold text-[#708090]">
                +{services.length - 6} more
              </span>
            )}
          </div>
        </div>

        {/* Bio */}
        <p className="mt-4 line-clamp-2 text-xs leading-5 text-[#5b6875]">
          {provider.experience?.bio || "No description available."}
        </p>

        {/* Experience + reviews + phone */}
        <div className="mt-4 flex flex-nowrap items-center gap-x-3 text-xs font-medium text-[#5b6875]">
          <span className="inline-flex whitespace-nowrap items-center gap-1.5">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#e7730b]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            {provider.experience?.years || 0}{" "}
            {provider.experience?.years === 1 ? "year" : "years"} experience
          </span>

          {phoneNumber && phoneLink && (
            <a
              href={`tel:${phoneLink}`}
              className="inline-flex whitespace-nowrap items-center gap-1.5 font-semibold text-[#27313c] hover:text-[#b45605]"
              aria-label={`Call ${provider.name} at ${phoneNumber}`}
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#e7730b]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8 8.9a16 16 0 0 0 6 6l1.2-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.8 2.1Z" />
              </svg>
              {phoneNumber}
            </a>
          )}
        </div>

        {/* Coverage */}
        <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-[#f7f9fb] p-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-[#e7730b] shadow-sm">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
          </span>
          <p className="line-clamp-2 min-w-0 text-xs font-semibold text-[#27313c]">
            {provider.coverage_areas?.areas?.length > 0
              ? provider.coverage_areas.areas
                  .flatMap((area) => area.split(","))
                  .map((area) => area.trim())
                  .filter(Boolean)
                  .join(", ")
              : "Coverage not provided"}
          </p>
        </div>

        {/* CTA */}
        <div className="mt-auto space-y-2 pt-5">
          <button
            type="button"
            aria-pressed={compareIds.includes(String(provider.provider_id))}
            disabled={compareIds.length >= MAX_COMPARE && !compareIds.includes(String(provider.provider_id))}
            onClick={() => toggleComparison(provider.provider_id)}
            className="w-full rounded-xl border border-orange-400 px-4 py-3 text-sm font-bold text-orange-600 hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {compareIds.includes(String(provider.provider_id))
              ? "Remove from Compare"
              : "Add to Compare"}
          </button>
          <button
            type="button"
            onClick={() => showAvailability(isOpen ? null : provider.provider_id)}
            aria-expanded={isOpen}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#e7730b] px-4 py-3 text-sm font-bold text-white shadow-md shadow-[#e7730b]/25 transition hover:bg-[#b45605]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="16" rx="3" />
              <path d="M8 3v4M16 3v4M3 10h18" />
            </svg>
            {isOpen ? "Close Availability" : "Check Availability"}
          </button>
        </div>
      </article>
    );
  };

  /* ---------- Error ---------- */
  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fb] px-4 [color-scheme:light]">
        <div className="w-full max-w-md rounded-3xl border border-[#e1e6ec] bg-white p-10 text-center shadow-xl shadow-slate-200/60">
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
            className="mt-6 rounded-xl bg-[#e7730b] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#e7730b]/25 transition hover:bg-[#b45605]"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen  text-[#27313c] [color-scheme:light]"
      style={{
        backgroundImage:
          "radial-gradient(900px 380px at 15% -80px, rgba(250,120,20,0.10), transparent 70%), radial-gradient(700px 320px at 95% -60px, rgba(112,128,144,0.12), transparent 70%)",
      }}
    >
      <style>{`
        ::view-transition-group(*) {
          animation-duration: 450ms;
          animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
        }
        /* Calendar slides in from the right when it opens */
        ::view-transition-new(availability):only-child {
          animation: availability-in 450ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        /* ...and slides back out when it closes */
        ::view-transition-old(availability):only-child {
          animation: availability-out 250ms ease-in both;
        }
        @keyframes availability-in {
          from { opacity: 0; transform: translateX(60px); }
        }
        @keyframes availability-out {
          to { opacity: 0; transform: translateX(60px); }
        }
      `}</style>

      <div>
        <AISearchPanel
          onResultsChange={handleAISearchResults}
          onQueryChange={handleAISearchQueryChange}
        />

        {/* ---------- Results ---------- */}
        <main className="pt-6">
          {compareIds.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-200 bg-white p-4 shadow-sm">
              <div>
                <p className="text-sm font-bold">
                  {compareIds.length} of {MAX_COMPARE} providers selected
                </p>
                <p className="text-xs text-slate-500">
                  Select two or three providers to compare.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold"
                >
                  Clear Selection
                </button>
                {compareIds.length >= 2 && (
                  <Link
                    href={`/customer/compare?ids=${encodeURIComponent(compareIds.join(","))}`}
                    className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-bold text-white"
                  >
                    Compare Providers
                  </Link>
                )}
              </div>
            </div>
          )}
          {!loading && (
            <p className="mb-5 text-sm text-[#708090]">
              Showing{" "}
              <span className="font-bold text-[#27313c]">{visible.length}</span>{" "}
              of {providers.length} providers
              {totalPages > 1 && ` · Page ${currentPage} of ${totalPages}`}
            </p>
          )}

          {/* Loading skeleton */}
          {loading && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="animate-pulse rounded-2xl border border-[#e1e6ec] bg-white p-5">
                  <div className="flex gap-4">
                    <div className="h-16 w-16 rounded-full bg-[#e9edf1]" />
                    <div className="flex-1 space-y-2 pt-1">
                      <div className="h-5 w-3/4 rounded bg-[#e9edf1]" />
                      <div className="h-4 w-1/2 rounded bg-[#e9edf1]" />
                    </div>
                  </div>
                  <div className="mt-5 flex gap-2">
                    <div className="h-7 w-20 rounded-full bg-[#e9edf1]" />
                    <div className="h-7 w-24 rounded-full bg-[#e9edf1]" />
                  </div>
                  <div className="mt-5 h-3 w-full rounded bg-[#e9edf1]" />
                  <div className="mt-2 h-3 w-4/5 rounded bg-[#e9edf1]" />
                  <div className="mt-5 h-11 rounded-xl bg-[#e9edf1]" />
                </div>
              ))}
            </div>
          )}

          {/* Selected provider (left) + availability (right) */}
          {!loading && selectedProvider && (
            <div
              ref={panelRef}
              className="mb-6 grid scroll-mt-4 grid-cols-1 items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]"
            >
              {renderCard(selectedProvider)}
              <div className="min-w-0" style={{ viewTransitionName: "availability" }}>
                <ProviderAvailability
                  key={selectedProvider.user_id}
                  providerId={selectedProvider.user_id}
                  bookingProviderId={selectedProvider.provider_id}
                  onClose={() => showAvailability(null)}
                />
              </div>
            </div>
          )}

          {/* Empty state */}
          {!loading && visible.length === 0 && !selectedProvider && (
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
                    setAiSearchResults(null);
                    setPage(1);
                  }}
                  className="mt-6 rounded-xl border border-[#e7730b] bg-[#fff3e8] px-5 py-2.5 text-sm font-semibold text-[#b45605] transition hover:bg-[#e7730b] hover:text-white"
                >
                  Clear filters
                </button>
              )}
            </div>
          )}

          {/* Provider cards + page buttons */}
          {!loading && others.length > 0 && (
            <div ref={gridRef} className="scroll-mt-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {pageProviders.map(renderCard)}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Provider pages"
                  className="mt-8 flex flex-wrap items-center justify-center gap-2 pb-6"
                >
                  <button
                    type="button"
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="rounded-lg border border-[#e1e6ec] bg-white px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Previous
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((number) => (
                    <button
                      key={number}
                      type="button"
                      onClick={() => goToPage(number)}
                      aria-current={number === currentPage ? "page" : undefined}
                      className={`h-10 min-w-10 rounded-lg border px-3 text-sm font-bold ${
                        number === currentPage
                          ? "border-[#e7730b] bg-[#e7730b] text-white"
                          : "border-[#e1e6ec] bg-white text-[#27313c] hover:bg-[#fff3e8]"
                      }`}
                    >
                      {number}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="rounded-lg border border-[#e1e6ec] bg-white px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </nav>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}