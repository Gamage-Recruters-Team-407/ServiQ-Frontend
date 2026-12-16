import { apiClient } from "./api";

function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (
      value !== undefined &&
      value !== null &&
      value !== "" &&
      value !== "All Statuses" &&
      value !== "all"
    ) {
      searchParams.set(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export const payoutService = {
  getDashboard: (months = 6) =>
    apiClient(`/providers/me/payouts/dashboard?months=${encodeURIComponent(months)}`),

  getEligibility: () =>
    apiClient("/providers/me/payouts/eligibility"),

  requestPayout: (payoutData) =>
    apiClient("/providers/me/payouts/request", {
      method: "POST",
      body: payoutData
    }),

  getPayoutHistory: (_providerId, filters = {}) => {
    const qs = buildQueryString(filters);
    return apiClient(`/providers/me/payouts/history${qs}`);
  },

  getPayoutById: (payoutId) =>
    apiClient(`/providers/me/payouts/${encodeURIComponent(payoutId)}`)
};