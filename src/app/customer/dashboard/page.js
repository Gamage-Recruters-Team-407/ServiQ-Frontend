
import Link from "next/link";
import CustomerIcon from "@/components/customer/CustomerIcon";
import AIRecommendedProviders from "@/components/ai/AIRecommendedProviders";

const stats = [
  {
    label: "Total bookings",
    value: "12",
    note: "+2 this month",
    icon: "calendar",
    tone: "orange",
  },
  {
    label: "Completed services",
    value: "9",
    note: "You're doing great!",
    icon: "check",
    tone: "green",
  },
  {
    label: "Average rating",
    value: "4.9",
    note: "From 8 reviews",
    icon: "star",
    tone: "amber",
  },
];

function StatCard({ label, value, note, icon, tone }) {
  const tones = {
    orange: "bg-orange-50 text-brand ring-orange-100",
    green: "bg-green-50 text-green-700 ring-green-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
  };

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 bg-gradient-to-b from-white via-white to-[#F8FAFC] p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.12),0_2px_4px_-1px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] transition-all duration-200 hover:-translate-y-1 hover:border-[#FED7AA] hover:border-b-[#F97316]/60 hover:shadow-[0_16px_30px_-8px_rgba(15,23,42,0.16),0_4px_10px_-2px_rgba(249,115,22,0.12)] sm:p-6">
      <span className={`absolute inset-x-0 top-0 h-1 ${
        tone === "green"
          ? "bg-gradient-to-r from-emerald-500 to-teal-400"
          : tone === "amber"
            ? "bg-gradient-to-r from-amber-500 to-amber-300"
            : "bg-gradient-to-r from-[#F97316] to-[#FB923C]"
      }`} />
      <div className="flex items-start justify-between gap-4 pt-1">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">{label}</p>

          <p className="mt-3 text-3xl font-extrabold tracking-tight text-ink tabular-nums sm:text-4xl">
            {value}
          </p>
        </div>

        <span
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl border shadow-[0_4px_10px_-2px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.85)] transition-transform duration-200 group-hover:scale-105 ${tones[tone]}`}
        >
          <CustomerIcon name={icon} size={22} />
        </span>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#F1F5F9] pt-3">
        <p className="truncate text-xs font-semibold text-slate-500">{note}</p>
        <span className={`h-2 w-2 shrink-0 rounded-full ${
          tone === "green" ? "bg-emerald-500" : tone === "amber" ? "bg-amber-500" : "bg-brand"
        }`} aria-hidden="true" />
      </div>
    </article>
  );
}

export default function CustomerDashboardPage() {
  return (
    <div className="space-y-7 pb-8">

      {/* DASHBOARD HEADER */}
      <section className="relative isolate overflow-hidden rounded-3xl border border-[#E2E8F0] bg-gradient-to-r from-white via-white to-[#FFF7ED] p-5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.18)] sm:p-7 lg:p-8">
        <div className="pointer-events-none absolute -right-14 -top-20 -z-10 h-64 w-64 rounded-full bg-orange-200/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-1/3 -z-10 h-48 w-48 rounded-full bg-orange-100/70 blur-3xl" />
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <div className="mb-3 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-brand shadow-[0_0_0_4px_rgba(249,115,22,0.12)]" />
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-brand">
              Customer Overview
            </p>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl lg:text-[42px]">
            Good morning, <span className="text-[#EA580C]">Kamal</span>
            <span className="ml-2" aria-hidden="true">☀️</span>
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">
            Welcome back! Here&apos;s an overview of your services and activities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
          <Link
            href="/customer/bookings"
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white/90 px-4 text-sm font-bold text-slate-700 shadow-sm transition hover:border-brand hover:bg-white hover:text-brand sm:flex-none"
          >
            My Bookings
          </Link>

          <Link
            href="/customer/services"
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-white shadow-[0_8px_16px_-6px_rgba(249,115,22,0.6)] transition hover:-translate-y-0.5 hover:bg-brand-hover sm:flex-none"
          >
            <span className="text-lg leading-none">+</span>
            Book a service
          </Link>
        </div>
        </div>
      </section>

      {/* STATISTICS */}
      <section aria-label="Booking overview">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-ink">
              Your Activity
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              A quick overview of your service activity.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {stats.map((stat) => (
            <StatCard key={stat.label} {...stat} />
          ))}
        </div>
      </section>

      {/* MAIN DASHBOARD CONTENT */}
      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(290px,0.85fr)]">

        {/* UPCOMING BOOKING */}
        <article className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-gradient-to-b from-white via-white to-[#F8FAFC] shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
            <div>
              <h2 className="text-lg font-extrabold text-ink">
                Upcoming Booking
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Your next service appointment
              </p>
            </div>

            <Link
              href="/customer/bookings"
              className="text-sm font-bold text-brand transition hover:text-brand-hover"
            >
              View all →
            </Link>
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-[#FED7AA] bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] text-2xl shadow-sm">
                  ⚡
                </div>

                <div>
                  <h3 className="font-bold text-ink">
                    Electrical wiring check
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    with Nimal Silva
                  </p>

                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <CustomerIcon name="calendar" size={15} />
                      Mon, Nov 30
                    </span>

                    <span className="inline-flex items-center gap-1.5">
                      <CustomerIcon name="clock" size={15} />
                      10:30 AM
                    </span>
                  </div>
                </div>
              </div>

              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 shadow-sm">
                Confirmed
              </span>
            </div>

            <div className="mt-6 rounded-xl border border-[#E2E8F0] bg-gradient-to-r from-[#F8FAFC] to-white p-4">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-2 text-sm text-slate-500">
                  <CustomerIcon
                    name="pin"
                    size={17}
                    className="mt-0.5 shrink-0 text-brand"
                  />
                  <span>24 Flower Road, Colombo 07</span>
                </div>

                <Link
                  href="/customer/bookings"
                  className="inline-flex items-center gap-1 text-sm font-bold text-brand transition hover:text-brand-hover"
                >
                  Booking details
                  <CustomerIcon name="chevron" size={16} />
                </Link>
              </div>
            </div>
          </div>
        </article>

        {/* SERVICE DISCOVERY CARD */}
        <article className="relative isolate flex min-h-[280px] flex-col overflow-hidden rounded-2xl border border-[#1E293B] bg-gradient-to-br from-[#0F172A] via-[#111C31] to-[#17243A] p-6 text-white shadow-[0_12px_28px_-12px_rgba(15,23,42,0.55)] sm:p-7">

          <div className="absolute -right-10 -top-14 -z-10 h-48 w-48 rounded-full bg-orange-500/20 blur-3xl" />

          <div className="absolute -bottom-12 right-10 -z-10 h-36 w-36 rounded-full bg-orange-400/20 blur-3xl" />

          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-orange-200">
            <span className="h-1.5 w-1.5 rounded-full bg-orange-400" />
            Your home, in good hands
          </span>

          <h2 className="mt-6 max-w-xs text-2xl font-extrabold leading-tight sm:text-3xl">
            Great service starts with the right professional.
          </h2>

          <p className="mt-3 max-w-xs text-sm leading-6 text-slate-300">
            Find trusted local experts, compare reviews, and book with confidence.
          </p>

          <div className="mt-auto pt-7">
            <Link
              href="/customer/services"
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-hover"
            >
              Explore services
              <CustomerIcon name="arrow" size={16} />
            </Link>
          </div>

          <div
            aria-hidden="true"
            className="absolute -bottom-5 right-3 -z-10 text-[110px] font-bold text-white opacity-[0.06]"
          >
            ✦
          </div>
        </article>
      </section>

      {/* TRANSACTION HISTORY */}
      <section className="flex flex-col justify-between gap-5 rounded-2xl border border-[#E2E8F0] bg-gradient-to-r from-white via-white to-[#FFF7ED]/60 p-5 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.12)] transition hover:shadow-md sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-start gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-[#FED7AA] bg-[#FFF7ED] text-brand shadow-sm">
            <CustomerIcon name="calendar" size={22} />
          </div>

          <div>
            <h2 className="text-lg font-extrabold text-ink">
              Transaction History
            </h2>

            <p className="mt-1 max-w-lg text-sm leading-6 text-slate-500">
              Review your card payments, confirmation statuses, and booking receipts.
            </p>
          </div>
        </div>

        <Link
          href="/customer/transactions"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#FED7AA] bg-white px-5 py-2.5 text-sm font-bold text-brand shadow-sm transition hover:border-brand hover:bg-brand hover:text-white"
        >
          View Transaction History
          <CustomerIcon name="arrow" size={16} />
        </Link>
      </section>

      {/* AI RECOMMENDATIONS */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-ink">
              Recommended for You
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Discover service professionals selected for you.
            </p>
          </div>

          <Link
            href="/customer/providerlist"
            className="text-sm font-bold text-brand transition hover:text-brand-hover"
          >
            Find providers →
          </Link>
        </div>

        <AIRecommendedProviders />
      </section>

    </div>
  );
}
