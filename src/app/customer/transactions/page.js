"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CreditCard, CheckCircle2, Clock, XCircle, RefreshCw } from "lucide-react";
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
  const { user } = useAuth();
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
    loadTransactions();
  }, [user?.email]);

  const totalSpent = transactions
    .filter((t) => t.status === "Confirmed")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-brand">Payments &amp; Receipts</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Transaction History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View all your service booking payments and confirmation statuses.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadTransactions}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-bold text-ink hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <Link
            href="/services"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-hover"
          >
            + Book a service
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-line bg-white p-5 shadow-card">
          <p className="text-xs font-semibold text-slate-500">Total Transactions</p>
          <p className="mt-2 text-2xl font-extrabold text-ink">{transactions.length}</p>
        </article>
        <article className="rounded-2xl border border-line bg-white p-5 shadow-card">
          <p className="text-xs font-semibold text-slate-500">Confirmed Payments</p>
          <p className="mt-2 text-2xl font-extrabold text-[#15803D]">
            {transactions.filter((t) => t.status === "Confirmed").length}
          </p>
        </article>
        <article className="rounded-2xl border border-line bg-white p-5 shadow-card">
          <p className="text-xs font-semibold text-slate-500">Total Confirmed Spend</p>
          <p className="mt-2 text-2xl font-extrabold text-brand">
            LKR {totalSpent.toLocaleString("en-LK")}
          </p>
        </article>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-brand" />
            <h2 className="text-base font-extrabold text-ink">Recent Transactions</h2>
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
                      {txn.transaction_reference}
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
