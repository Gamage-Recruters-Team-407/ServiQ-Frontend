import ServiceJourney from "@/components/customer/ServiceJourney";

export default async function CustomerCompletionConfirmationPage({ params }) {
  const { id } = await params;
  return <ServiceJourney bookingId={id} screen="confirm" />;
}
