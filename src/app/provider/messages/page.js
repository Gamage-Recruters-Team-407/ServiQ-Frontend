import MessagingWorkspace from "@/components/messaging/MessagingWorkspace";

export default async function ProviderMessagesPage({ searchParams }) {
  const params = await searchParams;
  const bookingId = Array.isArray(params?.bookingId) ? params.bookingId[0] : params?.bookingId;

  return <MessagingWorkspace counterpartLabel="Customer" initialBookingId={bookingId || ""} />;
}
