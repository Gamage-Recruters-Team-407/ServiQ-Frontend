// Links from booking pages to other modules.
// null = the other module is not ready yet, so the button is shown as disabled.
// When the developer gives the URL, replace null with a function, for example:
//   payment: (bookingId) => `/payments?booking_id=${encodeURIComponent(bookingId)}`,
function chatHref(portal, bookingId, participantName) {
  const params = new URLSearchParams({ bookingId: String(bookingId) });
  if (participantName) params.set("participantName", participantName);
  return `/${portal}/messages?${params.toString()}`;
}

export const BOOKING_LINKS = {
  payment: (bookingId) => `/payments?bookingId=${encodeURIComponent(bookingId)}`,
  customerChat: (bookingId, providerName) => chatHref("customer", bookingId, providerName),
  providerChat: (bookingId, customerName) => chatHref("provider", bookingId, customerName),
};