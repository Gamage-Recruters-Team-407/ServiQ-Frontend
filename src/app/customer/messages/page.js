import MessagingWorkspace from "@/components/messaging/MessagingWorkspace";

export default async function CustomerMessagesPage({ searchParams }) {
  const params = await searchParams;
  const bookingId = Array.isArray(params?.bookingId) ? params.bookingId[0] : params?.bookingId;

  return <MessagingWorkspace counterpartLabel="Provider" initialBookingId={bookingId || ""} />;
}
