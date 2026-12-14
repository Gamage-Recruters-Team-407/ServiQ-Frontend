import ServiceProgressWorkspace from "@/components/provider/ServiceProgressWorkspace";

export default async function UpdateServiceProgressPage({ params }) {
  const { bookingId } = await params;
  return <ServiceProgressWorkspace bookingId={bookingId} />;
}
