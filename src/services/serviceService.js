import { apiClient } from "./api";

export const serviceService = {
  // Discovery & Search
  getCategories: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiClient(`/categories${query ? `?${query}` : ""}`);
  },
  getServices: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiClient(`/services${query ? `?${query}` : ""}`);
  },
  getServiceById: (id) => apiClient(`/services/${id}`),
  discoverProviders: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiClient(`/providers/discover${query ? `?${query}` : ""}`);
  },

  // Customer-facing provider catalog (Active + Verified + profile complete)
  getPublicProviders: () => apiClient("/publicproviders"),
  
  // Provider Comparison
  compareProviders: (providerIds = []) => {
    const ids = providerIds.join(",");
    return apiClient(`/providers/compare?ids=${ids}`);
  },

  // Provider offerings
  getProviderServices: (providerId) => apiClient(`/providers/${providerId}/services`),
  createService: (data) => apiClient("/services", { method: "POST", body: data }),
  updateService: (id, data) => apiClient(`/services/${id}`, { method: "PUT", body: data }),
  deleteService: (id) => apiClient(`/services/${id}`, { method: "DELETE" })
};
