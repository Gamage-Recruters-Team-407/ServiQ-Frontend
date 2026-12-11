"use client";

import React from "react";

const STATUS_STYLES = {
  Available: {
    bg: "#F0FDF4",
    text: "#15803D",
    border: "#BBF7D0",
    dot: "#15803D"
  },
  "Paid Out": {
    bg: "#ECFDF5",
    text: "#15803D",
    border: "#A7F3D0",
    dot: "#15803D"
  },
  Confirmed: {
    bg: "#FFF7ED",
    text: "#F97316",
    border: "#FDBA74",
    dot: "#F97316"
  },
  Calculated: {
    bg: "#FFEDD5",
    text: "#EA580C",
    border: "#FDBA74",
    dot: "#F97316"
  },
  Pending: {
    bg: "#FFFBEB",
    text: "#B45309",
    border: "#FDE68A",
    dot: "#B45309"
  },
  "On Hold": {
    bg: "#FFFBEB",
    text: "#B45309",
    border: "#FCD34D",
    dot: "#B45309"
  },
  "Partially Adjusted": {
    bg: "#FFEDD5",
    text: "#B45309",
    border: "#FDBA74",
    dot: "#B45309"
  },
  Adjusted: {
    bg: "#FFEDD5",
    text: "#EA580C",
    border: "#FDBA74",
    dot: "#EA580C"
  },
  Reversed: {
    bg: "#FEF2F2",
    text: "#DC2626",
    border: "#FECACA",
    dot: "#DC2626"
  }
};

export default function EarningsStatusBadge({ status }) {
  if (!status) return null;
  const style = STATUS_STYLES[status] || {
    bg: "#F8FAFC",
    text: "#64748B",
    border: "#E2E8F0",
    dot: "#64748B"
  };

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-sm font-semibold whitespace-nowrap border"
      style={{
        backgroundColor: style.bg,
        color: style.text,
        borderColor: style.border
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: style.dot }}
      />
      {status}
    </span>
  );
}
