import ServiceJourney from "@/components/customer/ServiceJourney";

export default async function CustomerCompletionDetailsPage({ params }) {
  const { id } = await params;
  return <ServiceJourney bookingId={id} screen="completion" />;
}
