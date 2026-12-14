"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { providerService } from "@/services/providerService";
import StatusBadge from "@/components/provider/StatusBadge";
import ChangeStatusModal from "@/components/provider/ChangeStatusModal";

const TABS = [
  { key: "all", label: "All providers", count: "all" },
  { key: "Individual", label: "Individual", count: "individual" },
  { key: "Business", label: "Business", count: "business" },
  { key: "pending", label: "Pending verification", count: "pending_verification" }
];
const selectCls = "rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#F97316]";

export default function AdminProvidersPage() {
  const [tab, setTab] = useState("all");
  const [status, setStatus] = useState("");
  const [verification, setVerification] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusTarget, setStatusTarget] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    providerService
      .listProviders({
        type: tab === "Individual" || tab === "Business" ? tab : "",
        verification: tab === "pending" ? "Pending" : verification,
        status,
        search,
        page,
        limit: 10
      })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e) => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [tab, verification, status, search, page, reloadKey]);

  const changeTab = (key) => { setTab(key); setPage(1); };
  const items = data?.items || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Manage <span className="text-[#EA580C]">Providers</span></h1>
        <p className="text-sm text-[#64748B]">Review provider profiles, verify new providers and control their marketplace participation.</p>
      </div>

      <section className="rounded-xl border border-[#E2E8F0] bg-white">
        <div role="tablist" className="flex flex-wrap gap-5 border-b border-[#E2E8F0] px-5 pt-3">
          {TABS.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => changeTab(t.key)}
              className={`border-b-2 pb-3 text-sm font-semibold ${tab === t.key ? "border-[#F97316] text-[#0F172A]" : "border-transparent text-[#64748B] hover:text-[#0F172A]"}`}>
              {t.label}
              {data && <span className="ml-1.5 rounded-full bg-[#FFEDD5] px-2 py-0.5 text-xs text-[#B45309]">{data.counts[t.count]}</span>}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 border-b border-[#E2E8F0] p-4">
          <input type="search" aria-label="Search providers" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, email or city..." className={`${selectCls} min-w-64 flex-1`} />
          <select aria-label="Filter by account status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={selectCls}>
            <option value="">All statuses</option>
            {["Active", "Pending", "Inactive", "Suspended", "Restricted"].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select aria-label="Filter by verification" value={tab === "pending" ? "Pending" : verification} disabled={tab === "pending"}
            onChange={(e) => { setVerification(e.target.value); setPage(1); }} className={selectCls}>
            <option value="">All verification</option>
            {["Not Submitted", "Pending", "Verified", "Rejected"].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        {error && <p role="alert" className="m-4 rounded-lg bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">{error}</p>}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-[#FFF7ED] text-xs uppercase text-[#64748B]">
              <tr>
                {["Provider", "Type", "Category", "Rating", "Bookings", "Verification", "Status", "Actions"].map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={8} className="px-4 py-8 text-center text-[#64748B]">Loading providers...</td></tr>}
              {!loading && !error && items.length === 0 && <tr><td colSpan={8} className="px-4 py-8 text-center text-[#64748B]">No providers found.</td></tr>}
              {!loading && items.map((p) => (
                <tr key={p.id} className="border-t border-[#E2E8F0]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFEDD5] text-xs font-bold text-[#B45309]">{(p.name || "?").slice(0, 2).toUpperCase()}</span>
                      <div>
                        <p className="font-semibold text-[#0F172A]">{p.name}</p>
                        <p className="text-xs text-[#64748B]">{p.email}{p.city ? ` | ${p.city}` : ""}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{p.provider_type}</td>
                  <td className="px-4 py-3 text-[#64748B]">-</td>
                  <td className="px-4 py-3">{p.rating_average ? p.rating_average.toFixed(1) : "-"}</td>
                  <td className="px-4 py-3 text-[#64748B]">-</td>
                  <td className="px-4 py-3"><StatusBadge value={p.verification_status} /></td>
                  <td className="px-4 py-3"><StatusBadge value={p.account_status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Link href={`/admin/providers/${p.id}`} className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#FFF7ED]">View</Link>
                      <button onClick={() => setStatusTarget(p)} className="rounded-lg bg-[#FFEDD5] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#FDBA74]">Change status</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {data && (
          <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3 text-sm text-[#64748B]">
            <span>Showing {items.length} of {data.total} providers</span>
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage((n) => n - 1)} className="rounded-lg border border-[#E2E8F0] px-3 py-1 text-[#0F172A] disabled:opacity-40">Previous</button>
              <span>Page {data.page} of {data.total_pages}</span>
              <button disabled={page >= data.total_pages} onClick={() => setPage((n) => n + 1)} className="rounded-lg border border-[#E2E8F0] px-3 py-1 text-[#0F172A] disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </section>

      {statusTarget && (
        <ChangeStatusModal
          provider={statusTarget}
          onClose={() => setStatusTarget(null)}
          onDone={() => { setStatusTarget(null); setReloadKey((k) => k + 1); }}
        />
      )}
    </div>
  );
}