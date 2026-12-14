import { apiClient } from "@/services/api";

export const getCustomerProviderList = async () => {
  try {
    const response = await apiClient("/publicproviders");

    return response;

  } catch (error) {
    console.error("Failed to fetch providers:", error);
    throw error;
  }
};