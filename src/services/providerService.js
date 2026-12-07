// Frontend API client for the provider profile module.
// Match API_BASE and token handling with authService.js if they differ.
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

async function request(path, options = {}) {
  const token = typeof window !== "undefined" ? localStorage.getItem("serviq_token") : null;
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

export const providerService = {
  getMyProfile: () => request("/providers/me"),
  updateMyProfile: (body) => request("/providers/me", { method: "PUT", body: JSON.stringify(body) }),
  uploadPhoto: (file) => {
    const form = new FormData();
    form.append("photo", file);
    return request("/providers/me/photo", { method: "POST", body: form });
  },
  // TODO: point this at Dev4's categories endpoint. Returns [] if it is not available yet.
  getServiceCategories: async () => {
    try {
      const data = await request("/service-categories");
      const list = Array.isArray(data) ? data : data?.categories || data?.items || [];
      return list.map((c) => ({ id: String(c._id || c.id), name: c.name || c.category_name || c.title }));
    } catch {
      return [];
    }
  }
};