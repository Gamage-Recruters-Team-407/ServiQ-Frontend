"use client";

import ServiceDetailsPage from "@/app/services/[id]/page";

export default function CustomerServiceDetailsPage() {
  return (
    <ServiceDetailsPage
      basePath="/customer/services"
      showStandaloneHeader={false}
    />
  );
}
