import ServiceJourney from "@/components/customer/ServiceJourney";

export default async function CustomerServiceTrackingPage({ params }) {
  const { id } = await params;
  return <ServiceJourney bookingId={id} screen="track" />;
}
