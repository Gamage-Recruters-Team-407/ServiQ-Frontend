import Link from "next/link";
import { RefreshCw, Search } from "lucide-react";

// Pulsing placeholders shown while data is loading
export function SkeletonGrid({ count = 6 }) {
  return Array.from({ length: count }).map((_, i) => (
    <div
      key={i}
      aria-hidden="true"
      className="h-56 animate-pulse rounded-2xl border border-[#E2E8F0] bg-[#FFF7ED]"
    />
  ));
}

// Give either onAction (button) or href (link) for the action
export function EmptyState({ title, text, actionLabel, onAction, href }) {
  const buttonClass =
    "mt-5 inline-block rounded-lg bg-[#F97316] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#EA580C]";

  return (
    <div className="col-span-full flex flex-col items-center rounded-2xl border border-dashed border-[#FDBA74] bg-[#FFF7ED] px-6 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#FFEDD5] text-[#F97316]">
        <Search className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-bold text-[#0F172A]">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-[#64748B]">{text}</p>}

      {actionLabel && href && (
        <Link href={href} className={buttonClass}>
          {actionLabel}
        </Link>
      )}
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className={buttonClass}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", message, onRetry }) {
  return (
    <div
      role="alert"
      className="col-span-full flex flex-col items-center rounded-2xl border border-[#E2E8F0] bg-white px-6 py-14 text-center"
    >
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-2xl font-bold text-[#DC2626]">
        !
      </div>
      <h3 className="text-lg font-bold text-[#0F172A]">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[#64748B]">
        {message || "Please try again."}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#F97316] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#EA580C]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
      )}
    </div>
  );
}