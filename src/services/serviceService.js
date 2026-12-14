import { apiClient } from "./api";

function buildQuery(params = {}) {
  const cleaned = Object.entries(params).filter(
    ([, v]) => v !== undefined && v !== null && v !== ""
  );
  const query = new URLSearchParams(cleaned).toString();
  return query ? `?${query}` : "";
}

export const serviceService = {
  // Categories (Public / Customer / Admin)
  getCategories: (params = {}) => apiClient(`/categories${buildQuery(params)}`),
  getCategoryById: (id) => apiClient(`/categories/${id}`),
  createCategory: (data) => apiClient("/categories", { method: "POST", body: data }),
  updateCategory: (id, data) => apiClient(`/categories/${id}`, { method: "PUT", body: data }),
  updateCategoryStatus: (id, status, reason = "") =>
    apiClient(`/categories/${id}/status`, {
      method: "PATCH",
      body: { status, ...(reason ? { reason } : {}) }
    }),
  deleteCategory: (id) => apiClient(`/categories/${id}`, { method: "DELETE" }),

  // Services Catalogue & Discovery
  getServices: (params = {}) => apiClient(`/services${buildQuery(params)}`),
  getServiceById: (id) => apiClient(`/services/${id}`),
  discoverProviders: (params = {}) => apiClient(`/providers/discover${buildQuery(params)}`),

  // Customer-facing provider catalog (Active + Verified + profile complete)
  getPublicProviders: () => apiClient("/publicproviders"),

  // Provider Comparison
  compareProviders: (providerIds = []) => {
    const ids = providerIds.join(",");
    return apiClient(`/providers/compare?ids=${ids}`);
  },

  // Provider Offerings & Admin Service Management
  getMyServices: (params = {}) => apiClient(`/services/mine${buildQuery(params)}`),
  getProviderServices: (providerId, params = {}) =>
    apiClient(`/providers/${providerId}/services${buildQuery(params)}`),
  createService: (data) => apiClient("/services", { method: "POST", body: data }),
  updateService: (id, data) => apiClient(`/services/${id}`, { method: "PUT", body: data }),
  updateServiceStatus: (id, status, reason = "") =>
    apiClient(`/services/${id}/status`, {
      method: "PATCH",
      body: { status, ...(reason ? { reason } : {}) }
    }),
  deleteService: (id) => apiClient(`/services/${id}`, { method: "DELETE" })
};
