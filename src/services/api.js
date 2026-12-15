const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export async function apiClient(endpoint, options = {}) {
  const { body, headers = {}, method = "GET", ...customConfig } = options;

  let token = null;
  if (typeof window !== "undefined") {
    token = localStorage.getItem("serviq_token");
  }

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const defaultHeaders = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers
  };

  const config = {
    method,
    headers: defaultHeaders,
    ...customConfig
  };

  if (body) {
    config.body = isFormData ? body : JSON.stringify(body);
  }

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const apiError = new Error(
        data.message || `Request failed with status ${response.status}`
      );
      apiError.status = response.status;
      apiError.code = data.code;
      apiError.errors = data.errors;
      throw apiError;
    }

    return data;
  } catch (error) {
    if (!error?.status || error.status >= 500) {
      console.warn(`API Error [${method} ${endpoint}]:`, error?.message || error);
    }
    throw error;
  }
}
