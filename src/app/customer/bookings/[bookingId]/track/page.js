import ServiceJourney from "@/components/customer/ServiceJourney";

export default async function CustomerServiceTrackingPage({ params }) {
  const { bookingId } = await params;
  return <ServiceJourney bookingId={bookingId} screen="track" />;
}
