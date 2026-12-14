import MessagingWorkspace from "@/components/messaging/MessagingWorkspace";

export default async function ProviderMessagesPage({ searchParams }) {
  const params = await searchParams;
  const bookingId = Array.isArray(params?.bookingId) ? params.bookingId[0] : params?.bookingId;
  const participantName = Array.isArray(params?.participantName)
    ? params.participantName[0]
    : params?.participantName;

  return (
    <MessagingWorkspace
      counterpartLabel="Customer"
      initialBookingId={bookingId || ""}
      initialParticipantName={participantName || ""}
    />
  );
}
