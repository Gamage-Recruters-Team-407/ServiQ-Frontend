"use client";

import React, { useState } from "react";
import Link from "next/link";
import { aiService } from "@/services/aiService";
import { formatCurrency } from "@/utils/formatters";
import AIRecommendationCard from "./AIRecommendationCard";

const SAMPLE_PROMPTS = [
  "Urgent pipe leak plumber in Colombo under 5000 LKR",
  "Certified electrician in Kandy",
  "Deep home cleaning under 8000 LKR this weekend",
  "AC repair in Galle"
];

export default function AISearchPanel() {
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchResult, setSearchResult] = useState(null);
  const [feedbackMap, setFeedbackMap] = useState({});

  async function runAISearch(rawText) {
    const trimmed = String(rawText || "").trim();
    if (trimmed.length < 2) {
      setError("Please enter at least 2 characters to search.");
      return;
    }

    setError("");
    setIsLoading(true);
    try {
      const response = await aiService.search(trimmed, { maxResults: 6 });
      setSearchResult(response?.data || null);
    } catch (err) {
      setError(err.message || "AI search is temporarily unavailable. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRemoveFilter(fieldToRemove) {
    if (!searchResult?.intent) return;
    const nextIntent = {
      ...searchResult.intent,
      [fieldToRemove]: null
    };

    setIsLoading(true);
    setError("");
    try {
      const response = await aiService.getRecommendations({
        category: nextIntent.category,
        location: nextIntent.location,
        maxBudget: nextIntent.maxBudget,
        limit: 6
      });
      const recData = response?.data || {};
      setSearchResult({
        intent: nextIntent,
        results: recData.recommendations || [],
        totalFound: recData.totalFound || 0,
        fallbackUsed: Boolean(recData.fallbackUsed)
      });
    } catch (err) {
      setError(err.message || "Unable to refine filters right now.");
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    runAISearch(query);
  }

  function handlePromptClick(sample) {
    setQuery(sample);
    runAISearch(sample);
  }

  function handleReset() {
    setQuery("");
    setError("");
    setSearchResult(null);
  }

  function handleFeedback(serviceId, vote) {
    setFeedbackMap((prev) => ({ ...prev, [serviceId]: vote }));
  }

  const intent = searchResult?.intent;
  const results = searchResult?.results || [];

  return (
    <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
      <div className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 via-white to-amber-50 p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
              <span>✨</span>
              <span>AI-Assisted Smart Search</span>
            </span>
            <h2 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
              Describe what you need in plain English
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Include your service, city, budget, or urgency and ServiQ will match verified providers.
            </p>
          </div>
          {searchResult && (
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Clear AI Results
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Urgent plumber in Colombo under 5000 LKR tomorrow"
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="rounded-xl bg-orange-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:opacity-60"
          >
            {isLoading ? "Searching..." : "Search with AI"}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Try:</span>
          {SAMPLE_PROMPTS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => handlePromptClick(sample)}
              className="rounded-full border border-orange-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-orange-400 hover:text-orange-700"
            >
              {sample}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {searchResult && (
          <div className="mt-6 space-y-4 border-t border-orange-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Detected Filters:
                </span>
                {intent?.category && (
                  <button
                    type="button"
                    onClick={() => handleRemoveFilter("category")}
                    title="Remove category filter"
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-700"
                  >
                    <span>Category: {intent.category}</span>
                    <span aria-hidden="true">×</span>
                  </button>
                )}
                {intent?.location && (
                  <button
                    type="button"
                    onClick={() => handleRemoveFilter("location")}
                    title="Remove location filter"
                    className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-medium text-orange-800 hover:bg-orange-200"
                  >
                    <span>Location: {intent.location}</span>
                    <span aria-hidden="true">×</span>
                  </button>
                )}
                {intent?.maxBudget && (
                  <button
                    type="button"
                    onClick={() => handleRemoveFilter("maxBudget")}
                    title="Remove budget filter"
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-200"
                  >
                    <span>Budget: ≤ {formatCurrency(intent.maxBudget)}</span>
                    <span aria-hidden="true">×</span>
                  </button>
                )}
                {intent?.urgency && intent.urgency !== "normal" && (
                  <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-medium capitalize text-rose-800">
                    Urgency: {intent.urgency}
                  </span>
                )}
                {intent?.preferredTimeframe && (
                  <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-medium capitalize text-sky-800">
                    When: {intent.preferredTimeframe}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    searchResult.fallbackUsed
                      ? "bg-amber-100 text-amber-800"
                      : "bg-indigo-100 text-indigo-800"
                  }`}
                >
                  {searchResult.fallbackUsed ? "Standard Match Fallback" : "Gemini AI Ranked"}
                </span>
                {results.length >= 2 && (
                  <Link
                    href="/services/compare"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Compare Matches
                  </Link>
                )}
              </div>
            </div>

            {results.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  No active provider listings matched those exact criteria yet.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Click × on any filter chip above or browse all available categories below.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {results.map((item) => (
                  <AIRecommendationCard
                    key={item.serviceId}
                    item={item}
                    feedbackVote={feedbackMap[item.serviceId]}
                    onFeedback={handleFeedback}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
