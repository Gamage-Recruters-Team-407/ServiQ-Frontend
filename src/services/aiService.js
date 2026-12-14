import { apiClient } from "./api";

/**
 * Shared AI API service connecting ServiQ-Frontend to Dev 19 backend endpoints.
 */
export const aiService = {
  /**
   * Natural-language AI search and ranked provider matching.
   * POST /api/ai/search
   */
  search: (query, { location, maxResults } = {}) =>
    apiClient("/ai/search", {
      method: "POST",
      body: {
        query,
        ...(location ? { location } : {}),
        ...(maxResults ? { maxResults } : {})
      }
    }),

  /**
   * Provider recommendations by category, location, budget, or query.
   * GET /api/ai/recommendations
   */
  getRecommendations: (params = {}) => {
    const cleanParams = Object.entries(params).reduce((acc, [key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        acc[key] = String(value);
      }
      return acc;
    }, {});
    const query = new URLSearchParams(cleanParams).toString();
    return apiClient(`/ai/recommendations${query ? `?${query}` : ""}`);
  },

  /**
   * Multi-turn conversational search & support assistant.
   * POST /api/ai/assist
   */
  assist: ({ message, sessionId, history = [] } = {}) =>
    apiClient("/ai/assist", {
      method: "POST",
      body: {
        message,
        ...(sessionId ? { sessionId } : {}),
        history
      }
    }),

  /**
   * Admin AI operational health, cache, and fallback metrics.
   * GET /api/admin/ai-monitoring
   */
  getMonitoring: () => apiClient("/admin/ai-monitoring")
};
