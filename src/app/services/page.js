import ServiceExplorer from "./ServiceExplorer";

export default async function ServicesPage({ searchParams }) {
  const params = await searchParams;
  const category = Array.isArray(params?.category) ? params.category[0] : params?.category || "";
  const query = Array.isArray(params?.q) ? params.q[0] : params?.q || "";

  return <ServiceExplorer initialCategory={category} initialQuery={query} />;
}
