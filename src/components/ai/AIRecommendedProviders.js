"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { aiService } from "@/services/aiService";
import { customerService } from "@/services/customerService";
import AIRecommendationCard from "./AIRecommendationCard";

const CITY_FILTERS = ["All", "Colombo", "Kandy", "Galle"];

export default function AIRecommendedProviders() {
  const [selectedCity, setSelectedCity] = useState(null);
  const [profileCity, setProfileCity] = useState("");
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
        const matchingFilter = CITY_FILTERS.find(
          (filter) => filter.toLowerCase() === city.toLowerCase()
        );
        const resolvedCity = matchingFilter || city;

        setProfileCity(resolvedCity);
        setSelectedCity(resolvedCity || "All");
        if (!resolvedCity) {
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
          limit: 3,
          sortBy: "rating",
          ...(selectedCity !== "All" ? { location: selectedCity } : {})
        });
        if (!active) return;

        let results = Array.isArray(response?.data?.recommendations)
          ? response.data.recommendations
          : [];
        let usedFallback = false;

        if (selectedCity !== "All" && results.length === 0) {
          const fallbackResponse = await aiService.getRecommendations({
            limit: 3,
            sortBy: "rating"
          });
          if (!active) return;
          results = Array.isArray(fallbackResponse?.data?.recommendations)
            ? fallbackResponse.data.recommendations
            : [];
          usedFallback = results.length > 0;
        }

        setRecommendations(results);
        setUsingGlobalFallback(usedFallback);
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

  const cityFilters = [
    "All",
    ...(profileCity &&
    !CITY_FILTERS.some((city) => city.toLowerCase() === profileCity.toLowerCase())
      ? [profileCity]
      : []),
    ...CITY_FILTERS.slice(1)
  ];

  function handleCitySelect(city) {
    if (city === selectedCity) return;
    setIsLoading(true);
    setError("");
    setUsingGlobalFallback(false);
    setSelectedCity(city);
  }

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

        <div className="flex flex-wrap items-center gap-2">
          {cityFilters.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => handleCitySelect(city)}
              disabled={!isLocationResolved}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-2 ${
                selectedCity === city
                  ? "border border-orange-600 bg-orange-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {city}
            </button>
          ))}
          <Link
            href="/services"
            className="ml-2 text-xs font-bold text-brand hover:text-brand-hover"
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
            Try switching the city filter or use AI Smart Search on the Services page.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {recommendations.map((item) => (
            <AIRecommendationCard
              key={item.serviceId}
              item={item}
            />
          ))}
        </div>
      )}
    </section>
  );
}
