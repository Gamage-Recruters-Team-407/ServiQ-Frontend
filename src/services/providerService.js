// Frontend API client for the provider module (profile, verification, admin controls).
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
const ORIGIN = API_BASE.replace(/\/api\/?$/, "");

export class ApiError extends Error {
  constructor(message, status, code, fieldErrors = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

// "/uploads/providers/x.jpg" -> full URL served by the backend
export const assetUrl = (path) => (!path ? null : path.startsWith("http") ? path : `${ORIGIN}${path}`);

const getToken = () => (typeof window !== "undefined" ? localStorage.getItem("serviq_token") : null);

async function request(path, options = {}) {
  const token = getToken();
  const isForm = options.body instanceof FormData;
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        ...(isForm ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
      }
    });
  } catch {
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0, "NETWORK_ERROR");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.message || "Something went wrong. Try again.", res.status, json.code, json.errors || []);
  return json.data;
}

// Documents are private and need the Authorization header, so fetch as a blob and open it in a new tab.
async function openPrivateFile(path) {
  const win = window.open("", "_blank");
  try {
    const token = getToken();
    const res = await fetch(`${API_BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new ApiError(json.message || "Could not open the document.", res.status, json.code);
    }
    const url = URL.createObjectURL(await res.blob());
    if (win) win.location.href = url;
    else window.open(url, "_blank");
  } catch (err) {
    if (win) win.close();
    throw err;
  }
}

export const providerService = {
  // ---- provider: dashboard ----
  getDashboardSummary: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") qs.set(k, v); });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request(`/providers/me/dashboard${suffix}`);
  },
  // ---- provider: profile ----
  getMyProfile: () => request("/providers/me"),
  updateMyProfile: (body) => request("/providers/me", { method: "PUT", body: JSON.stringify(body) }),
  uploadPhoto: (file) => {
    const form = new FormData();
    form.append("photo", file);
    return request("/providers/me/photo", { method: "POST", body: form });
  },

  // Active service categories (read-only endpoint in the provider module)
  getServiceCategories: async () => {
    try {
      const list = await request("/providers/categories");
      return (list || []).map((c) => ({ id: String(c.id || c._id), name: c.name }));
    } catch {
      return []; // the form then shows "Service categories are not available yet."
    }
  },

  // ---- provider: verification ----
  getMyVerification: () => request("/providers/me/verification"),
  submitVerification: (formData) => request("/providers/me/verification", { method: "POST", body: formData }),
  // Provider opens their OWN verification document
  openMyDocument: (docId) => openPrivateFile(`/providers/me/verification/documents/${docId}`),

  // ---- admin ----
  listProviders: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") qs.set(k, v); });
    return request(`/admin/providers?${qs.toString()}`);
  },
  getProviderDetail: (id) => request(`/admin/providers/${id}`),
  reviewVerification: (id, body) => request(`/admin/providers/${id}/verification`, { method: "PATCH", body: JSON.stringify(body) }),
  changeProviderStatus: (id, body) => request(`/admin/providers/${id}/status`, { method: "PATCH", body: JSON.stringify(body) }),
  // Admin opens any provider's document
  openDocument: (providerId, docId) => openPrivateFile(`/admin/providers/${providerId}/documents/${docId}`)
};