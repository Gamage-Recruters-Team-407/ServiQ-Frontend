import { apiClient } from "./api";

export const paymentService = {
  initiatePayment: (bookingId, paymentData) =>
    apiClient(`/payments/initiate`, {
      method: "POST",
      body: { booking_id: bookingId, ...paymentData }
    }),
  getPaymentStatus: (paymentId) => apiClient(`/payments/${paymentId}`),
  getPaymentHistory: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiClient(`/payments${query ? `?${query}` : ""}`);
  },
  requestRefund: (paymentId, reason) =>
    apiClient(`/payments/${paymentId}/refund`, {
      method: "POST",
      body: { reason }
    }),

  // Card booking payment + email OTP confirmation + transaction history
  initiateTransaction: (payload) =>
    apiClient(`/transactions/initiate`, {
      method: "POST",
      body: payload
    }),
  confirmTransaction: (payload) =>
    apiClient(`/transactions/confirm`, {
      method: "POST",
      body: payload
    }),
  resendTransactionCode: (payload) =>
    apiClient(`/transactions/resend-code`, {
      method: "POST",
      body: payload
    }),
  getTransactions: (email) => {
    const query = email ? `?email=${encodeURIComponent(email)}` : "";
    return apiClient(`/transactions${query}`);
  }
};
