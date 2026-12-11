"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/services/api";

const PAGE_SIZE = 5;
const BUTTON = "rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-semibold text-[#9A3412] hover:bg-[#FFF7ED] disabled:opacity-50";
const REVIEW_DATE = new Intl.DateTimeFormat("en-LK", { dateStyle: "medium", timeZone: "Asia/Colombo" });

function formatReviewDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? REVIEW_DATE.format(date) : null;
}

function ProviderRecordPage({ providerId, kind, page, setPage }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const isServices = kind === "services";
  const label = isServices ? "services" : "published reviews";

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({ page, limit: PAGE_SIZE });
    if (isServices) query.set("providerId", providerId);
    const path = isServices ? "/admin/services" : `/reviews/providers/${encodeURIComponent(providerId)}`;

    apiClient(`${path}?${query}`)
      .then((response) => {
        if (!active) return;
        const records = isServices ? response.data : response.data?.reviews;
        const total = isServices ? response.pagination?.total : response.data?.total;
        if (!Array.isArray(records) || !Number.isInteger(total) || total < 0) {
          throw new Error(`Unable to load ${label}.`);
        }
        setResult({ records, total });
      })
      .catch((err) => {
        if (active) setError(err.message || `Unable to load ${label}.`);
      });
    return () => { active = false; };
  }, [providerId, isServices, page, label, attempt]);

  if (error) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p role="alert" className="text-xs text-[#DC2626]">{error}</p>
        <button type="button" className={BUTTON} onClick={() => { setError(""); setAttempt(attempt + 1); }}>Retry</button>
      </div>
    );
  }

  if (!result) return <p role="status" className="text-xs text-[#64748B]">Loading {label}...</p>;

  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  return (
    <div className="space-y-2">
      {result.records.length === 0 ? (
        <p className="text-xs text-[#64748B]">No {label} found for this provider.</p>
      ) : (
        <ul className="space-y-2">
          {result.records.map((record) => (
            <li key={isServices ? record._id : record.id} className="space-y-1 rounded-lg border border-[#E2E8F0] px-3 py-2">
              {isServices ? (
                <>
                  <p className="break-words font-medium text-[#0F172A]">{record.name}</p>
                  <p className="text-xs text-[#64748B]">{[record.categoryName, record.status].filter(Boolean).join(" · ")}</p>
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-[#0F172A]">{record.rating} / 5</p>
                    <span className="text-xs text-[#64748B]">{formatReviewDate(record.submittedAt)}</span>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-xs text-[#475569]">{record.text || "Rating only"}</p>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {(totalPages > 1 || page > 1) && (
        <nav aria-label={`${label} pages`} className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
          <button type="button" className={BUTTON} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {totalPages}</span>
          <button type="button" className={BUTTON} disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </div>
  );
}

export default function ProviderActivitySection({ providerId }) {
  const [kind, setKind] = useState(null);
  const [page, setPage] = useState(1);

  function toggle(nextKind) {
    setPage(1);
    setKind(kind === nextKind ? null : nextKind);
  }

  return (
    <section className="space-y-2 border-t border-[#E2E8F0] pt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BUTTON} aria-expanded={kind === "services"} onClick={() => toggle("services")}>View services</button>
        <button type="button" className={BUTTON} aria-expanded={kind === "reviews"} onClick={() => toggle("reviews")}>View reviews</button>
      </div>
      {kind && <ProviderRecordPage key={`${kind}:${page}`} providerId={providerId} kind={kind} page={page} setPage={setPage} />}
    </section>
  );
}
