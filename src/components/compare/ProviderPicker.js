"use client";

import { useMemo, useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { ProviderAvatar, Stars } from "./CompareUi";
import { MAX_COMPARE } from "./compareUtils";

export default function ProviderPicker({ open, onClose, catalog, loading, selectedIds, onAdd, onRemove }) {
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((p) =>
      [p.name, ...(p.service_categories || []).map((c) => c.name), ...(p.coverage_areas?.cities || [])]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [catalog, query]);

  if (!open) return null;

  const full = selectedIds.length >= MAX_COMPARE;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="provider-picker-title"
        className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] p-5">
          <div>
            <h2 id="provider-picker-title" className="text-lg font-bold text-[#0F172A]">
              Choose providers to compare
            </h2>
            <p className="text-sm text-[#64748B]">
              {selectedIds.length} of {MAX_COMPARE} slots filled
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-[#E2E8F0] p-4">
          <label className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] px-3 py-2 focus-within:border-[#F97316]">
            <Search className="h-4 w-4 text-[#94A3B8]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name, category or city"
              className="w-full text-sm outline-none"
            />
          </label>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {loading && <p className="text-sm text-[#64748B]">Loading providers...</p>}
          {!loading && !visible.length && <p className="text-sm text-[#64748B]">No providers match your search.</p>}
          {visible.map((p) => {
            const id = String(p.provider_id);
            const selected = selectedIds.includes(id);
            const provider = { name: p.name, profile_image: p.profile_image };
            return (
              <div key={id} className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] p-3">
                <ProviderAvatar provider={provider} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-[#0F172A]">{p.name}</p>
                  <p className="truncate text-xs text-[#64748B]">
                    {[p.service_categories?.[0]?.name, p.coverage_areas?.cities?.[0]].filter(Boolean).join(" · ") ||
                      p.provider_type}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-[#64748B]">
                    <Stars value={p.rating_average} size="h-3 w-3" />
                    {Number(p.rating_average || 0).toFixed(1)} ({p.rating_count || 0})
                  </div>
                </div>
                {selected ? (
                  <button
                    type="button"
                    onClick={() => onRemove(id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-3 py-1.5 text-xs font-semibold text-[#C2410C]"
                  >
                    <Check className="h-3.5 w-3.5" /> Selected
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={full}
                    onClick={() => onAdd(id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F97316] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    <Plus className="h-3.5 w-3.5" /> {full ? "Limit reached" : "Add"}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t border-[#E2E8F0] p-4 text-right">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#0F172A] px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
