import { apiClient } from "./api";
import { bookingMock } from "./mock/bookingMock";

// true -> data comes from the mock file, false -> from the real backend
// Booking data source. Set this in .env.local, then restart `npm run dev`:
//   NEXT_PUBLIC_USE_MOCK_BOOKINGS=true  -> mock data (no backend needed)
//   NEXT_PUBLIC_USE_MOCK_BOOKINGS=false -> real backend and database (also the default if the line is missing)
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_BOOKINGS === "true";

// Builds "?a=1&b=2" and skips empty values (undefined, null, "")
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

const realBookingService = {
  // ---------- Customer ----------
  createBooking: (data) =>
    apiClient("/bookings", { method: "POST", body: data }),
  getBookings: (params = {}) =>
    apiClient(`/bookings${buildQuery(params)}`),
  getBookingById: (id) =>
    apiClient(`/bookings/${id}`),
  updateBooking: (id, changes) =>
    apiClient(`/bookings/${id}`, { method: "PATCH", body: changes }),
  cancelBooking: (id, reason) =>
    apiClient(`/bookings/${id}/cancel`, { method: "PATCH", body: { reason } }),

  // ---------- Provider ----------
  getProviderBookings: (params = {}) =>
    apiClient(`/provider/bookings${buildQuery(params)}`),
  // Assumption until leader confirms (question 7): provider uses GET /bookings/:id
  getProviderBookingById: (id) =>
    apiClient(`/bookings/${id}`),
  acceptBooking: (id) =>
    apiClient(`/provider/bookings/${id}/accept`, { method: "PATCH" }),
  rejectBooking: (id, reason) =>
    apiClient(`/provider/bookings/${id}/reject`, { method: "PATCH", body: { reason } }),

  // ---------- Admin ----------
  getAdminBookings: (params = {}) =>
    apiClient(`/admin/bookings${buildQuery(params)}`),
  getAdminBookingById: (id) =>
    apiClient(`/admin/bookings/${id}`),

  // ---------- Owned by other modules (Dev8 / Dev12) - left unchanged ----------
  rescheduleBooking: (id, scheduleData) =>
    apiClient(`/bookings/${id}/reschedule`, {
      method: "PATCH",
      body: scheduleData
    }),
  confirmCompletion: (id, notes = "") =>
    apiClient(`/bookings/${id}/complete`, {
      method: "POST",
      body: { notes }
    }),
  getServiceProgress: () => apiClient("/service-progress"),
  updateServiceProgress: (id, status, note = "") =>
    apiClient(`/service-progress/${id}`, {
      method: "PATCH",
      body: { status, note }
    }),
  confirmServiceCompletion: (id) =>
    apiClient(`/service-progress/${id}/confirm`, { method: "POST" })
};

export const isBookingMockMode = USE_MOCK;

export const bookingService = USE_MOCK
  ? { ...realBookingService, ...bookingMock }
  : realBookingService;