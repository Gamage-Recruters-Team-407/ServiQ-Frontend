"use client";

import React, { useCallback, useEffect, useState } from "react";
import { aiService } from "@/services/aiService";

function MetricCard({ label, value, hint, tone = "slate" }) {
  const tones = {
    slate: "border-slate-200 bg-white text-slate-900",
    orange: "border-orange-200 bg-orange-50 text-orange-900",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-900",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    rose: "border-rose-200 bg-rose-50 text-rose-900"
  };

  return (
    <div className={`rounded-2xl border p-5 shadow-sm ${tones[tone] || tones.slate}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-75">{label}</p>
      <p className="mt-2 text-2xl font-extrabold">{value}</p>
      {hint && <p className="mt-1 text-xs opacity-75">{hint}</p>}
    </div>
  );
}

export default function AdminAIMonitoringPage() {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchMonitoringData = useCallback(async () => {
    try {
      const response = await aiService.getMonitoring();
      return { data: response?.data || null, error: "" };
    } catch (err) {
      return { data: null, error: err.message || "Failed to load AI monitoring metrics." };
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchMonitoringData().then((result) => {
      if (!active) return;
      setData(result.data);
      setError(result.error);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchMonitoringData]);

  async function handleRefresh() {
    setIsLoading(true);
    setError("");
    const result = await fetchMonitoringData();
    setData(result.data);
    setError(result.error);
    setIsLoading(false);
  }

  const metrics = data?.metrics || {};
  const cache = data?.cache || {};
  const recentEvents = data?.recentEvents || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="portal-title text-2xl font-bold text-slate-900">
            AI-Assisted Operations &amp; Monitoring
          </h1>
          <p className="portal-subtitle mt-1 text-sm text-slate-600">
            AI service availability, fallback rate, cache performance, and guardrail logs (SRS §25)
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={isLoading}
          className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
        >
          {isLoading ? "Refreshing..." : "Refresh Metrics"}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {data && (
        <>
          {/* Health Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase ${
                  data.status === "healthy"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {data.status || "unknown"}
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Active Provider: <span className="uppercase">{data.activeProvider}</span>
                </p>
                <p className="text-xs text-slate-500">Model: {data.model}</p>
              </div>
            </div>
            <div className="text-xs text-slate-600">
              Persisted Audit Records:{" "}
              <span className="font-bold text-slate-900">{data.auditLogsCount ?? 0}</span>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <MetricCard
              label="Total AI Requests"
              value={metrics.totalRequests ?? 0}
              hint={`Live AI: ${metrics.aiRequests ?? 0} • Cache Hits: ${metrics.cacheHits ?? 0}`}
              tone="orange"
            />
            <MetricCard
              label="Fallback Rate"
              value={`${Math.round((metrics.fallbackRate ?? 0) * 100)}%`}
              hint={`${metrics.fallbackRequests ?? 0} requests used heuristic fallback`}
              tone="amber"
            />
            <MetricCard
              label="Cache Hit Rate"
              value={`${Math.round((cache.hitRate ?? 0) * 100)}%`}
              hint={`Entries: ${cache.size ?? 0} / ${cache.maxEntries ?? 200}`}
              tone="emerald"
            />
            <MetricCard
              label="Avg Response Latency"
              value={`${metrics.averageLatencyMs ?? 0} ms`}
              hint="Across search, recommendations & assistant"
            />
            <MetricCard
              label="Blocked Guardrail Prompts"
              value={metrics.blockedRequests ?? 0}
              hint="Prompt injection & off-topic blocks"
              tone="rose"
            />
            <MetricCard
              label="Processing Errors"
              value={metrics.errorCount ?? 0}
              hint={`Error rate: ${Math.round((metrics.errorRate ?? 0) * 100)}%`}
            />
          </div>

          {/* Recent Events Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">Recent AI Operational Events</h2>
            </div>
            {recentEvents.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No AI operational events recorded yet in this server session.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Action</th>
                      <th className="px-4 py-3 font-semibold">Resource</th>
                      <th className="px-4 py-3 font-semibold">Outcome</th>
                      <th className="px-4 py-3 font-semibold">Source</th>
                      <th className="px-4 py-3 font-semibold">Latency</th>
                      <th className="px-4 py-3 font-semibold">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentEvents.map((ev, idx) => (
                      <tr key={`${ev.loggedAt}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium text-slate-900">{ev.action}</td>
                        <td className="px-4 py-3 text-slate-600">{ev.resourceType}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold ${
                              ev.outcome === "SUCCESS"
                                ? "bg-emerald-100 text-emerald-700"
                                : ev.outcome === "DENIED"
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {ev.outcome}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {ev.source} {ev.cacheHit ? "(cached)" : ""}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{ev.latencyMs} ms</td>
                        <td className="px-4 py-3 text-slate-500">
                          {new Date(ev.loggedAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
