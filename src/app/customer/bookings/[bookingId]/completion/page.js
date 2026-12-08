import ServiceJourney from "@/components/customer/ServiceJourney";

export default async function CustomerCompletionDetailsPage({ params }) {
  const { bookingId } = await params;
  return <ServiceJourney bookingId={bookingId} screen="completion" />;
}
