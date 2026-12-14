"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { aiService } from "@/services/aiService";
import { customerService } from "@/services/customerService";
import AIRecommendationCard from "./AIRecommendationCard";

const MAX_RECOMMENDED_PROVIDERS = 3;
const MAX_RECOMMENDATION_CANDIDATES = 25;

function getUniqueProviderRecommendations(items) {
  const uniqueProviders = new Map();
  for (const item of items) {
    if (item.providerId && !uniqueProviders.has(String(item.providerId))) {
      uniqueProviders.set(String(item.providerId), item);
    }
    if (uniqueProviders.size === MAX_RECOMMENDED_PROVIDERS) break;
  }
  return Array.from(uniqueProviders.values());
}

export default function AIRecommendedProviders() {
  const [selectedCity, setSelectedCity] = useState(null);
  const [isLocationResolved, setIsLocationResolved] = useState(false);
  const [locationNotice, setLocationNotice] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [usingGlobalFallback, setUsingGlobalFallback] = useState(false);

  useEffect(() => {
    let active = true;

    customerService
      .getProfile()
      .then((response) => {
        if (!active) return;
        const data = response?.data || response || {};
        const customer = data.customer_profile || {};
        const city = String(customer.profile_details?.address?.city || "").trim();
        setSelectedCity(city || "All");
        if (!city) {
          setLocationNotice(
            "No city is set in your profile. Showing the highest-rated providers across all locations."
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setSelectedCity("All");
        setLocationNotice(
          "Could not load your profile location. Showing the highest-rated providers across all locations."
        );
      })
      .finally(() => {
        if (active) setIsLocationResolved(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isLocationResolved || !selectedCity) return;
    let active = true;

    async function loadRecommendations() {
      try {
        const response = await aiService.getRecommendations({
          limit: MAX_RECOMMENDATION_CANDIDATES,
          sortBy: "rating",
          ...(selectedCity !== "All" ? { location: selectedCity } : {})
        });
        if (!active) return;

        let candidates = Array.isArray(response?.data?.recommendations)
          ? response.data.recommendations
          : [];
        let usedFallback = false;

        if (selectedCity !== "All" && candidates.length === 0) {
          const fallbackResponse = await aiService.getRecommendations({
            limit: MAX_RECOMMENDATION_CANDIDATES,
            sortBy: "rating"
          });
          if (!active) return;
          candidates = Array.isArray(fallbackResponse?.data?.recommendations)
            ? fallbackResponse.data.recommendations
            : [];
          usedFallback = candidates.length > 0;
        }

        const results = getUniqueProviderRecommendations(candidates);
        setRecommendations(results);
        setUsingGlobalFallback(usedFallback && results.length > 0);
        setError("");
      } catch (err) {
        if (!active) return;
        setRecommendations([]);
        setUsingGlobalFallback(false);
        setError(err.message || "Recommendations unavailable right now.");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadRecommendations();

    return () => {
      active = false;
    };
  }, [selectedCity, isLocationResolved]);

  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-card sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-bold text-brand">
            <span>✨</span>
            <span>AI Recommendations</span>
          </span>
          <h2 className="mt-1.5 text-lg font-extrabold text-ink">
            Recommended providers for you
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {usingGlobalFallback
              ? `No providers found in ${selectedCity}; showing top-rated providers across all locations`
              : selectedCity && selectedCity !== "All"
                ? `Top-rated providers serving ${selectedCity}`
                : "Top-rated providers across all locations"}
          </p>
          {locationNotice && selectedCity === "All" && (
            <p role="status" className="mt-1 text-xs text-amber-700">
              {locationNotice}
            </p>
          )}
        </div>

        <div>
          <Link
            href="/customer/providerlist"
            className="text-xs font-bold text-brand hover:text-brand-hover"
          >
            AI Search →
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-44 animate-pulse rounded-2xl border border-slate-100 bg-slate-50 p-4"
            />
          ))}
        </div>
      ) : recommendations.length === 0 ? (
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-6 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No active provider recommendations found{selectedCity !== "All" ? ` in ${selectedCity}` : ""}.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Update your profile location or try AI Search to find providers.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {recommendations.map((item) => (
            <AIRecommendationCard
              key={item.providerId}
              item={item}
            />
          ))}
        </div>
      )}
    </section>
  );
}
