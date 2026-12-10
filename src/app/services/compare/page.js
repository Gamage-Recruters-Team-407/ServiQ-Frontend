import { Suspense } from "react";
import CompareClient from "./CompareClient";

export default function CompareProvidersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FFF7ED] px-5 py-10 text-[#0F172A]">
          <div className="mx-auto max-w-7xl rounded-2xl border border-[#E2E8F0] bg-white p-6 text-sm text-[#64748B]">
            Loading provider comparison...
          </div>
        </div>
      }
    >
      <CompareClient />
    </Suspense>
  );
}
