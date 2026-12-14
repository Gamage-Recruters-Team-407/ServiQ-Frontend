
import { apiClient } from "./api";

const BASE = "/schedules";

export const scheduleService = {
  // PROVIDER: Get own schedules
  getMySchedules: () =>
    apiClient(`${BASE}/me`),

  // PROVIDER: Create schedule
  createSchedule: (data) =>
    apiClient(`${BASE}/me`, {
      method: "POST",
      body: data,
    }),

  // PROVIDER: Update schedule
  updateSchedule: (scheduleId, data) =>
    apiClient(`${BASE}/me/${scheduleId}`, {
      method: "PUT",
      body: data,
    }),

  // PROVIDER: Delete schedule
  deleteSchedule: (scheduleId) =>
    apiClient(`${BASE}/me/${scheduleId}`, {
      method: "DELETE",
    }),

  // CUSTOMER: Get provider schedules
  getProviderSchedules: (providerId) =>
    apiClient(`${BASE}/provider/${providerId}`),
};
