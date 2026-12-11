"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CreditCard, Lock, Mail, ShieldCheck, ArrowLeft } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { paymentService } from "@/services/paymentService";
import AnimatedCreditCard from "@/components/payments/AnimatedCreditCard";

function isValidLuhn(cardNumber) {
  const digits = String(cardNumber || "").replace(/\D/g, "");
  if (digits.length !== 16) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function detectCardBrand(digits) {
  if (/^4/.test(digits)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
  if (/^3[47]/.test(digits)) return "American Express";
  if (/^6(?:011|5)/.test(digits)) return "Discover";
  return "Card";
}

function isValidExpiry(expiry) {
  const match = /^(\d{2})\/(\d{2})$/.exec(String(expiry || "").trim());
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return year > currentYear || (year === currentYear && month >= currentMonth);
}

function formatCardNumber(value) {
  const digits = value.replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

function formatExpiry(value) {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function PaymentsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const [booking, setBooking] = useState(null);
  const [email, setEmail] = useState("");
  const [cardholderName, setCardholderName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [focusedField, setFocusedField] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const hasPrefilledRef = useRef(false);

  useEffect(() => {
    if (!user || hasPrefilledRef.current) return;
    if (user.email) {
      setEmail(user.email);
    }
    if (user.first_name || user.last_name) {
      setCardholderName(`${user.first_name || ""} ${user.last_name || ""}`.trim());
    }
    hasPrefilledRef.current = true;
  }, [user]);

  useEffect(() => {
    const serviceId = searchParams.get("serviceId");
    const serviceName = searchParams.get("serviceName");
    const providerName = searchParams.get("providerName");
    const priceParam = searchParams.get("price");

    if (serviceId && serviceName && providerName && priceParam) {
      setBooking({
        serviceId,
        serviceName,
        category: searchParams.get("category") || "Service",
        providerId: searchParams.get("providerId") || "",
        providerName,
        providerCity: searchParams.get("providerCity") || "",
        price: Number(priceParam) || 0,
        unit: searchParams.get("unit") || "service",
        currency: "LKR",
      });
      return;
    }

    if (typeof window !== "undefined") {
      try {
        const saved = sessionStorage.getItem("serviq_pending_booking");
        if (saved) {
          setBooking(JSON.parse(saved));
        }
      } catch {
        // Ignore invalid storage
      }
    }
  }, [searchParams]);

  const cardDigits = cardNumber.replace(/\D/g, "");
  const cardBrand = detectCardBrand(cardDigits);
  const serviceFee = Number(booking?.price || 0);
  const platformFee = Math.round(serviceFee * 0.05);
  const totalAmount = serviceFee + platformFee;

  const validation = useMemo(() => {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    const holderOk = cardholderName.trim().length >= 2;
    const cardOk = isValidLuhn(cardDigits);
    const expiryOk = isValidExpiry(expiry);
    const cvvOk = /^\d{3,4}$/.test(cvv.trim());
    return {
      emailOk,
      holderOk,
      cardOk,
      expiryOk,
      cvvOk,
      allValid: Boolean(booking && booking.price > 0 && emailOk && holderOk && cardOk && expiryOk && cvvOk),
    };
  }, [booking, email, cardholderName, cardDigits, expiry, cvv]);

  const handlePay = async (e) => {
    e.preventDefault();
    if (!validation.allValid || submitting) return;

    setError("");
    setSubmitting(true);
    try {
      const response = await paymentService.initiateTransaction({
        service_id: booking.serviceId,
        service_name: booking.serviceName,
        service_category: booking.category,
        provider_id: booking.providerId,
        provider_name: booking.providerName,
        provider_city: booking.providerCity,
        unit: booking.unit,
        amount: totalAmount,
        currency: booking.currency || "LKR",
        customer_email: email.trim(),
        cardholder_name: cardholderName.trim(),
        card_number: cardDigits,
        card_expiry: expiry.trim(),
        card_cvv: cvv.trim(),
      });

      const txn = response?.data;
      if (typeof window !== "undefined" && txn) {
        sessionStorage.setItem("serviq_pending_transaction", JSON.stringify(txn));
        localStorage.setItem("serviq_last_payment_email", email.trim().toLowerCase());
      }

      const qs = new URLSearchParams({
        txnId: String(txn.transaction_id),
        ref: String(txn.transaction_reference),
      }).toString();
      router.push(`/confirm-payment?${qs}`);
    } catch (err) {
      setError(err.message || "Unable to initiate payment. Please check your details and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!booking) {
    return (
      <div className="min-h-screen bg-[#FFF7ED] px-4 py-12 text-[#0F172A]">
        <div className="mx-auto max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-card">
          <h1 className="text-xl font-extrabold">No booking selected</h1>
          <p className="mt-2 text-sm text-[#64748B]">
            Please choose a service and provider first before proceeding to payment.
          </p>
          <Link
            href="/services"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#EA580C]"
          >
            Browse Services
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF7ED] text-[#0F172A]">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/" className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
            servi<span className="text-[#F97316]">Q</span>
          </Link>
          <Link
            href="/services"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#64748B] hover:text-[#EA580C]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Services
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8 sm:py-12">
        <div className="mb-6">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#EA580C]">
            Secure Checkout
          </p>
          <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">
            Complete your booking payment
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Enter your email and credit card details. We&apos;ll send a verification code to your email to confirm.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.9fr)]">
          {/* PAYMENT FORM */}
          <form
            onSubmit={handlePay}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-card sm:p-7"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
              <div className="flex items-center gap-2.5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF7ED] text-[#F97316]">
                  <CreditCard className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold">Card &amp; Contact Details</h2>
                  <p className="text-xs text-[#64748B]">Encrypted 256-bit SSL payment</p>
                </div>
              </div>
              {cardDigits.length > 0 && (
                <span className="rounded-full bg-[#FFF7ED] px-3 py-1 text-xs font-bold text-[#EA580C]">
                  {cardBrand}
                </span>
              )}
            </div>

            <div className="mt-5">
              <AnimatedCreditCard
                cardNumber={cardNumber}
                cardholderName={cardholderName}
                expiry={expiry}
                cvv={cvv}
                cardBrand={cardBrand}
                focusedField={focusedField}
              />
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {error}
              </div>
            )}

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#334155]">
                  Email address
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 focus-within:border-[#F97316]">
                  <Mail className="h-4 w-4 text-[#64748B]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onFocus={() => setFocusedField("email")}
                    onBlur={() => setFocusedField(null)}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-transparent text-sm outline-none"
                  />
                </div>
                {email.length > 0 && !validation.emailOk && (
                  <p className="mt-1 text-xs text-red-600">Enter a valid email address.</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155]">
                  Cardholder name
                </label>
                <input
                  type="text"
                  required
                  value={cardholderName}
                  onFocus={() => setFocusedField("holder")}
                  onBlur={() => setFocusedField(null)}
                  onChange={(e) => setCardholderName(e.target.value)}
                  placeholder="Kamal Perera"
                  className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F97316]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155]">
                  Credit card number
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={19}
                  required
                  value={cardNumber}
                  onFocus={() => setFocusedField("number")}
                  onBlur={() => setFocusedField(null)}
                  onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                  placeholder="4532 0151 1283 0366"
                  className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm tracking-wider outline-none focus:border-[#F97316]"
                />
                {cardDigits.length > 0 && !validation.cardOk && (
                  <p className="mt-1 text-xs text-red-600">
                    Enter a valid credit card number.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#334155]">
                    Expiry date (MM/YY)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={expiry}
                    onFocus={() => setFocusedField("expiry")}
                    onBlur={() => setFocusedField(null)}
                    onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                    placeholder="12/28"
                    className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F97316]"
                  />
                  {expiry.length > 0 && !validation.expiryOk && (
                    <p className="mt-1 text-xs text-red-600">Use valid future MM/YY.</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155]">
                    CVV
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={cvv}
                    onFocus={() => setFocusedField("cvv")}
                    onBlur={() => setFocusedField(null)}
                    onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="123"
                    className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm outline-none focus:border-[#F97316]"
                  />
                  {cvv.length > 0 && !validation.cvvOk && (
                    <p className="mt-1 text-xs text-red-600">Enter 3 or 4 digits.</p>
                  )}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={!validation.allValid || submitting}
              className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-extrabold transition ${
                validation.allValid && !submitting
                  ? "bg-[#F97316] text-white shadow-sm hover:bg-[#EA580C] cursor-pointer"
                  : "cursor-not-allowed bg-slate-200 text-slate-500"
              }`}
            >
              <Lock className="h-4 w-4" />
              {submitting
                ? "Sending Confirmation Code..."
                : `Pay LKR ${totalAmount.toLocaleString("en-LK")}`}
            </button>
          </form>

          {/* BOOKING SUMMARY */}
          <aside className="h-fit rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-card">
            <h2 className="text-lg font-extrabold">Booking Summary</h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Review your selected service and pricing
            </p>

            <div className="mt-5 space-y-3 rounded-xl bg-[#FFF7ED] p-4 border border-[#FDBA74]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#EA580C]">
                    {booking.category}
                  </p>
                  <h3 className="text-base font-extrabold text-[#0F172A]">
                    {booking.serviceName}
                  </h3>
                </div>
              </div>
              <div className="border-t border-[#FDBA74]/60 pt-3 text-xs text-[#475569] space-y-1.5">
                <p>
                  <span className="font-semibold text-[#0F172A]">Provider:</span>{" "}
                  {booking.providerName}
                </p>
                {booking.providerCity && (
                  <p>
                    <span className="font-semibold text-[#0F172A]">Location:</span>{" "}
                    {booking.providerCity}
                  </p>
                )}
                <p>
                  <span className="font-semibold text-[#0F172A]">Rate type:</span>{" "}
                  per {booking.unit}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2 border-t border-[#E2E8F0] pt-4 text-sm">
              <div className="flex items-center justify-between text-[#64748B]">
                <span>Service fee</span>
                <span>LKR {serviceFee.toLocaleString("en-LK")}</span>
              </div>
              <div className="flex items-center justify-between text-[#64748B]">
                <span>Platform fee (5%)</span>
                <span>LKR {platformFee.toLocaleString("en-LK")}</span>
              </div>
              <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-base font-extrabold text-[#0F172A]">
                <span>Total</span>
                <span className="text-[#EA580C]">
                  LKR {totalAmount.toLocaleString("en-LK")}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-[#64748B]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
              <span>
                You will receive a 6-digit confirmation code at your email before the transaction is finalized.
              </span>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default function PaymentsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FFF7ED] p-8 text-center text-sm text-[#64748B]">
          Loading checkout...
        </div>
      }
    >
      <PaymentsContent />
    </Suspense>
  );
}
