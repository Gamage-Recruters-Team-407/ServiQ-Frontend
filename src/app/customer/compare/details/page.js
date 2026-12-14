import ComparisonDetails from "./ComparisonDetails";
import { parseIdList } from "@/components/compare/compareUtils";

export default async function ProviderComparisonDetailsPage({ searchParams }) {
  const { ids } = await searchParams;
  return <ComparisonDetails initialIds={parseIdList(ids)} />;
}
