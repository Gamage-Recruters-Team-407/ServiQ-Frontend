"use client";

import React from "react";
import Link from "next/link";
import { formatCurrency } from "@/utils/formatters";

export default function AIRecommendationCard({
  item,
  feedbackVote,
  onFeedback
}) {
  const matchPercent = Math.min(99, Math.round((item.matchScore || 0) * 100));

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-orange-300">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-700">
            AI Match {matchPercent}%
          </span>
          {item.verificationStatus === "Verified" && (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              ✓ Verified
            </span>
          )}
        </div>

        <h3 className="mt-3 text-base font-bold text-slate-900">{item.serviceName}</h3>
        <p className="text-xs font-medium text-slate-600">{item.providerName}</p>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
          <span>
            ★ {Number(item.ratingAverage || 0).toFixed(1)} ({item.ratingCount || 0})
          </span>
          <span className="font-bold text-slate-900">
            {formatCurrency(item.priceAmount)}
          </span>
        </div>

        {Array.isArray(item.recommendationReasons) &&
          item.recommendationReasons.length > 0 && (
            <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2.5">
              {item.recommendationReasons.slice(0, 3).map((reason) => (
                <li key={reason} className="text-[11px] text-slate-600">
                  • {reason}
                </li>
              ))}
            </ul>
          )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        {onFeedback ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Helpful recommendation"
              onClick={() => onFeedback(item.serviceId, "up")}
              className={`rounded-lg border px-2 py-1 text-xs ${
                feedbackVote === "up"
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 text-slate-500 hover:bg-slate-50"
              }`}
            >
              👍
            </button>
            <button
              type="button"
              aria-label="Not helpful recommendation"
              onClick={() => onFeedback(item.serviceId, "down")}
              className={`rounded-lg border px-2 py-1 text-xs ${
                feedbackVote === "down"
                  ? "border-rose-500 bg-rose-50 text-rose-700"
                  : "border-slate-200 text-slate-500 hover:bg-slate-50"
              }`}
            >
              👎
            </button>
          </div>
        ) : (
          <span className="text-[11px] font-medium text-slate-400">
            {item.categoryName || "Verified Service"}
          </span>
        )}

        <div className="flex items-center gap-2">
          <Link
            href={`/services/${item.serviceId}`}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Details
          </Link>
          <Link
            href={`/bookings/new?providerId=${encodeURIComponent(item.providerId)}&serviceId=${encodeURIComponent(item.serviceId)}`}
            className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700"
          >
            Book
          </Link>
        </div>
      </div>
    </article>
  );
}
