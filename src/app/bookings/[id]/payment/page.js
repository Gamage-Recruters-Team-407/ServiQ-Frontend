import { redirect } from "next/navigation";

export default async function BookingPaymentPage({ params }) {
  const { id } = await params;
  redirect(`/payments?bookingId=${encodeURIComponent(id)}`);
}
