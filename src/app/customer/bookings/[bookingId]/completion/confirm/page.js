import ServiceJourney from "@/components/customer/ServiceJourney";

export default async function CustomerCompletionConfirmationPage({ params }) {
  const { bookingId } = await params;
  return <ServiceJourney bookingId={bookingId} screen="confirm" />;
}
