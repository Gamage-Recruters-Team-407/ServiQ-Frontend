import Link from "next/link";

// A link to another module's page.
// If href is empty, it shows a disabled button with a short note under the label.
export default function ModuleLinkButton({ href, label, disabledHint = "", primary = false }) {
  const base = "rounded-lg px-4 py-2 text-center text-sm font-semibold";

  if (!href) {
    return (
      <button
        type="button"
        disabled
        title={disabledHint}
        className={`${base} cursor-not-allowed border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]`}
      >
        {label}
        {disabledHint && <span className="mt-0.5 block text-xs font-normal">{disabledHint}</span>}
      </button>
    );
  }

  return (
    <Link
      href={href}
      className={`${base} ${
        primary
          ? "bg-[#F97316] text-white hover:bg-[#EA580C]"
          : "border border-[#E2E8F0] text-[#0F172A] hover:border-[#F97316] hover:text-[#EA580C]"
      }`}
    >
      {label}
    </Link>
  );
}