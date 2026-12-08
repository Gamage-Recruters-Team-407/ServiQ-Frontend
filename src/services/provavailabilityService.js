
import { apiClient } from "./api";

const BASE_URL = "/availability";

// Provider: Get own availability
export const getMyAvailability = async (params = {}) => {
  const query = new URLSearchParams(params).toString();

  return await apiClient(
    `${BASE_URL}/me${query ? `?${query}` : ""}`
  );
};

// Provider: Create availability
export const createAvailability = async (data) => {
  return await apiClient(`${BASE_URL}/me`, {
    method: "POST",
    body: data,
  });
};

// Provider: Update availability
export const updateAvailability = async (id, data) => {
  return await apiClient(`${BASE_URL}/me/${id}`, {
    method: "PUT",
    body: data,
  });
};

// Provider: Delete availability
export const deleteAvailability = async (id) => {
  return await apiClient(`${BASE_URL}/me/${id}`, {
    method: "DELETE",
  });
};

// Customer: Get all public availability
export const getPublicAvailability = async (params = {}) => {
  const query = new URLSearchParams(params).toString();

  return await apiClient(
    `${BASE_URL}${query ? `?${query}` : ""}`
  );
};

// Customer: Get specific provider availability
export const getProviderAvailability = async (
  providerId,
  params = {}
) => {
  if (!providerId) {
    throw new Error("Provider ID is required.");
  }

  const query = new URLSearchParams(params).toString();

  const result = await apiClient(
    `${BASE_URL}/provider/${encodeURIComponent(providerId)}${
      query ? `?${query}` : ""
    }`
  );

  console.log("Provider availability API response:", result);

  return result;
};
