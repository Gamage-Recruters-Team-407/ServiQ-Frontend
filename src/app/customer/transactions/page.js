"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CreditCard,
  CheckCircle2,
  Clock,
  XCircle,
  RefreshCw,
  Receipt,
  Wallet,
  Plus,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { paymentService } from "@/services/paymentService";

function StatusBadge({ status }) {
  if (status === "Confirmed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-[#15803D]">
        <CheckCircle2 className="h-3.5 w-3.5" /> Confirmed
      </span>
    );
  }
  if (status === "Failed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
        <XCircle className="h-3.5 w-3.5" /> Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
      <Clock className="h-3.5 w-3.5" /> {status || "Pending Verification"}
    </span>
  );
}

export default function CustomerTransactionsPage() {
  const { user, loading: authLoading } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTransactions = async () => {
    setLoading(true);
    setError("");
    try {
      const lastEmail =
        typeof window !== "undefined"
          ? localStorage.getItem("serviq_last_payment_email") || ""
          : "";
      const emailFilter = user?.email || lastEmail;
      const response = await paymentService.getTransactions(emailFilter);
      setTransactions(Array.isArray(response?.data) ? response.data : []);
    } catch (err) {
      setError(err.message || "Unable to load transaction history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    loadTransactions();
  }, [authLoading, user?.email]);

  const confirmedTransactions = transactions.filter((t) => t.status === "Confirmed");
  const confirmedCount = confirmedTransactions.length;
  const totalSpent = confirmedTransactions.reduce(
    (sum, t) => sum + Number(t.amount || 0),
    0
  );
  const confirmationRate =
    transactions.length > 0 ? Math.round((confirmedCount / transactions.length) * 100) : 0;

  const summaryCards = [
    {
      label: "Total Transactions",
      value: String(transactions.length),
      note: "All recorded payment attempts",
      Icon: Receipt,
      accent: "bg-sky-50 text-sky-600 border-sky-200/80",
      topBar: "from-sky-500 to-sky-400",
    },
    {
      label: "Confirmed Payments",
      value: String(confirmedCount),
      note: `${confirmationRate}% confirmation rate`,
      Icon: CheckCircle2,
      accent: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      topBar: "from-emerald-500 to-teal-400",
    },
    {
      label: "Total Confirmed Spend",
      value: `LKR ${totalSpent.toLocaleString("en-LK")}`,
      note: `Across ${confirmedCount} confirmed ${confirmedCount === 1 ? "payment" : "payments"}`,
      Icon: Wallet,
      accent: "bg-[#FFF7ED] text-[#EA580C] border-[#FED7AA]",
      topBar: "from-[#F97316] to-[#FB923C]",
    },
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#F97316]">
            Payments &amp; Receipts
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            Transaction <span className="text-[#F97316]">History</span>
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            View all your service booking payments and confirmation statuses.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadTransactions}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] border-b-[2px] border-b-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A] shadow-sm transition-all hover:border-[#FED7AA] hover:bg-[#FFF7ED] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            href="/services"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EA580C] border-b-[2px] border-b-[#C2410C] bg-gradient-to-b from-[#F97316] to-[#EA580C] px-4 py-2 text-sm font-semibold text-white shadow-[0_6px_14px_-4px_rgba(249,115,22,0.45)] transition-all hover:from-[#FB923C] hover:to-[#EA580C]"
          >
            <Plus className="h-4 w-4" />
            Book a service
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {summaryCards.map((card) => {
          const IconComp = card.Icon;
          return (
            <article
              key={card.label}
              className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 bg-gradient-to-b from-white via-white to-[#F8FAFC] p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.12),0_2px_4px_-1px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] transition-all duration-200 hover:-translate-y-1 hover:border-[#FED7AA] hover:border-b-[#F97316]/60 hover:shadow-[0_16px_30px_-8px_rgba(15,23,42,0.16),0_4px_10px_-2px_rgba(249,115,22,0.12)]"
            >
              <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${card.topBar}`} />
              <div className="flex items-start justify-between gap-3 pt-1">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    {card.label}
                  </span>
                  <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
                    <p className="text-2xl font-extrabold leading-none tracking-tight text-[#0F172A] sm:text-[28px]">
                      {card.value}
                    </p>
                  </div>
                </div>
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-[0_4px_10px_-2px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.85)] transition-transform duration-200 group-hover:scale-105 ${card.accent}`}
                >
                  <IconComp className="h-5 w-5" />
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3 text-xs">
                <span className="truncate font-medium text-[#64748B]">{card.note}</span>
              </div>
            </article>
          );
        })}
      </section>

      <section className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 bg-gradient-to-b from-white via-white to-[#F8FAFC] shadow-[0_8px_20px_-6px_rgba(15,23,42,0.12),0_2px_4px_-1px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)]">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#F97316] to-[#FB923C]" />
        <div className="flex items-center justify-between gap-3 border-b border-[#F1F5F9] px-5 py-4 pt-5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FED7AA] bg-[#FFF7ED] text-[#EA580C] shadow-[0_4px_10px_-2px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.85)]">
              <CreditCard className="h-4.5 w-4.5" />
            </span>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-[#0F172A]">Recent Transactions</h2>
              <span className="rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-0.5 text-xs font-semibold text-[#EA580C] tabular-nums">
                {transactions.length} {transactions.length === 1 ? "record" : "records"}
              </span>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading transactions...
          </div>
        ) : error ? (
          <div className="p-6 text-center text-sm font-medium text-red-600">
            {error}
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-600">
              No transactions found yet.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Book a service to see your payment receipts and confirmation history here.
            </p>
            <Link
              href="/services"
              className="mt-4 inline-flex items-center rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-hover"
            >
              Browse Services
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Reference</th>
                  <th className="px-5 py-3.5">Service &amp; Provider</th>
                  <th className="px-5 py-3.5">Card</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((txn) => (
                  <tr key={txn._id || txn.transaction_reference} className="hover:bg-orange-50/30">
                    <td className="whitespace-nowrap px-5 py-4 font-bold text-ink">
                      <p>{txn.transaction_reference}</p>
                      {txn.booking_reference && (
                        txn.booking_id ? (
                          <Link
                            href={`/customer/bookings/${txn.booking_id}`}
                            className="mt-0.5 inline-block text-[11px] font-semibold text-[#EA580C] hover:underline"
                          >
                            {txn.booking_reference}
                          </Link>
                        ) : (
                          <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                            {txn.booking_reference}
                          </p>
                        )
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-bold text-ink">{txn.service_name}</p>
                      <p className="text-xs text-slate-500">{txn.provider_name}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-600">
                      {txn.card_brand || "Card"} •••• {txn.card_last4 || "****"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
                      {txn.created_at
                        ? new Date(txn.created_at).toLocaleString("en-LK", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })
                        : "—"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 font-extrabold text-brand">
                      {txn.currency || "LKR"} {Number(txn.amount || 0).toLocaleString("en-LK")}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      <StatusBadge status={txn.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
