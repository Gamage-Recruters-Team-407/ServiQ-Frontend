import { redirect } from "next/navigation";
import { COMPARE_PATH, parseIdList, withIds } from "@/components/compare/compareUtils";

export default async function LegacyComparePage({ searchParams }) {
  const { ids } = await searchParams;
  redirect(withIds(COMPARE_PATH, parseIdList(ids)));
}
