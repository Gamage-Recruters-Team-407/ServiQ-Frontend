// Previous / Next page controls. Hidden when there is only one page.
export default function Pagination({ page, totalPages, total, onChange, disabled = false }) {
  if (!totalPages || totalPages <= 1) return null;

  const buttonClass =
    "rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:bg-[#FFF7ED] disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <nav aria-label="Pagination" className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-[#64748B]">
        Page {page} of {totalPages}
        {typeof total === "number" ? ` · ${total} bookings` : ""}
      </p>
      <div className="flex gap-2">
        <button type="button" className={buttonClass} disabled={disabled || page <= 1} onClick={() => onChange(page - 1)}>
          Previous
        </button>
        <button type="button" className={buttonClass} disabled={disabled || page >= totalPages} onClick={() => onChange(page + 1)}>
          Next
        </button>
      </div>
    </nav>
  );
}