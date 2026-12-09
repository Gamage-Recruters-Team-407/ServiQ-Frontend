
import { apiClient } from "./api";

export const commissionService = {
  getRules: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiClient(`/commission-rules${query ? `?${query}` : ""}`);
  },

  getRule: (id) => apiClient(`/commission-rules/${id}`),

  createRule: (ruleData) =>
    apiClient("/commission-rules", {
      method: "POST",
      body: ruleData
    }),

  updateRule: (id, ruleData) =>
    apiClient(`/commission-rules/${id}`, {
      method: "PATCH",
      body: ruleData
    }),

  updateRuleStatus: (id, rule_status) =>
    apiClient(`/commission-rules/${id}/status`, {
      method: "PATCH",
      body: { rule_status }
    }),

  getCommissions: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiClient(`/commissions${query ? `?${query}` : ""}`);
  },

  getMyCommissions: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiClient(`/commissions/me${query ? `?${query}` : ""}`);
  },

  calculateCommission: (transactionData) =>
    apiClient("/commissions/calculate", {
      method: "POST",
      body: transactionData
    })
};
