"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CreditCard,
  Lock,
  Mail,
  ShieldCheck,
  ArrowLeft,
  CheckCircle2,
  CalendarDays,
  MapPin,
  Briefcase,
  Sparkles,
  FileCheck2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { bookingService } from "@/services/bookingService";
import { paymentService } from "@/services/paymentService";
import {
  formatLocation,
  formatSchedule,
  getProviderLabel,
  getServiceLabel,
} from "@/components/booking/bookingHelpers";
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
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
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
    const bookingIdParam = searchParams.get("bookingId") || searchParams.get("booking_id");
    if (bookingIdParam) {
      let active = true;
      setBookingLoading(true);
      setBookingError("");
      bookingService
        .getBookingById(bookingIdParam)
        .then((res) => {
          if (!active) return;
          const b = res?.data;
          if (!b) {
            setBookingError("Booking not found.");
            return;
          }
          const serviceObj = typeof b.service_id === "object" && b.service_id ? b.service_id : null;
          const providerObj = typeof b.provider_id === "object" && b.provider_id ? b.provider_id : null;
          setBooking({
            bookingId: b._id || b.id || bookingIdParam,
            bookingReference: b.booking_reference || "",
            serviceId: serviceObj?._id || serviceObj?.id || (typeof b.service_id === "string" ? b.service_id : ""),
            serviceName: getServiceLabel(b),
            category: serviceObj?.category?.name || b.service_category || "Service",
            providerId: providerObj?._id || providerObj?.id || (typeof b.provider_id === "string" ? b.provider_id : ""),
            providerName: getProviderLabel(b),
            providerCity: b.service_location?.city || providerObj?.city || "",
            serviceAddress: formatLocation(b.service_location),
            scheduleText: formatSchedule(b.schedule),
            price: Number(b.total_amount || 0),
            unit: serviceObj?.unit || b.unit || "service",
            currency: b.currency || "LKR",
          });
        })
        .catch((err) => {
          if (!active) return;
          setBookingError(err?.message || "Unable to load booking details.");
        })
        .finally(() => {
          if (active) setBookingLoading(false);
        });
      return () => {
        active = false;
      };
    }

    const serviceId = searchParams.get("serviceId");
    const serviceName = searchParams.get("serviceName");
    const providerName = searchParams.get("providerName");
    const priceParam = searchParams.get("price");

    if (serviceId && serviceName && providerName && priceParam) {
      setBooking({
        bookingId: searchParams.get("bookingId") || "",
        bookingReference: searchParams.get("bookingRef") || "",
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
        booking_id: booking.bookingId || undefined,
        booking_reference: booking.bookingReference || undefined,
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

  if (bookingLoading) {
    return (
      <div className="min-h-screen bg-[#FFF7ED] px-4 py-12 text-[#0F172A]">
        <div className="mx-auto max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-card">
          <h1 className="text-xl font-extrabold">Loading booking details...</h1>
          <p className="mt-2 text-sm text-[#64748B]">
            Preparing your secure checkout summary.
          </p>
        </div>
      </div>
    );
  }

  if (bookingError || !booking) {
    return (
      <div className="min-h-screen bg-[#FFF7ED] px-4 py-12 text-[#0F172A]">
        <div className="mx-auto max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-card">
          <h1 className="text-xl font-extrabold">
            {bookingError ? "Unable to load booking" : "No booking selected"}
          </h1>
          <p className="mt-2 text-sm text-[#64748B]">
            {bookingError || "Please choose a service and provider first before proceeding to payment."}
          </p>
          <Link
            href={bookingError ? "/customer/bookings" : "/services"}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#EA580C]"
          >
            {bookingError ? "Back to My Bookings" : "Browse Services"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF7ED] text-[#0F172A]">
      <header className="border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
              servi<span className="text-[#F97316]">Q</span>
            </Link>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <Lock className="h-3.5 w-3.5" />
              256-bit SSL Secure Checkout
            </span>
          </div>
          <Link
            href={booking.bookingId ? `/customer/bookings/${booking.bookingId}` : "/services"}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] shadow-xs transition hover:border-[#FED7AA] hover:bg-[#FFF7ED] hover:text-[#EA580C]"
          >
            <ArrowLeft className="h-4 w-4" />
            {booking.bookingId ? "Back to Booking" : "Back to Services"}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#EA580C]">
              Secure Checkout
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
              Complete your booking <span className="text-[#F97316]">payment</span>
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">
              Enter your email and credit card details. We&apos;ll send a 6-digit verification code to confirm your transaction.
            </p>
          </div>

          {/* 3-Step Checkout Progress */}
          <ol className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold shadow-xs">
            <li className="flex items-center gap-1.5 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              <span>1. Booking Accepted</span>
            </li>
            <span className="text-[#CBD5E1]">/</span>
            <li className="flex items-center gap-1.5 text-[#EA580C] font-bold">
              <span className="grid h-4 w-4 place-items-center rounded-full bg-[#F97316] text-[10px] text-white">
                2
              </span>
              <span>Card Details</span>
            </li>
            <span className="text-[#CBD5E1]">/</span>
            <li className="flex items-center gap-1.5 text-[#94A3B8]">
              <span className="grid h-4 w-4 place-items-center rounded-full bg-slate-100 text-[10px] text-slate-500">
                3
              </span>
              <span>Email OTP &amp; Receipt</span>
            </li>
          </ol>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)]">
          {/* PAYMENT FORM */}
          <form
            onSubmit={handlePay}
            className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 bg-gradient-to-b from-white via-white to-[#F8FAFC] p-6 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.12),0_2px_4px_-1px_rgba(15,23,42,0.06)] sm:p-7"
          >
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#F97316] to-[#FB923C]" />
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4 pt-1">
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

          {/* BOOKING SUMMARY & TRUST SIDEBAR */}
          <aside className="space-y-5">
            <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 bg-gradient-to-b from-white via-white to-[#F8FAFC] p-6 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.12),0_2px_4px_-1px_rgba(15,23,42,0.06)]">
              <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#F97316] to-[#FB923C]" />
              <div className="flex items-center justify-between gap-2 pt-1">
                <div>
                  <h2 className="text-lg font-extrabold text-[#0F172A]">Booking Summary</h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Review your selected service and pricing
                  </p>
                </div>
                {booking.bookingReference && (
                  <span className="rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
                    {booking.bookingReference}
                  </span>
                )}
              </div>

              <div className="mt-5 space-y-3 rounded-xl border border-[#FDBA74]/80 bg-[#FFF7ED] p-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#EA580C]">
                    {booking.category}
                  </p>
                  <h3 className="text-base font-extrabold text-[#0F172A]">
                    {booking.serviceName}
                  </h3>
                </div>
                <div className="space-y-2 border-t border-[#FDBA74]/60 pt-3 text-xs text-[#475569]">
                  <p className="flex items-center gap-2">
                    <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#EA580C]" />
                    <span>
                      <span className="font-semibold text-[#0F172A]">Provider:</span>{" "}
                      {booking.providerName}
                    </span>
                  </p>
                  {booking.scheduleText && (
                    <p className="flex items-center gap-2">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#EA580C]" />
                      <span>
                        <span className="font-semibold text-[#0F172A]">Schedule:</span>{" "}
                        {booking.scheduleText}
                      </span>
                    </p>
                  )}
                  {(booking.serviceAddress || booking.providerCity) && (
                    <p className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EA580C]" />
                      <span>
                        <span className="font-semibold text-[#0F172A]">Location:</span>{" "}
                        {booking.serviceAddress || booking.providerCity}
                      </span>
                    </p>
                  )}
                  <p className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#EA580C]" />
                    <span>
                      <span className="font-semibold text-[#0F172A]">Rate type:</span>{" "}
                      per {booking.unit}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-2 border-t border-[#E2E8F0] pt-4 text-sm">
                <div className="flex items-center justify-between text-[#64748B]">
                  <span>Service fee</span>
                  <span className="font-medium text-[#0F172A] tabular-nums">
                    LKR {serviceFee.toLocaleString("en-LK")}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#64748B]">
                  <span>Platform fee (5%)</span>
                  <span className="font-medium text-[#0F172A] tabular-nums">
                    LKR {platformFee.toLocaleString("en-LK")}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-base font-extrabold text-[#0F172A]">
                  <span>Total Due</span>
                  <span className="text-lg text-[#EA580C] tabular-nums">
                    LKR {totalAmount.toLocaleString("en-LK")}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                <span>
                  You will receive a 6-digit confirmation code at your email before the transaction is finalized.
                </span>
              </div>
            </div>

            {/* HOW VERIFICATION WORKS */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <h3 className="text-sm font-extrabold text-[#0F172A]">
                How ServiQ Checkout Works
              </h3>
              <ul className="mt-3.5 space-y-3 text-xs text-[#64748B]">
                <li className="flex items-start gap-2.5">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[#FFF7ED] font-bold text-[#EA580C]">
                    1
                  </span>
                  <div>
                    <p className="font-semibold text-[#0F172A]">Card Validation</p>
                    <p>Your card details are validated over an encrypted SSL connection.</p>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[#FFF7ED] font-bold text-[#EA580C]">
                    2
                  </span>
                  <div>
                    <p className="font-semibold text-[#0F172A]">Email OTP Authentication</p>
                    <p>Enter the 6-digit code sent to your email to authorize the charge.</p>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-emerald-50 font-bold text-emerald-700">
                    <FileCheck2 className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="font-semibold text-[#0F172A]">Instant Booking Confirmation</p>
                    <p>Your booking is confirmed immediately and your receipt appears in Transaction History.</p>
                  </div>
                </li>
              </ul>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3 text-[11px] font-semibold text-[#94A3B8]">
                <span>Accepted Cards:</span>
                <div className="flex items-center gap-1.5">
                  <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[#475569]">Visa</span>
                  <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[#475569]">Mastercard</span>
                  <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[#475569]">Amex</span>
                </div>
              </div>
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
