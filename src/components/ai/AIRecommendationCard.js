"use client";

import React from "react";
import Link from "next/link";
import { formatCurrency } from "@/utils/formatters";

export default function AIRecommendationCard({ item }) {
  const matchPercent = Math.min(99, Math.round((item.matchScore || 0) * 100));

  return (
    <Link
      href={`/customer/providerlist?providerId=${encodeURIComponent(item.providerId)}`}
      aria-label={`View details for ${item.providerName}`}
      className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
    >
      <article className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-orange-300 hover:shadow-md">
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

          <h3 className="mt-3 text-base font-bold text-slate-900">{item.providerName}</h3>
          <p className="text-xs font-medium text-slate-600">
            Matched service: {item.serviceName}
          </p>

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
      </article>
    </Link>
  );
}
