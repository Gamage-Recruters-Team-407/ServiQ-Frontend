// src/services/customerService.js
import { apiClient } from "./api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
const getToken = () => (typeof window !== "undefined" ? localStorage.getItem("serviq_token") : null);

export const customerService = {
  // Get Customer Profile
  getProfile: () => apiClient("/customers/profile", { method: "GET" }),

  // Update Customer Profile
  updateProfile: (data) =>
    apiClient("/customers/profile", { method: "PUT", body: data }),

  // Delete Customer Account
  deleteAccount: () =>
    apiClient("/customers/profile", { method: "DELETE" }),

  // Upload profile photo (multipart/form-data, field "photo"). Returns { avatar_url }.
  uploadPhoto: async (file) => {
    const form = new FormData();
    form.append("photo", file);
    const token = getToken();
    let res;
    try {
      res = await fetch(`${API_BASE}/customers/profile/photo`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form
      });
    } catch {
      throw new Error("Could not reach the server. Check your connection and try again.");
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.message || "Could not upload the photo.");
    return json.data;
  }
};