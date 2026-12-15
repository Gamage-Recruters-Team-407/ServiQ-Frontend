import { apiClient } from "./api";

function buildQuery(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      query.append(key, String(value));
    }
  });
  const text = query.toString();
  return text ? `?${text}` : "";
}

export const disputeService = {
  raiseDispute: (disputeData) =>
    apiClient("/disputes", { method: "POST", body: disputeData }),
  uploadEvidence: (disputeId, evidenceData) =>
    apiClient(`/disputes/${disputeId}/evidence`, { method: "POST", body: evidenceData }),
  getDisputeById: (disputeId) =>
    apiClient(`/disputes/${disputeId}`),
  getMyDisputes: (params = {}) =>
    apiClient(`/disputes/my-disputes${buildQuery(params)}`),
  getAllDisputes: (params = {}) =>
    apiClient(`/disputes/admin/all${buildQuery(params)}`),
  getStatistics: () =>
    apiClient("/disputes/admin/statistics"),
  getHistory: (disputeId) =>
    apiClient(`/disputes/${disputeId}/history`),
  updateStatus: (disputeId, status, description) =>
    apiClient(`/disputes/admin/${disputeId}/status`, {
      method: "PATCH",
      body: { status, description }
    }),
  addNote: (disputeId, note) =>
    apiClient(`/disputes/admin/${disputeId}/notes`, {
      method: "POST",
      body: { note }
    }),
  recordFindings: (disputeId, findings) =>
    apiClient(`/disputes/admin/${disputeId}/investigation`, {
      method: "POST",
      body: { findings }
    }),
  requestInformation: (disputeId, requested_from, message) =>
    apiClient(`/disputes/admin/${disputeId}/information-request`, {
      method: "POST",
      body: { requested_from, message }
    }),
  submitInformationResponse: (disputeId, request_id, response) =>
    apiClient(`/disputes/${disputeId}/information-response`, {
      method: "POST",
      body: { request_id, response }
    }),
  resolveDispute: (disputeId, data) =>
    apiClient(`/disputes/admin/${disputeId}/resolve`, {
      method: "POST",
      body: data
    }),
  closeDispute: (disputeId) =>
    apiClient(`/disputes/admin/${disputeId}/close`, { method: "PATCH" })
};
