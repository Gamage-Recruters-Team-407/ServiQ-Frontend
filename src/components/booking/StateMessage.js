// Shows loading / empty / error states in the same style on every booking page.
export default function StateMessage({ type = "empty", title, message, onRetry, children }) {
  const isError = type === "error";
  const defaultTitles = {
    loading: "Loading...",
    empty: "Nothing to show yet",
    error: "Something went wrong",
  };

  return (
    <div
      role={isError ? "alert" : "status"}
      className={`rounded-2xl border px-6 py-10 text-center ${
        isError ? "border-[#DC2626]/30 bg-red-50" : "border-[#E2E8F0] bg-white"
      }`}
    >
      {type === "loading" && (
        <div
          className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-[#FFEDD5] border-t-[#F97316]"
          aria-hidden="true"
        />
      )}

      <p className={`text-base font-semibold ${isError ? "text-[#DC2626]" : "text-[#0F172A]"}`}>
        {title || defaultTitles[type]}
      </p>

      {message && <p className="mt-1 text-sm text-[#64748B]">{message}</p>}

      {isError && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-[#EA580C]"
        >
          Try again
        </button>
      )}

      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}