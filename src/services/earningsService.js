import { apiClient } from "./api";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

// "me" lets the backend resolve the logged-in provider from the JWT.
const buildQuery = (params = {}) => {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
  );
  const query = new URLSearchParams(clean).toString();
  return query ? `?${query}` : "";
};

export const earningsService = {
  // GET /providers/me/earnings?status=&from=&to=&search=&page=&limit=&sort=
  getProviderEarnings: (providerId = "me", params = {}) =>
    apiClient(`/providers/${providerId}/earnings${buildQuery(params)}`),

  // GET /providers/me/earnings/summary?period=last7|last30|month|custom|all&from=&to=
  getEarningsSummary: (providerId = "me", params = {}) =>
    apiClient(`/providers/${providerId}/earnings/summary${buildQuery(params)}`),

  // GET /providers/me/earnings/:earningsId
  getEarningDetail: (earningId, providerId = "me") =>
    apiClient(`/providers/${providerId}/earnings/${earningId}`),

  // kept for backward compatibility
  getEarningsById: (earningId, providerId = "me") =>
    apiClient(`/providers/${providerId}/earnings/${earningId}`),

  // GET /providers/me/earnings/export  -> returns the CSV text (page triggers the download)
  async exportCsv(providerId = "me", params = {}) {
    const token = typeof window !== "undefined" ? localStorage.getItem("serviq_token") : null;
    const res = await fetch(`${API_BASE_URL}/providers/${providerId}/earnings/export${buildQuery(params)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || `Export failed with status ${res.status}`);
    }
    return res.text();
  }
};
