import { apiClient } from "./api";

const PAYOUTS_URL = "/providers/me/payouts";

export const payoutService = {
  getDashboard: async (months) =>
    (await apiClient(`${PAYOUTS_URL}/dashboard?months=${encodeURIComponent(months)}`)).data,
  requestPayout: (payoutData) =>
    apiClient(`${PAYOUTS_URL}/request`, { method: "POST", body: payoutData }),
  getPayoutHistory: async () =>
    (await apiClient(`${PAYOUTS_URL}/history`)).data,
  getPayoutDetails: async (payoutId) =>
    (await apiClient(`${PAYOUTS_URL}/${encodeURIComponent(payoutId)}`)).data
};
