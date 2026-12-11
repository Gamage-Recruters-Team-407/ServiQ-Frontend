import CompareProviders from "./CompareProviders";
import { parseIdList } from "@/components/compare/compareUtils";

export default async function CompareProvidersPage({ searchParams }) {
  const { ids } = await searchParams;
  return <CompareProviders initialIds={parseIdList(ids)} />;
}
