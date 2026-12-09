
import { redirect } from "next/navigation";
import ServiceExplorer from "./[id]/page";
import AISearchPanel from "@/components/ai/AISearchPanel";

// Match homepage category links to service details.
// These names match the existing ServiQ homepage links.
const categoryRoutes = {
  electrical: "electrical-repairs",
  electricalrepairs: "electrical-repairs",
  plumbing: "plumbing",
  airconditioning: "air-conditioning",
  acservicing: "air-conditioning",
  cleaning: "home-cleaning",
  homecleaning: "home-cleaning",
  carpentry: "carpentry",
  appliancerepair: "appliance-repair",
};

// The main ServiQ services route.
export default async function ServicesPage({ searchParams }) {
  const params = await searchParams;

  const category = Array.isArray(params?.category)
    ? params.category[0]
    : params?.category;

  // Normalize category names from the homepage.
  const normalizedCategory =
    typeof category === "string"
      ? category
          .trim()
          .toLowerCase()
          .replace(/[\s_-]/g, "")
      : "";

  // Open the relevant service when a homepage
  // category shortcut is used.
  const targetService = categoryRoutes[normalizedCategory];

  if (targetService) {
    redirect(`/services/${targetService}`);
  }

  // Show the complete existing Service Explorer.
  // This reuses the current service search, filters,
  // provider information and pricing interface.
  return (
    <>
      <AISearchPanel />
      <ServiceExplorer />
    </>
  );
}
