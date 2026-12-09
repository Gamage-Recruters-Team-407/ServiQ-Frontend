"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { aiService } from "@/services/aiService";
import AIRecommendationCard from "./AIRecommendationCard";

const CITY_FILTERS = ["All", "Colombo", "Kandy", "Galle"];

export default function AIRecommendedProviders() {
  const [selectedCity, setSelectedCity] = useState("All");
  const [recommendations, setRecommendations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedbackMap, setFeedbackMap] = useState({});

  useEffect(() => {
    let active = true;
    const params = {
      limit: 3,
      ...(selectedCity !== "All" ? { location: selectedCity } : {})
    };

    aiService
      .getRecommendations(params)
      .then((res) => {
        if (!active) return;
        setRecommendations(res?.data?.recommendations || []);
        setError("");
        setIsLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setRecommendations([]);
        setError(err.message || "Recommendations unavailable right now.");
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedCity]);

  function handleCitySelect(city) {
    if (city === selectedCity) return;
    setIsLoading(true);
    setSelectedCity(city);
  }

  function handleFeedback(serviceId, vote) {
    setFeedbackMap((prev) => ({ ...prev, [serviceId]: vote }));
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
            Ranked by verification, customer ratings, and local coverage
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CITY_FILTERS.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => handleCitySelect(city)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                selectedCity === city
                  ? "bg-brand text-white"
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
              feedbackVote={feedbackMap[item.serviceId]}
              onFeedback={handleFeedback}
            />
          ))}
        </div>
      )}
    </section>
  );
}
