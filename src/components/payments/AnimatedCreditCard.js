"use client";

import React from "react";
import { Wifi } from "lucide-react";

function getBrandTheme(brand) {
  switch (brand) {
    case "Visa":
      return "from-[#0F172A] via-[#1E293B] to-[#1D4ED8]";
    case "Mastercard":
      return "from-[#0F172A] via-[#431407] to-[#EA580C]";
    case "American Express":
      return "from-[#0F172A] via-[#064E3B] to-[#0D9488]";
    default:
      return "from-[#0F172A] via-[#1E293B] to-[#9A3412]";
  }
}

function formatDisplayNumber(rawNumber) {
  const digits = String(rawNumber || "").replace(/\D/g, "").slice(0, 16);
  const groups = [];
  for (let i = 0; i < 16; i += 4) {
    const chunk = digits.slice(i, i + 4);
    groups.push(chunk.padEnd(4, "•"));
  }
  return groups;
}

export default function AnimatedCreditCard({
  cardNumber,
  cardholderName,
  expiry,
  cvv,
  cardBrand,
  focusedField,
}) {
  const isFlipped = focusedField === "cvv";
  const groups = formatDisplayNumber(cardNumber);
  const theme = getBrandTheme(cardBrand);
  const displayHolder = cardholderName?.trim()
    ? cardholderName.trim().toUpperCase()
    : "FULL NAME";
  const displayExpiry = expiry?.trim() ? expiry.trim() : "MM/YY";
  const displayCvv = cvv?.trim() ? "•".repeat(cvv.trim().length) : "•••";

  return (
    <div className="mx-auto w-full max-w-[380px] select-none" style={{ perspective: "1200px" }}>
      <div
        className="relative h-[220px] w-full transition-transform duration-700"
        style={{
          transformStyle: "preserve-3d",
          transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
          transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* CARD FRONT */}
        <div
          className={`absolute inset-0 overflow-hidden rounded-2xl bg-gradient-to-br ${theme} p-6 text-white shadow-xl transition-all duration-500`}
          style={{ backfaceVisibility: "hidden" }}
        >
          {/* Ambient glow */}
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#F97316]/30 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-12 -left-10 h-36 w-36 rounded-full bg-white/10 blur-2xl" />

          {/* Top row: chip + contactless + brand */}
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* EMV Chip */}
              <div className="h-9 w-12 rounded-lg border border-amber-200/40 bg-gradient-to-br from-amber-200 via-amber-300 to-amber-500 shadow-inner">
                <div className="grid h-full w-full grid-cols-3 grid-rows-2 gap-px p-1 opacity-40">
                  <div className="border border-amber-900/50" />
                  <div className="border border-amber-900/50" />
                  <div className="border border-amber-900/50" />
                  <div className="border border-amber-900/50" />
                  <div className="border border-amber-900/50" />
                  <div className="border border-amber-900/50" />
                </div>
              </div>
              <Wifi className="h-5 w-5 rotate-90 text-white/70" />
            </div>

            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-extrabold tracking-wider backdrop-blur-xs transition-all duration-300">
              {cardBrand && cardBrand !== "Card" ? cardBrand.toUpperCase() : "SERVIQ PAY"}
            </span>
          </div>

          {/* Card Number */}
          <div
            className={`relative mt-7 rounded-xl px-2 py-1.5 transition-all duration-300 ${
              focusedField === "number"
                ? "bg-white/10 ring-1 ring-[#FDBA74]/80"
                : "bg-transparent"
            }`}
          >
            <div className="flex items-center justify-between font-mono text-lg font-bold tracking-[0.14em] sm:text-xl">
              {groups.map((grp, idx) => (
                <span key={idx} className="transition-all duration-200">
                  {grp}
                </span>
              ))}
            </div>
          </div>

          {/* Bottom row: holder & expiry */}
          <div className="relative mt-6 flex items-end justify-between gap-4">
            <div
              className={`min-w-0 flex-1 rounded-lg px-2 py-1 transition-all duration-300 ${
                focusedField === "holder"
                  ? "bg-white/10 ring-1 ring-[#FDBA74]/80"
                  : ""
              }`}
            >
              <p className="text-[10px] font-semibold uppercase tracking-widest text-white/60">
                Card Holder
              </p>
              <p className="mt-0.5 truncate text-xs font-bold tracking-wider sm:text-sm">
                {displayHolder}
              </p>
            </div>

            <div
              className={`shrink-0 rounded-lg px-2 py-1 text-right transition-all duration-300 ${
                focusedField === "expiry"
                  ? "bg-white/10 ring-1 ring-[#FDBA74]/80"
                  : ""
              }`}
            >
              <p className="text-[10px] font-semibold uppercase tracking-widest text-white/60">
                Expires
              </p>
              <p className="mt-0.5 font-mono text-xs font-bold tracking-wider sm:text-sm">
                {displayExpiry}
              </p>
            </div>
          </div>
        </div>

        {/* CARD BACK */}
        <div
          className={`absolute inset-0 overflow-hidden rounded-2xl bg-gradient-to-br ${theme} py-6 text-white shadow-xl`}
          style={{
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
          }}
        >
          {/* Magnetic stripe */}
          <div className="h-11 w-full bg-slate-950/90" />

          {/* Signature & CVV */}
          <div className="mt-6 px-6">
            <div className="flex items-center justify-between">
              <div className="h-9 flex-1 rounded-l-md bg-white/85 px-3 py-2 text-xs italic text-slate-500 flex items-center">
                Authorized Signature
              </div>
              <div
                className={`flex h-9 w-20 items-center justify-center rounded-r-md bg-white font-mono text-sm font-extrabold tracking-widest text-[#0F172A] transition-all duration-300 ${
                  focusedField === "cvv" ? "ring-2 ring-[#F97316]" : ""
                }`}
              >
                {displayCvv}
              </div>
            </div>
            <p className="mt-2 text-right text-[10px] font-semibold uppercase tracking-widest text-white/60">
              Security Code (CVV)
            </p>
          </div>

          <div className="mt-5 flex items-center justify-between px-6 text-[11px] text-white/70">
            <span>serviQ Secure Checkout</span>
            <span className="font-bold text-[#FDBA74]">256-bit Encrypted</span>
          </div>
        </div>
      </div>
    </div>
  );
}
