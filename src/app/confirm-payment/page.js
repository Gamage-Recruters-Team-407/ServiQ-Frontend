"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Mail, RefreshCw, ShieldCheck, ArrowRight } from "lucide-react";
import { paymentService } from "@/services/paymentService";

function ConfirmPaymentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [txn, setTxn] = useState(null);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [confirmedData, setConfirmedData] = useState(null);

  useEffect(() => {
    const txnId = searchParams.get("txnId");
    const ref = searchParams.get("ref");
    if (typeof window !== "undefined") {
      try {
        const saved = sessionStorage.getItem("serviq_pending_transaction");
        if (saved) {
          const parsed = JSON.parse(saved);
          setTxn(parsed);
          return;
        }
      } catch {
        // Ignore storage error
      }
    }
    if (txnId || ref) {
      setTxn({
        transaction_id: txnId,
        transaction_reference: ref,
      });
    }
  }, [searchParams]);

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim()) || submitting) return;

    setError("");
    setInfoMessage("");
    setSubmitting(true);
    try {
      const response = await paymentService.confirmTransaction({
        transaction_id: txn?.transaction_id,
        transaction_reference: txn?.transaction_reference,
        code: code.trim(),
      });
      setConfirmedData(response?.data || txn);
    } catch (err) {
      setError(err.message || "Invalid confirmation code. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resending || !txn) return;
    setError("");
    setInfoMessage("");
    setResending(true);
    try {
      await paymentService.resendTransactionCode({
        transaction_id: txn.transaction_id,
        transaction_reference: txn.transaction_reference,
      });
      setInfoMessage("A new 6-digit confirmation code has been sent to your email.");
    } catch (err) {
      setError(err.message || "Unable to resend confirmation code.");
    } finally {
      setResending(false);
    }
  };

  if (!txn) {
    return (
      <div className="min-h-screen bg-[#FFF7ED] px-4 py-12 text-[#0F172A]">
        <div className="mx-auto max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-card">
          <h1 className="text-xl font-extrabold">No pending payment found</h1>
          <p className="mt-2 text-sm text-[#64748B]">
            Start a booking from our services page to proceed with payment.
          </p>
          <Link
            href="/services"
            className="mt-6 inline-flex items-center rounded-xl bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#EA580C]"
          >
            Go to Services
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF7ED] text-[#0F172A]">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4">
          <Link href="/" className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
            servi<span className="text-[#F97316]">Q</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#15803D]">
            <ShieldCheck className="h-4 w-4" /> Email Verification
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-5 py-12">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-card sm:p-8">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#FFF7ED] text-[#F97316]">
            <Mail className="h-7 w-7" />
          </div>

          <h1 className="mt-4 text-center text-2xl font-extrabold">
            Confirm your payment
          </h1>
          <p className="mt-2 text-center text-sm text-[#64748B]">
            We sent a 6-digit confirmation code to{" "}
            <span className="font-bold text-[#0F172A]">
              {txn.customer_email || "your email"}
            </span>
            . Enter it below to complete your booking.
          </p>

          {txn.dev_hint && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
              {txn.dev_hint}
            </div>
          )}

          {txn.service_name && (
            <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#475569] space-y-1">
              <div className="flex justify-between">
                <span>Reference</span>
                <span className="font-bold text-[#0F172A]">{txn.transaction_reference}</span>
              </div>
              {txn.booking_reference && (
                <div className="flex justify-between">
                  <span>Booking Ref</span>
                  <span className="font-bold text-[#0F172A]">{txn.booking_reference}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Service</span>
                <span className="font-bold text-[#0F172A]">{txn.service_name}</span>
              </div>
              {txn.provider_name && (
                <div className="flex justify-between">
                  <span>Provider</span>
                  <span className="font-bold text-[#0F172A]">{txn.provider_name}</span>
                </div>
              )}
              {txn.amount != null && (
                <div className="flex justify-between border-t border-[#E2E8F0] pt-2 text-sm font-extrabold text-[#EA580C]">
                  <span>Amount</span>
                  <span>
                    {txn.currency || "LKR"} {Number(txn.amount).toLocaleString("en-LK")}
                  </span>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          {infoMessage && (
            <div className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700">
              {infoMessage}
            </div>
          )}

          <form onSubmit={handleConfirm} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#334155]">
                6-digit confirmation code
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-4 py-3 text-center text-2xl font-extrabold tracking-[0.4em] outline-none focus:border-[#F97316]"
              />
            </div>

            <button
              type="submit"
              disabled={code.trim().length !== 6 || submitting}
              className={`w-full rounded-xl px-5 py-3.5 text-sm font-extrabold transition ${
                code.trim().length === 6 && !submitting
                  ? "bg-[#F97316] text-white shadow-sm hover:bg-[#EA580C] cursor-pointer"
                  : "cursor-not-allowed bg-slate-200 text-slate-500"
              }`}
            >
              {submitting ? "Verifying Code..." : "Confirm Payment"}
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="inline-flex items-center gap-1.5 font-bold text-[#EA580C] hover:underline disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {resending ? "Resending..." : "Resend code"}
            </button>
            <Link href="/payments" className="font-semibold text-[#64748B] hover:text-[#0F172A]">
              Change card or email
            </Link>
          </div>
        </div>
      </main>

      {/* TRANSACTION CONFIRMED POPUP */}
      {confirmedData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="txn-confirmed-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-7 text-center shadow-2xl">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-green-50 text-[#15803D]">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h2 id="txn-confirmed-title" className="mt-4 text-2xl font-extrabold text-[#0F172A]">
              Transaction Confirmed
            </h2>
            <p className="mt-2 text-sm text-[#64748B]">
              Your payment has been verified and your booking is confirmed.
            </p>

            <div className="mt-5 rounded-xl bg-[#FFF7ED] border border-[#FDBA74] p-4 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Reference</span>
                <span className="font-bold text-[#0F172A]">
                  {confirmedData.transaction_reference || txn.transaction_reference}
                </span>
              </div>
              {(confirmedData.booking_reference || txn.booking_reference) && (
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Booking Ref</span>
                  <span className="font-bold text-[#0F172A]">
                    {confirmedData.booking_reference || txn.booking_reference}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#64748B]">Service</span>
                <span className="font-bold text-[#0F172A]">
                  {confirmedData.service_name || txn.service_name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Amount Paid</span>
                <span className="font-extrabold text-[#EA580C]">
                  {confirmedData.currency || txn.currency || "LKR"}{" "}
                  {Number(confirmedData.amount ?? txn.amount ?? 0).toLocaleString("en-LK")}
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => router.push("/customer/transactions")}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] px-5 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#EA580C]"
              >
                Go to Transaction History
                <ArrowRight className="h-4 w-4" />
              </button>
              <Link
                href={
                  confirmedData.booking_id || txn.booking_id
                    ? `/customer/bookings/${confirmedData.booking_id || txn.booking_id}`
                    : "/services"
                }
                className="inline-flex w-full items-center justify-center rounded-xl border border-[#E2E8F0] px-5 py-2.5 text-xs font-bold text-[#475569] hover:bg-slate-50"
              >
                {confirmedData.booking_id || txn.booking_id ? "View Booking" : "Back to Services"}
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ConfirmPaymentPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FFF7ED] p-8 text-center text-sm text-[#64748B]">
          Loading confirmation...
        </div>
      }
    >
      <ConfirmPaymentContent />
    </Suspense>
  );
}
