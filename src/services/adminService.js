import { apiClient } from "./api";

export const adminService = {
  getDashboardSummary: () => apiClient("/admin/dashboard/summary"),
  getAnalytics: (period = "30d") => apiClient(`/admin/analytics?period=${period}`),
  getUsers: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiClient(`/admin/users${query ? `?${query}` : ""}`);
  },
  getUserById: (userId) => apiClient(`/admin/users/${userId}`),
  updateUserStatus: (userId, status, reason) =>
    apiClient(`/admin/users/${userId}/status`, {
      method: "PATCH",
      body: { status, reason }
    }),
  reviewProviderVerification: (providerId, verification_status, reason) =>
    apiClient(`/admin/providers/${providerId}/verification`, {
      method: "PATCH",
      body: { verification_status, reason }
    }),
  getCommissionRules: () => apiClient("/admin/commission-rules"),
  createCommissionRule: (ruleData) =>
    apiClient("/admin/commission-rules", {
      method: "POST",
      body: ruleData
    }),
  getPayoutRequests: (status) =>
    apiClient(`/admin/payouts${status ? `?status=${status}` : ""}`),
  reviewPayout: (payoutId, action, reason) =>
    apiClient(`/admin/payouts/${payoutId}/review`, {
      method: "POST",
      body: { action, reason }
    }),
  getAuditLogs: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiClient(`/admin/audit-logs${query ? `?${query}` : ""}`);
  },
  getServices: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiClient(`/admin/services${query ? `?${query}` : ""}`);
  },
  updateServiceStatus: (serviceId, status, reason) =>
    apiClient(`/admin/services/${serviceId}/status`, {
      method: "PATCH",
      body: { status, reason }
    }),
  getCategories: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiClient(`/admin/categories${query ? `?${query}` : ""}`);
  },
  updateCategoryStatus: (categoryId, status, reason) =>
    apiClient(`/admin/categories/${categoryId}/status`, {
      method: "PATCH",
      body: { status, reason }
    })
};
