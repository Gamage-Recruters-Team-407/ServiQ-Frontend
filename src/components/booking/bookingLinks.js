// Links from booking pages to other modules.
// null = the other module is not ready yet, so the button is shown as disabled.
// When the developer gives the URL, replace null with a function, for example:
//   payment: (bookingId) => `/payments?booking_id=${encodeURIComponent(bookingId)}`,
export const BOOKING_LINKS = {
  payment: null, // Dev10 (Payments): "Pay now" on customer Booking Details
  customerChat: null, // Dev9 (Messages): "Message provider" on customer Booking Details
  providerChat: null, // Dev9 (Messages): "Message customer" on provider Booking Details
};