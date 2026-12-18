"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { payoutService } from "@/services/payoutService";
import { formatCurrency, formatDate } from "@/utils/formatters";

const EMPTY_SUMMARY = {
  availableForPayout: 0,
  processingPayouts: 0,
  successfullyPaid: 0,
  totalRecordedEarnings: 0,
  awaitingEligibility: 0,
  currency: "LKR"
};

const EMPTY_HISTORY_SUMMARY = {
  totalSuccessful: 0,
  currentlyProcessing: 0,
  unresolvedCount: 0
};

const normalizeHistoryPayload = (raw) => {
  const payload = raw?.data || raw || {};
  const list = Array.isArray(payload.items)
    ? payload.items
    : Array.isArray(payload.payouts)
    ? payload.payouts
    : Array.isArray(payload)
    ? payload
    : [];

  return {
    items: list,
    summary: {
      ...EMPTY_HISTORY_SUMMARY,
      ...(payload.summary || {})
    }
  };
};

const STATUS_STYLES = {
  Successful: { bg: "#FFFFFF", text: "#16A34A", border: "#BBF7D0", icon: "✓" },
  Processing: { bg: "#FFF7ED", text: "#EA580C", border: "#FED7AA", icon: "◔" },
  Approved: { bg: "#FFF7ED", text: "#EA580C", border: "#FED7AA", icon: "✓" },
  "Awaiting Approval": { bg: "#FEF3C7", text: "#B45309", border: "#FDE68A", icon: "◔" },
  Pending: { bg: "#FEF3C7", text: "#B45309", border: "#FDE68A", icon: "◔" },
  "Requires Review": { bg: "#FEF3C7", text: "#B45309", border: "#FDE68A", icon: "⚠" },
  Failed: { bg: "#FEE2E2", text: "#DC2626", border: "#FECACA", icon: "!" },
  Rejected: { bg: "#FEE2E2", text: "#DC2626", border: "#FECACA", icon: "!" },
  Cancelled: { bg: "#F1F5F9", text: "#64748B", border: "#E2E8F0", icon: "✕" },
  Reversed: { bg: "#F1F5F9", text: "#64748B", border: "#E2E8F0", icon: "↺" }
};

const ALL_STATUS_OPTIONS = [
  "All Statuses",
  "Pending",
  "Awaiting Approval",
  "Approved",
  "Processing",
  "Successful",
  "Failed",
  "Rejected",
  "Cancelled",
  "Requires Review",
  "Reversed"
];

function StatusPill({ status }) {
  const style = STATUS_STYLES[status] || {
    bg: "#F1F5F9",
    text: "#64748B",
    border: "#E2E8F0",
    icon: "•"
  };
  return (
    <span
      style={{
        backgroundColor: style.bg,
        color: style.text,
        border: `1px solid ${style.border}`,
        padding: "5px 12px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: 600,
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        whiteSpace: "nowrap"
      }}
    >
      <span
        style={{
          width: "14px",
          height: "14px",
          borderRadius: "999px",
          border: `1.5px solid ${style.text}`,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "9px",
          fontWeight: 700,
          lineHeight: 1
        }}
      >
        {style.icon}
      </span>
      <span>{status}</span>
    </span>
  );
}

function SummaryCardIconBadge({ kind = "wallet" }) {
  const config = {
    wallet: {
      bg: "#FFF7ED",
      border: "#FED7AA",
      color: "#EA580C",
      svg: (
        <>
          <path d="M20 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z" />
          <path d="M16 3H5a2 2 0 0 0-2 2v2h13V5a2 2 0 0 1 2-2z" />
          <circle cx="17" cy="13.5" r="1.2" fill="#EA580C" stroke="none" />
        </>
      )
    },
    clock: {
      bg: "#FFFBEB",
      border: "#FDE68A",
      color: "#D97706",
      svg: (
        <>
          <circle cx="12" cy="12" r="9.5" />
          <polyline points="12 6.5 12 12 15.8 14.2" />
        </>
      )
    },
    check: {
      bg: "#F0FDF4",
      border: "#BBF7D0",
      color: "#16A34A",
      svg: (
        <>
          <circle cx="12" cy="12" r="9.5" />
          <polyline points="8.5 12.2 11 14.7 15.8 9.8" />
        </>
      )
    },
    trend: {
      bg: "#FFF7ED",
      border: "#FED7AA",
      color: "#EA580C",
      svg: (
        <>
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </>
      )
    }
  }[kind];

  return (
    <span
      style={{
        width: "34px",
        height: "34px",
        borderRadius: "10px",
        backgroundColor: config.bg,
        border: `1px solid ${config.border}`,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0
      }}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke={config.color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {config.svg}
      </svg>
    </span>
  );
}

function InfoCircleBadgeIcon({ color = "#EA580C", size = 34 }) {
  return (
    <span
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "999px",
        backgroundColor: "#FFFFFF",
        border: `1px solid ${color}`,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)"
      }}
    >
      <svg
        width={Math.round(size * 0.52)}
        height={Math.round(size * 0.52)}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="9.5" />
        <line x1="12" y1="10.5" x2="12" y2="16" />
        <circle cx="12" cy="7.2" r="1" fill={color} stroke="none" />
      </svg>
    </span>
  );
}

function SmallInfoOutlineIcon({ color = "#EA580C", size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <circle cx="12" cy="12" r="9.5" />
      <line x1="12" y1="10.5" x2="12" y2="16" />
      <circle cx="12" cy="7.2" r="1" fill={color} stroke="none" />
    </svg>
  );
}

function MiniBankIcon({ color = "#EA580C", size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <path d="M3 10h18" />
      <path d="M5 10v8" />
      <path d="M9 10v8" />
      <path d="M15 10v8" />
      <path d="M19 10v8" />
      <path d="M2 18h20" />
      <path d="M12 3 2 10h20L12 3z" />
    </svg>
  );
}

function WalletOutlineIcon({ color = "#EA580C", size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <path d="M20 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z" />
      <path d="M16 3H5a2 2 0 0 0-2 2v2h13V5a2 2 0 0 1 2-2z" />
      <circle cx="17" cy="13.5" r="1.2" fill={color} stroke="none" />
    </svg>
  );
}

function DocCheckIcon({ color = "#EA580C", size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <polyline points="9 15 11 17 15 13" />
    </svg>
  );
}

function DocumentTextIcon({ color = "#EA580C", size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="8" y1="13" x2="16" y2="13" />
      <line x1="8" y1="17" x2="13" y2="17" />
    </svg>
  );
}

function LayersStackIcon({ color = "#EA580C", size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 12 12 17 22 12" />
      <polyline points="2 17 12 22 22 17" />
    </svg>
  );
}

function PulseActivityIcon({ color = "#EA580C", size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

function FilterFunnelIcon({ color = "#F97316", size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 16"
      fill="none"
      stroke={color}
      strokeWidth="2.4"
      strokeLinecap="round"
      style={{ flexShrink: 0 }}
    >
      <line x1="2.5" y1="2.5" x2="17.5" y2="2.5" />
      <line x1="5.8" y1="8" x2="14.2" y2="8" />
      <line x1="8.8" y1="13.5" x2="11.2" y2="13.5" />
    </svg>
  );
}

function TimelineRingCheck({ color = "#F97316", completed = true, state = "completed" }) {
  const resolvedState = state || (completed ? "completed" : "pending");
  const isRed = color === "#DC2626";
  const ringColor = resolvedState === "pending" ? "#CBD5E1" : color;
  const fillColor = resolvedState === "completed" ? color : "transparent";

  return (
    <span
      style={{
        width: "24px",
        height: "24px",
        borderRadius: "999px",
        backgroundColor: "#FFFFFF",
        border: `2px solid ${ringColor}`,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        zIndex: 1
      }}
    >
      <span
        style={{
          width: "16px",
          height: "16px",
          borderRadius: "999px",
          backgroundColor: fillColor,
          color: resolvedState === "completed" ? "#FFFFFF" : ringColor,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center"
        }}
      >
        {resolvedState === "completed" ? (
          isRed ? (
            <svg
              width="9.5"
              height="9.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          ) : (
            <svg
              width="9.5"
              height="9.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )
        ) : resolvedState === "active" ? (
          <span
            style={{
              width: "6px",
              height: "6px",
              borderRadius: "999px",
              backgroundColor: ringColor
            }}
          />
        ) : (
          <span
            style={{
              width: "5px",
              height: "5px",
              borderRadius: "999px",
              backgroundColor: "#CBD5E1"
            }}
          />
        )}
      </span>
    </span>
  );
}

function ExternalArrowIcon({ color = "#EA580C", size = 13 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <line x1="7" y1="17" x2="17" y2="7" />
      <polyline points="7 7 17 7 17 17" />
    </svg>
  );
}

function DetailStatusBadgeIcon({ status }) {
  if (status === "Successful") {
    return (
      <span
        style={{
          width: "38px",
          height: "38px",
          borderRadius: "10px",
          backgroundColor: "#FFF7ED",
          border: "1px solid #FFEDD5",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0
        }}
      >
        <span
          style={{
            width: "22px",
            height: "22px",
            borderRadius: "999px",
            border: "1.8px solid #16A34A",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center"
          }}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#16A34A"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </span>
      </span>
    );
  }

  if (status === "Failed" || status === "Rejected") {
    return (
      <span
        style={{
          width: "38px",
          height: "38px",
          borderRadius: "10px",
          backgroundColor: "#FEF2F2",
          border: "1px solid #FECACA",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0
        }}
      >
        <ExclamationCircleIcon color="#DC2626" size={18} />
      </span>
    );
  }

  return (
    <span
      style={{
        width: "38px",
        height: "38px",
        borderRadius: "10px",
        backgroundColor: "#FFF7ED",
        border: "1px solid #FFEDD5",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0
      }}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#EA580C"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="9.5" />
        <polyline points="12 7 12 12 15.5 14" />
      </svg>
    </span>
  );
}

function ShieldCheckIcon({ color = "#EA580C", size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

function EligibilityRowIcon({ kind = "check" }) {
  if (kind === "check") {
    return (
      <span
        style={{
          width: "24px",
          height: "24px",
          borderRadius: "999px",
          border: "1.8px solid #16A34A",
          color: "#16A34A",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          backgroundColor: "#FFFFFF"
        }}
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#16A34A"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </span>
    );
  }

  if (kind === "clock") {
    return (
      <span
        style={{
          width: "24px",
          height: "24px",
          borderRadius: "999px",
          border: "1.8px solid #B45309",
          color: "#B45309",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          backgroundColor: "#FFFFFF"
        }}
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#B45309"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9.5" />
          <polyline points="12 7 12 12 15.5 14" />
        </svg>
      </span>
    );
  }

  return (
    <span
      style={{
        width: "24px",
        height: "24px",
        borderRadius: "999px",
        border: "1.8px solid #B45309",
        color: "#B45309",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        backgroundColor: "#FFFFFF"
      }}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#B45309"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="9.5" />
        <line x1="12" y1="10.5" x2="12" y2="16" />
        <circle cx="12" cy="7.2" r="1" fill="#B45309" stroke="none" />
      </svg>
    </span>
  );
}

function CircleCheckIcon({ color = "#16A34A", size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

function LockOutlineIcon({ color = "#94A3B8", size = 13 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function GearOutlineIcon({ color = "#64748B", size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function ReceiptOutlineIcon({ color = "#94A3B8", size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1z" />
      <line x1="8" y1="8" x2="16" y2="8" />
      <line x1="8" y1="12" x2="16" y2="12" />
      <line x1="8" y1="16" x2="13" y2="16" />
    </svg>
  );
}

function ExclamationCircleIcon({ color = "#DC2626", size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function formatAmountInput(val) {
  const num = Number(String(val).replace(/,/g, ""));
  if (Number.isNaN(num)) return "";
  return num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export default function ProviderPayoutsPage() {
  const [activeView, setActiveView] = useState("dashboard");
  const [months, setMonths] = useState(6);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [dashboardData, setDashboardData] = useState(null);

  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutMethod, setPayoutMethod] = useState("Bank Transfer");
  const [destinationRef, setDestinationRef] = useState("");
  const [destinationLabel, setDestinationLabel] = useState("");
  const [feeNote, setFeeNote] = useState("Calculated according to payout policy");
  const [feeAmount, setFeeAmount] = useState(0);
  const [reviewStep, setReviewStep] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState(null);
  const [submitError, setSubmitError] = useState(null);

  const [allHistoryItems, setAllHistoryItems] = useState([]);
  const [historyData, setHistoryData] = useState({
    items: [],
    summary: EMPTY_HISTORY_SUMMARY
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [dateRangeFilter, setDateRangeFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 6;

  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState("");
  const loadVersion = useRef(0);

  const loadAll = useCallback(async (selectedMonths) => {
    const version = ++loadVersion.current;
    setLoading(true);
    setLoadError("");
    try {
      const [{ data: dashValue }, { data: histValue }] = await Promise.all([
        payoutService.getDashboard(selectedMonths),
        payoutService.getPayoutHistory()
      ]);
      if (version !== loadVersion.current) return;

      if (dashValue) {
        setDashboardData(dashValue);
        if (dashValue?.summary?.availableForPayout !== undefined) {
          setPayoutAmount(formatAmountInput(dashValue.summary.availableForPayout));
        }
        setDestinationRef(dashValue.destination?.reference || "");
        setDestinationLabel(dashValue.destination?.label || "");
        if (dashValue?.policy?.feeLabel) {
          setFeeNote(dashValue.policy.feeLabel);
        }
        if (typeof dashValue?.policy?.estimatedFee === "number") {
          setFeeAmount(dashValue.policy.estimatedFee);
        }
      }

      const normalized = normalizeHistoryPayload(histValue);
      setAllHistoryItems(normalized.items);
      setHistoryData(normalized);
      setCurrentPage(1);
    } catch (err) {
      if (version !== loadVersion.current) return;
      setDashboardData(null);
      setAllHistoryItems([]);
      setHistoryData({ items: [], summary: EMPTY_HISTORY_SUMMARY });
      setLoadError(err.message || "Could not load payout information.");
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAll(months);
    }, 0);
    return () => {
      clearTimeout(timer);
      loadVersion.current += 1;
    };
  }, [loadAll, months]);

  const handleApplyHistoryFilters = () => {
    const query = searchQuery.trim().toLowerCase();
    const now = Date.now();
    const rangeDays =
      dateRangeFilter === "30d" ? 30 : dateRangeFilter === "90d" ? 90 : dateRangeFilter === "180d" ? 180 : null;

    const filtered = allHistoryItems.filter((item) => {
      const matchesSearch =
        !query ||
        String(item.payout_reference || "").toLowerCase().includes(query) ||
        String(item.payout_method || "").toLowerCase().includes(query);
      const matchesStatus = statusFilter === "All Statuses" || item.payout_status === statusFilter;

      let matchesDate = true;
      if (rangeDays && item.created_at) {
        const createdTime = new Date(item.created_at).getTime();
        const diffDays = (now - createdTime) / (1000 * 60 * 60 * 24);
        matchesDate = diffDays <= rangeDays;
      }

      return matchesSearch && matchesStatus && matchesDate;
    });

    const sorted = [...filtered].sort((a, b) => {
      const tA = new Date(a.created_at || 0).getTime();
      const tB = new Date(b.created_at || 0).getTime();
      return sortOrder === "oldest" ? tA - tB : tB - tA;
    });

    setHistoryData((prev) => ({
      items: sorted,
      summary: prev.summary
    }));
    setCurrentPage(1);
  };

  const handleClearHistoryFilters = () => {
    setSearchQuery("");
    setStatusFilter("All Statuses");
    setDateRangeFilter("all");
    setSortOrder("newest");
    setHistoryData((prev) => ({
      items: allHistoryItems,
      summary: prev.summary
    }));
    setCurrentPage(1);
  };

  const handleOpenDetails = async (payoutOrId) => {
    const fallbackRow =
      typeof payoutOrId === "object" && payoutOrId !== null
        ? payoutOrId
        : (historyData.items || []).find(
            (item) => item._id === payoutOrId || item.payout_reference === payoutOrId
          ) || null;

    setActiveView("details");
    setSelectedDetail(null);
    setDetailError("");
    setLoadingDetail(true);

    try {
      const detailId = fallbackRow?._id || fallbackRow?.payout_reference || payoutOrId;
      const { data } = await payoutService.getPayoutById(detailId);
      setSelectedDetail(data);
    } catch (err) {
      setDetailError(err.message || "Could not load payout details.");
    } finally {
      setLoadingDetail(false);
    }
  };

  const availableBalance = Number(dashboardData?.summary?.availableForPayout ?? 0);
  const cleanedAmountStr = String(payoutAmount ?? "").replace(/,/g, "").trim();
  const numericAmount = Number(cleanedAmountStr);
  const minAmount = Number(dashboardData?.eligibility?.minPayoutAmount ?? 500);
  const isEligible = Boolean(dashboardData?.eligibility?.eligible ?? availableBalance >= minAmount);
  const currencyCode = dashboardData?.summary?.currency || "LKR";

  const amountValidationError = useMemo(() => {
    if (!isEligible) {
      return (
        dashboardData?.eligibility?.reasons?.[0] ||
        "Account is currently not eligible for payout."
      );
    }
    if (!cleanedAmountStr || Number.isNaN(numericAmount) || numericAmount <= 0) {
      return "Please enter a valid payout amount.";
    }
    const cents = Math.round(numericAmount * 100);
    if (!Number.isSafeInteger(cents) || numericAmount !== cents / 100) {
      return "Enter an amount with up to two decimal places.";
    }
    if (minAmount > 0 && numericAmount < minAmount) {
      return `Minimum payout amount is ${formatCurrency(minAmount, currencyCode)}.`;
    }
    if (numericAmount > availableBalance) {
      return `Requested amount cannot exceed available balance (${formatCurrency(availableBalance, currencyCode)}).`;
    }
    return null;
  }, [isEligible, dashboardData, cleanedAmountStr, numericAmount, minAmount, availableBalance, currencyCode]);

  const validRequestedAmount =
    !Number.isNaN(numericAmount) && numericAmount > 0 ? numericAmount : 0;
  const expectedNetTransfer = Math.max(0, validRequestedAmount - (feeAmount || 0));
  const last4Digits = destinationRef ? String(destinationRef).slice(-4) : "";

  const handleSubmitPayoutRequest = async (e) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitMessage(null);

    if (amountValidationError) {
      setSubmitError(amountValidationError);
      return;
    }

    if (!reviewStep) {
      setReviewStep(true);
      return;
    }

    setSubmitting(true);
    try {
      const created = await payoutService.requestPayout({
        payout_amount: numericAmount,
        payout_method: payoutMethod,
        currency: currencyCode
      });

      const createdRef = created?.payout_reference || created?.data?.payout_reference || "";
      setSubmitMessage(
        createdRef
          ? `Payout request ${createdRef} submitted (${formatCurrency(numericAmount, currencyCode)}).`
          : `Payout request submitted (${formatCurrency(numericAmount, currencyCode)}).`
      );
      setReviewStep(false);
      await loadAll(months);
      setActiveView("history");
    } catch (err) {
      setSubmitError(err?.message || "Failed to submit payout request.");
      if (err.code === "PAYOUT_BALANCE_CHANGED") {
        setReviewStep(false);
        await loadAll(months);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const summary = {
    ...EMPTY_SUMMARY,
    ...(dashboardData?.summary || {})
  };

  const totalOverview = Math.max(summary.totalRecordedEarnings || 0, 1);
  const availPct = Math.min(100, Math.round((summary.availableForPayout / totalOverview) * 100));
  const procPct = Math.min(100, Math.round((summary.processingPayouts / totalOverview) * 100));
  const paidPct = Math.min(100, Math.round((summary.successfullyPaid / totalOverview) * 100));

  const activityBars = Array.isArray(dashboardData?.activity) ? dashboardData.activity : [];
  const maxBarValue = Math.max(
    40000,
    ...activityBars.map((b) => Math.max(Number(b.successful || 0), Number(b.processing || 0)))
  );

  const eligibilityChecks = [
    {
      label: "Eligible earnings confirmed",
      kind: availableBalance > 0 && availableBalance >= minAmount ? "check" : "info"
    },
    {
      label: "Payout destination available",
      kind: destinationRef ? "check" : "info"
    },
    {
      label: "Duplicate allocation check required",
      kind: "clock"
    },
    {
      label: "Approval & processing requirements apply",
      kind: "info"
    }
  ];

  const displayedHistoryItems = historyData.items || [];
  const totalHistoryCount = displayedHistoryItems.length;
  const totalPages = Math.max(1, Math.ceil(totalHistoryCount / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedHistoryItems = displayedHistoryItems.slice(startIndex, startIndex + pageSize);
  const showingStart = totalHistoryCount === 0 ? 0 : startIndex + 1;
  const showingEnd = Math.min(totalHistoryCount, startIndex + pageSize);

  const detailPayout = selectedDetail?.payout || null;
  const detailEarnings = selectedDetail?.relatedEarnings || [];
  const totalAllocatedAmount = detailEarnings.reduce(
    (acc, item) => acc + Number(item.earnings_amount || 0),
    0
  );

  const isApprovalDone = Boolean(
    detailPayout &&
      (detailPayout.approval_ref ||
        detailPayout.approved_at ||
        ["Approved", "Processing", "Successful", "Failed"].includes(detailPayout.payout_status))
  );
  const isProcessingStarted = Boolean(
    detailPayout &&
      ["Processing", "Successful", "Failed"].includes(detailPayout.payout_status)
  );
  const isFinalSuccess = detailPayout?.payout_status === "Successful";
  const isFinalFailure =
    detailPayout?.payout_status === "Failed" || detailPayout?.payout_status === "Rejected";

  const timelineItems = detailPayout
    ? [
        {
          step: "Payout Record Created",
          description: "Your payout record was created.",
          timestamp: detailPayout.created_at,
          completed: true,
          color: "#F97316"
        },
        {
          step: "Eligibility Validated",
          description: "Eligible earnings and payout conditions were validated.",
          timestamp: detailPayout.created_at,
          completed: true,
          color: "#F97316"
        },
        {
          step: "Approval Recorded",
          description: "Required approval was recorded for this transaction.",
          timestamp: isApprovalDone ? detailPayout.approved_at || detailPayout.created_at : null,
          completed: isApprovalDone,
          color: "#F97316"
        },
        {
          step: "Processing Started",
          description: "Initiated through the configured payout method.",
          timestamp: isProcessingStarted ? detailPayout.initiated_at || detailPayout.created_at : null,
          completed: isProcessingStarted,
          color: "#F97316"
        },
        {
          step: isFinalFailure
            ? `Payout ${detailPayout.payout_status}`
            : isFinalSuccess
            ? "Payout Successful"
            : "Payout Processing",
          description: isFinalSuccess
            ? "The transaction's successful result was verified."
            : isFinalFailure
            ? detailPayout.failure_reason || "The transaction did not complete successfully."
            : "Awaiting final verified processing outcome.",
          timestamp: detailPayout.completed_at || null,
          completed: isFinalSuccess || isFinalFailure,
          color: isFinalSuccess ? "#16A34A" : isFinalFailure ? "#DC2626" : "#F97316"
        }
      ]
    : [];

  return (
    <div style={{ backgroundColor: "#FFF8EE", minHeight: "100%", padding: "4px 24px 24px", color: "#1E293B" }}>
      {loadError && (
        <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {loadError}
        </p>
      )}
      {submitMessage && (
        <div
          style={{
            backgroundColor: "#DCFCE7",
            color: "#16A34A",
            border: "1px solid #BBF7D0",
            borderRadius: "10px",
            padding: "10px 16px",
            marginBottom: "10px",
            fontSize: "14px",
            fontWeight: 500
          }}
        >
          {submitMessage}
        </div>
      )}

      {activeView === "dashboard" && (
        <div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              marginBottom: "10px"
            }}
          >
            <div>
              <h1 style={{ fontSize: "26px", fontWeight: 700, color: "#0F172A", margin: 0, lineHeight: 1.15 }}>
                Payout Dashboard
              </h1>
              <p style={{ fontSize: "14px", color: "#64748B", margin: "2px 0 0" }}>
                Track your earnings, payout availability, and payment history.
              </p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <select
                value={months}
                onChange={(e) => setMonths(Number(e.target.value))}
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  borderRadius: "8px",
                  padding: "9px 12px",
                  fontSize: "13px",
                  color: "#1E293B",
                  fontWeight: 500
                }}
              >
                <option value={3}>Last 3 months</option>
                <option value={6}>Last 6 months</option>
                <option value={12}>Last 12 months</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  setReviewStep(false);
                  setSubmitError(null);
                  setPayoutAmount(availableBalance > 0 ? formatAmountInput(availableBalance) : "");
                  setActiveView("request");
                }}
                style={{
                  backgroundColor: "#F97316",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "8px",
                  padding: "10px 16px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
                onMouseOver={(e) => (e.currentTarget.style.backgroundColor = "#EA580C")}
                onMouseOut={(e) => (e.currentTarget.style.backgroundColor = "#F97316")}
              >
                + Request Payout
              </button>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
              marginBottom: "18px"
            }}
          >
            <div style={{ backgroundColor: "#FFFFFF", border: "1px solid #FED7AA", borderRadius: "12px", padding: "18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748B", letterSpacing: "0.04em" }}>
                  AVAILABLE FOR PAYOUT
                </div>
                <SummaryCardIconBadge kind="wallet" />
              </div>
              <div style={{ fontSize: "24px", fontWeight: 700, color: "#0F172A", margin: "8px 0" }}>
                {loading ? "..." : formatCurrency(summary.availableForPayout, currencyCode)}
              </div>
              <div style={{ fontSize: "12px", color: "#EA580C", fontWeight: 500 }}>
                ● {isEligible ? "Eligible earnings" : "Eligibility check required"}
              </div>
            </div>

            <div style={{ backgroundColor: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "12px", padding: "18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748B", letterSpacing: "0.04em" }}>
                  PROCESSING PAYOUTS
                </div>
                <SummaryCardIconBadge kind="clock" />
              </div>
              <div style={{ fontSize: "24px", fontWeight: 700, color: "#0F172A", margin: "8px 0" }}>
                {loading ? "..." : formatCurrency(summary.processingPayouts, currencyCode)}
              </div>
              <div style={{ fontSize: "12px", color: "#D97706", fontWeight: 500 }}>● Awaiting verified result</div>
            </div>

            <div style={{ backgroundColor: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "12px", padding: "18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748B", letterSpacing: "0.04em" }}>
                  SUCCESSFULLY PAID
                </div>
                <SummaryCardIconBadge kind="check" />
              </div>
              <div style={{ fontSize: "24px", fontWeight: 700, color: "#0F172A", margin: "8px 0" }}>
                {loading ? "..." : formatCurrency(summary.successfullyPaid, currencyCode)}
              </div>
              <div style={{ fontSize: "12px", color: "#16A34A", fontWeight: 500 }}>● Verified payouts</div>
            </div>

            <div style={{ backgroundColor: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "12px", padding: "18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748B", letterSpacing: "0.04em" }}>
                  TOTAL RECORDED EARNINGS
                </div>
                <SummaryCardIconBadge kind="trend" />
              </div>
              <div style={{ fontSize: "24px", fontWeight: 700, color: "#0F172A", margin: "8px 0" }}>
                {loading ? "..." : formatCurrency(summary.totalRecordedEarnings, currencyCode)}
              </div>
              <div style={{ fontSize: "12px", color: "#EA580C", fontWeight: 500 }}>● Cumulative earnings summary</div>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: "16px",
              marginBottom: "20px"
            }}
          >
            <div
              style={{
                gridColumn: "1 / -1",
                display: "grid",
                gridTemplateColumns: "minmax(0, 2.5fr) minmax(0, 1.5fr)",
                gap: "16px"
              }}
            >
              <div style={{ backgroundColor: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "12px", padding: "20px" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "12px",
                    marginBottom: "10px"
                  }}
                >
                  <div>
                    <h2 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "#0F172A" }}>Payout Activity</h2>
                    <p style={{ fontSize: "12px", color: "#64748B", margin: "2px 0 0" }}>
                      Monthly payout results and amounts in progress
                    </p>
                  </div>

                  <select
                    value={months}
                    onChange={(e) => setMonths(Number(e.target.value))}
                    aria-label="Payout activity period"
                    style={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #E2E8F0",
                      borderRadius: "8px",
                      padding: "6px 10px",
                      fontSize: "12px",
                      fontWeight: 500,
                      color: "#1E293B",
                      cursor: "pointer"
                    }}
                  >
                    <option value={3}>Last 3 months</option>
                    <option value={6}>Last 6 months</option>
                    <option value={12}>Last 12 months</option>
                  </select>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    alignItems: "center",
                    gap: "16px",
                    fontSize: "11px",
                    color: "#64748B",
                    marginBottom: "10px"
                  }}
                >
                  <span>
                    <strong style={{ color: "#F97316" }}>●</strong> Successful
                  </span>
                  <span>
                    <strong style={{ color: "#FDBA74" }}>●</strong> Processing
                  </span>
                  <span style={{ color: "#94A3B8", fontWeight: 600 }}>{currencyCode}</span>
                </div>

                {activityBars.length === 0 ? (
                  <div
                    style={{
                      height: "160px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "12px",
                      color: "#94A3B8",
                      borderBottom: "1px solid #E2E8F0"
                    }}
                  >
                    {loading ? "Loading activity..." : "No payout activity recorded for this period."}
                  </div>
                ) : (
                  <>
                    <div style={{ display: "flex", gap: "10px", alignItems: "stretch" }}>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          height: "155px",
                          fontSize: "10px",
                          color: "#94A3B8",
                          paddingBottom: "4px"
                        }}
                      >
                        <span>{Math.round(maxBarValue / 1000)}k</span>
                        <span>{Math.round((maxBarValue * 0.75) / 1000)}k</span>
                        <span>{Math.round((maxBarValue * 0.5) / 1000)}k</span>
                        <span>{Math.round((maxBarValue * 0.25) / 1000)}k</span>
                        <span>0</span>
                      </div>

                      <div
                        style={{
                          flex: 1,
                          display: "flex",
                          alignItems: "flex-end",
                          gap: "14px",
                          height: "160px",
                          paddingTop: "10px",
                          borderBottom: "1px solid #E2E8F0"
                        }}
                      >
                        {activityBars.map((item, idx) => {
                          const sHeight = item.successful
                            ? Math.max(4, Math.round(((item.successful || 0) / maxBarValue) * 140))
                            : 0;
                          const pHeight = item.processing
                            ? Math.max(4, Math.round(((item.processing || 0) / maxBarValue) * 140))
                            : 0;
                          const label =
                            item.monthLabel ||
                            new Date(item.year || new Date().getFullYear(), (item.month || idx + 1) - 1, 1).toLocaleString(
                              "en-US",
                              { month: "short" }
                            );

                          return (
                            <div
                              key={`${label}-${idx}`}
                              style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}
                            >
                              <div style={{ display: "flex", alignItems: "flex-end", gap: "4px", height: "142px" }}>
                                {sHeight > 0 && (
                                  <div
                                    title={`Successful: ${formatCurrency(item.successful || 0, currencyCode)}`}
                                    style={{
                                      width: "22px",
                                      height: `${sHeight}px`,
                                      backgroundColor: "#F97316",
                                      borderRadius: "4px 4px 0 0"
                                    }}
                                  />
                                )}
                                {pHeight > 0 && (
                                  <div
                                    title={`Processing: ${formatCurrency(item.processing || 0, currencyCode)}`}
                                    style={{
                                      width: "16px",
                                      height: `${pHeight}px`,
                                      backgroundColor: "#FDBA74",
                                      borderRadius: "4px 4px 0 0"
                                    }}
                                  />
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "10px", marginTop: "6px" }}>
                      <div style={{ width: "22px" }} />
                      <div style={{ flex: 1, display: "flex", gap: "14px" }}>
                        {activityBars.map((item, idx) => {
                          const label =
                            item.monthLabel ||
                            new Date(item.year || new Date().getFullYear(), (item.month || idx + 1) - 1, 1).toLocaleString(
                              "en-US",
                              { month: "short" }
                            );
                          return (
                            <div
                              key={`${label}-lbl-${idx}`}
                              style={{ flex: 1, textAlign: "center", fontSize: "11px", color: "#64748B", lineHeight: 1.25 }}
                            >
                              <div>{label}</div>
                              {item.yearLabel && (
                                <div style={{ fontSize: "10px", color: "#94A3B8" }}>{item.yearLabel}</div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  borderRadius: "12px",
                  padding: "20px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between"
                }}
              >
                <div>
                  <h2 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "#0F172A" }}>Your Payout Overview</h2>
                  <p style={{ fontSize: "12px", color: "#64748B", margin: "2px 0 14px" }}>
                    Recorded earnings distribution
                  </p>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "12px",
                      fontWeight: 600,
                      marginBottom: "6px"
                    }}
                  >
                    <span>{formatCurrency(summary.totalRecordedEarnings, currencyCode)} total</span>
                    <span style={{ color: "#16A34A" }}>100%</span>
                  </div>

                  <div
                    style={{
                      height: "10px",
                      borderRadius: "999px",
                      backgroundColor: "#E2E8F0",
                      overflow: "hidden",
                      display: "flex",
                      marginBottom: "18px"
                    }}
                  >
                    <div style={{ width: `${availPct}%`, backgroundColor: "#F97316" }} />
                    <div style={{ width: `${procPct}%`, backgroundColor: "#FDBA74" }} />
                    <div style={{ width: `${paidPct}%`, backgroundColor: "#16A34A" }} />
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "13px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748B" }}>
                        <strong style={{ color: "#F97316" }}>●</strong> Available for payout
                      </span>
                      <strong>{formatCurrency(summary.availableForPayout, currencyCode)}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748B" }}>
                        <strong style={{ color: "#D97706" }}>●</strong> Currently processing
                      </span>
                      <strong>{formatCurrency(summary.processingPayouts, currencyCode)}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748B" }}>
                        <strong style={{ color: "#16A34A" }}>●</strong> Successfully paid
                      </span>
                      <strong>{formatCurrency(summary.successfullyPaid, currencyCode)}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748B" }}>
                        <strong style={{ color: "#64748B" }}>●</strong> Awaiting eligibility
                      </span>
                      <strong>{formatCurrency(summary.awaitingEligibility || 0, currencyCode)}</strong>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: "#FFF3E0",
                    border: "1px solid #FFEDD5",
                    borderRadius: "10px",
                    padding: "11px 14px",
                    fontSize: "12px",
                    color: "#64748B",
                    marginTop: "16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    lineHeight: 1.4
                  }}
                >
                  <SmallInfoOutlineIcon color="#EA580C" size={18} />
                  <div>
                    <div>Availability follows approved eligibility rules.</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #E2E8F0",
              borderRadius: "12px",
              padding: "20px",
              marginBottom: "16px"
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <div>
                <h2 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "#0F172A" }}>Recent Payouts</h2>
                <p style={{ fontSize: "12px", color: "#64748B", margin: "2px 0 0" }}>
                  Your latest requested payouts and verified results
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView("history")}
                style={{
                  background: "none",
                  border: "none",
                  color: "#EA580C",
                  fontWeight: 600,
                  fontSize: "13px",
                  cursor: "pointer"
                }}
              >
                View All →
              </button>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #E2E8F0", color: "#64748B", textAlign: "left" }}>
                    <th style={{ padding: "10px 8px" }}>PAYOUT ID</th>
                    <th style={{ padding: "10px 8px" }}>DATE</th>
                    <th style={{ padding: "10px 8px" }}>AMOUNT</th>
                    <th style={{ padding: "10px 8px" }}>PAYOUT METHOD</th>
                    <th style={{ padding: "10px 8px" }}>STATUS</th>
                    <th style={{ padding: "10px 8px", textAlign: "right" }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {(historyData.items || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: "20px 8px", textAlign: "center", color: "#94A3B8" }}>
                        {loading ? "Loading payouts..." : "No payouts found."}
                      </td>
                    </tr>
                  ) : (
                    (historyData.items || []).slice(0, 4).map((row) => (
                      <tr key={row._id || row.payout_reference} style={{ borderBottom: "1px solid #F1F5F9" }}>
                        <td style={{ padding: "12px 8px", fontWeight: 700, color: "#0F172A" }}>{row.payout_reference}</td>
                        <td style={{ padding: "12px 8px", color: "#64748B" }}>{formatDate(row.created_at)}</td>
                        <td style={{ padding: "12px 8px", fontWeight: 700, color: "#0F172A" }}>
                          {formatCurrency(row.payout_amount, row.currency || currencyCode)}
                        </td>
                        <td style={{ padding: "12px 8px", color: "#64748B" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                            <MiniBankIcon color="#EA580C" />
                            <span>{row.payout_method || "—"}</span>
                          </span>
                        </td>
                        <td style={{ padding: "12px 8px" }}>
                          <StatusPill status={row.payout_status} />
                        </td>
                        <td style={{ padding: "12px 8px", textAlign: "right" }}>
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(row)}
                            style={{
                              background: "none",
                              border: "none",
                              color: "#EA580C",
                              fontWeight: 600,
                              cursor: "pointer"
                            }}
                          >
                            View Details &gt;
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#FFF3E0",
              border: "1px solid #FFEDD5",
              borderRadius: "12px",
              padding: "14px 18px",
              display: "flex",
              alignItems: "center",
              gap: "14px"
            }}
          >
            <InfoCircleBadgeIcon color="#EA580C" size={34} />
            <div style={{ lineHeight: 1.4 }}>
              <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#0F172A" }}>
                Important payout information
              </div>
              <div style={{ fontSize: "12.5px", color: "#64748B", marginTop: "2px" }}>
                Payout availability, processing time and approval requirements depend on your account&apos;s approved payout rules.
              </div>
            </div>
          </div>
        </div>
      )}

      {activeView === "request" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "14px" }}>
            <div>
              <h1 style={{ fontSize: "26px", fontWeight: 700, margin: 0, lineHeight: 1.15, color: "#0F172A" }}>
                Request a Payout
              </h1>
              <p style={{ fontSize: "14px", color: "#64748B", margin: "4px 0 8px" }}>
                Enter a full or partial amount from your eligible earnings and submit a payout request.
              </p>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  backgroundColor: "#FFEDD5",
                  color: "#EA580C",
                  borderRadius: "999px",
                  padding: "4px 10px",
                  fontSize: "11px",
                  fontWeight: 500
                }}
              >
                <span>ⓘ</span>
                <span>Full &amp; partial payouts supported (Min {formatCurrency(minAmount, currencyCode)})</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveView("dashboard")}
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #FED7AA",
                color: "#EA580C",
                borderRadius: "8px",
                padding: "9px 14px",
                fontWeight: 600,
                fontSize: "13px",
                cursor: "pointer",
                whiteSpace: "nowrap"
              }}
            >
              ← Back to Payouts
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1.55fr) minmax(295px, 1fr)",
              gap: "20px",
              alignItems: "stretch"
            }}
          >
            <form
              onSubmit={handleSubmitPayoutRequest}
              style={{ display: "flex", flexDirection: "column", gap: "16px", height: "100%" }}
            >
              <div
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #FED7AA",
                  borderLeft: "4px solid #F97316",
                  borderRadius: "12px",
                  padding: "18px 20px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  flexWrap: "wrap",
                  gap: "14px"
                }}
              >
                <div>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#64748B", letterSpacing: "0.04em" }}>
                    AVAILABLE FOR PAYOUT
                  </div>
                  <div style={{ fontSize: "28px", fontWeight: 700, margin: "6px 0", color: "#0F172A" }}>
                    {formatCurrency(availableBalance, currencyCode)}
                  </div>
                  <div style={{ fontSize: "12px", color: "#16A34A", fontWeight: 600 }}>● Eligible earnings</div>
                </div>

                <div style={{ display: "flex", alignItems: "flex-start", gap: "14px", flexWrap: "wrap" }}>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      gap: "6px",
                      paddingLeft: "14px",
                      borderLeft: "1px solid #F1F5F9"
                    }}
                  >
                    <span style={{ fontSize: "12px", color: "#64748B", maxWidth: "185px", lineHeight: 1.35 }}>
                      Amount currently identified as eligible under your account&apos;s payout rules.
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveView("history")}
                      style={{
                        backgroundColor: "#FFF7ED",
                        border: "1px solid #FED7AA",
                        color: "#EA580C",
                        borderRadius: "8px",
                        padding: "6px 12px",
                        fontSize: "12px",
                        fontWeight: 600,
                        cursor: "pointer",
                        whiteSpace: "nowrap"
                      }}
                    >
                      → View Earnings
                    </button>
                  </div>

                  <div
                    style={{
                      width: "34px",
                      height: "34px",
                      borderRadius: "8px",
                      backgroundColor: "#FFEDD5",
                      color: "#EA580C",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      alignSelf: "flex-start"
                    }}
                  >
                    <WalletOutlineIcon color="#EA580C" size={16} />
                  </div>
                </div>
              </div>

              <div
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  borderRadius: "12px",
                  padding: "22px",
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between"
                }}
              >
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                    <h2 style={{ fontSize: "17px", fontWeight: 700, margin: 0, color: "#0F172A" }}>Payout Information</h2>
                    <DocCheckIcon color="#EA580C" size={16} />
                  </div>
                  <p style={{ fontSize: "12px", color: "#64748B", margin: "0 0 18px" }}>
                    Enter a full or partial amount and confirm your payout destination before review.
                  </p>

                  <div style={{ marginBottom: "16px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Available Balance</label>
                      <span
                        style={{
                          fontSize: "10px",
                          fontWeight: 700,
                          color: "#EA580C",
                          backgroundColor: "#FFF7ED",
                          border: "1px solid #FED7AA",
                          padding: "2px 8px",
                          borderRadius: "6px",
                          letterSpacing: "0.04em"
                        }}
                      >
                        READ ONLY
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        backgroundColor: "#FFFBF5",
                        border: "1px solid #FED7AA",
                        borderRadius: "8px",
                        padding: "11px 12px"
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <WalletOutlineIcon color="#64748B" size={14} />
                        <span style={{ fontWeight: 700, fontSize: "14px", color: "#0F172A" }}>
                          {formatCurrency(availableBalance, currencyCode)}
                        </span>
                      </div>
                      <span title="Read-only balance" style={{ display: "inline-flex", alignItems: "center" }}>
                        <LockOutlineIcon color="#94A3B8" size={13} />
                      </span>
                    </div>
                  </div>

                  <div style={{ marginBottom: "16px" }}>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: "6px" }}>
                      Payout Amount (Full or Partial)
                    </label>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        border: "1px solid #FED7AA",
                        borderRadius: "8px",
                        overflow: "hidden",
                        backgroundColor: "#FFFFFF",
                        paddingRight: "8px"
                      }}
                    >
                      <span
                        style={{
                          backgroundColor: "#FFF7ED",
                          borderRight: "1px solid #FED7AA",
                          color: "#EA580C",
                          fontWeight: 700,
                          fontSize: "12px",
                          padding: "11px 12px",
                          userSelect: "none"
                        }}
                      >
                        {currencyCode}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={payoutAmount}
                        onChange={(e) => {
                          setPayoutAmount(e.target.value);
                          setReviewStep(false);
                          setSubmitError(null);
                        }}
                        style={{
                          flex: 1,
                          border: "none",
                          outline: "none",
                          padding: "10px 12px",
                          fontSize: "15px",
                          fontWeight: 700,
                          color: "#0F172A",
                          backgroundColor: "#FFFFFF"
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setPayoutAmount(availableBalance > 0 ? formatAmountInput(availableBalance) : "");
                          setReviewStep(false);
                          setSubmitError(null);
                        }}
                        style={{
                          backgroundColor: "#FFEDD5",
                          color: "#EA580C",
                          border: "none",
                          borderRadius: "6px",
                          padding: "5px 10px",
                          fontWeight: 600,
                          fontSize: "11px",
                          cursor: "pointer",
                          whiteSpace: "nowrap"
                        }}
                      >
                        Max available
                      </button>
                    </div>
                    <div style={{ fontSize: "11px", color: "#64748B", marginTop: "6px" }}>
                      ⓘ Enter any amount between {formatCurrency(minAmount, currencyCode)} and{" "}
                      {formatCurrency(availableBalance, currencyCode)} (up to 2 decimal places).
                    </div>
                    <div style={{ fontSize: "11px", color: "#EA580C", marginTop: "2px" }}>
                      Partial payouts keep remaining eligible earnings available for future withdrawals.
                    </div>
                  </div>

                  <div style={{ marginBottom: "16px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>Payout Destination</label>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          fontSize: "11px",
                          color: "#64748B",
                          backgroundColor: "#F8FAFC",
                          border: "1px solid #E2E8F0",
                          borderRadius: "6px",
                          padding: "2px 8px"
                        }}
                      >
                        <LockOutlineIcon color="#64748B" size={11} />
                        <span>Manage · Approval only</span>
                      </span>
                    </div>

                    <div
                      style={{
                        backgroundColor: "#FFFBF5",
                        border: "1px solid #FFEDD5",
                        borderRadius: "10px",
                        padding: "12px 14px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "10px",
                        flexWrap: "wrap"
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <div
                          style={{
                            width: "34px",
                            height: "34px",
                            borderRadius: "8px",
                            backgroundColor: "#FFEDD5",
                            color: "#EA580C",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0
                          }}
                        >
                          <MiniBankIcon color="#EA580C" size={16} />
                        </div>
                        <div>
                          <div style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A" }}>
                            {destinationRef || "No destination configured"}
                          </div>
                          {destinationLabel && (
                            <div style={{ fontSize: "11px", color: "#64748B", marginTop: "2px" }}>
                              {destinationLabel}
                            </div>
                          )}
                        </div>
                      </div>
                      <LockOutlineIcon color="#94A3B8" size={13} />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", color: "#16A34A", marginTop: "6px" }}>
                      <CircleCheckIcon color="#16A34A" size={14} />
                      <span>Destination details are securely protected.</span>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: "6px" }}>
                        Payout Method
                      </label>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          border: "1px solid #E2E8F0",
                          borderRadius: "8px",
                          paddingLeft: "10px",
                          backgroundColor: "#FFFFFF"
                        }}
                      >
                        <GearOutlineIcon color="#64748B" size={13} />
                        <select
                          value={payoutMethod}
                          onChange={(e) => {
                            setPayoutMethod(e.target.value);
                            setReviewStep(false);
                          }}
                          style={{
                            width: "100%",
                            border: "none",
                            outline: "none",
                            padding: "10px 10px 10px 8px",
                            fontSize: "12px",
                            fontWeight: 600,
                            backgroundColor: "transparent",
                            color: "#1E293B"
                          }}
                        >
                          <option value="Bank Transfer">Bank Transfer</option>
                          <option value="Payment Service">Payment Service</option>
                          <option value="Manual Transfer">Manual Transfer</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: "6px" }}>
                        Applicable Fees
                      </label>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          backgroundColor: "#F8FAFC",
                          border: "1px solid #E2E8F0",
                          borderRadius: "8px",
                          padding: "10px 12px"
                        }}
                      >
                        <ReceiptOutlineIcon color="#94A3B8" size={13} />
                        <span
                          style={{
                            fontSize: "12px",
                            color: "#64748B",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis"
                          }}
                        >
                          {feeAmount > 0 ? formatCurrency(feeAmount, currencyCode) : feeNote}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div
                      style={{
                        fontSize: "10px",
                        fontWeight: 700,
                        color: "#94A3B8",
                        letterSpacing: "0.04em",
                        marginBottom: "6px"
                      }}
                    >
                      VALIDATION STATUS
                    </div>

                    {amountValidationError || submitError ? (
                      <div
                        style={{
                          backgroundColor: "#FEF2F2",
                          border: "1px solid #FCA5A5",
                          color: "#DC2626",
                          borderRadius: "8px",
                          padding: "10px 12px",
                          fontSize: "12px",
                          fontWeight: 500,
                          display: "flex",
                          alignItems: "center",
                          gap: "8px"
                        }}
                      >
                        <ExclamationCircleIcon color="#DC2626" size={14} />
                        <span>{submitError || amountValidationError}</span>
                      </div>
                    ) : (
                      <div
                        style={{
                          backgroundColor: "#FFF7ED",
                          border: "1px solid #FFEDD5",
                          color: "#64748B",
                          borderRadius: "8px",
                          padding: "10px 12px",
                          fontSize: "12px"
                        }}
                      >
                        ⓘ Amount is within eligible balance ({formatCurrency(minAmount, currencyCode)} –{" "}
                        {formatCurrency(availableBalance, currencyCode)}).
                      </div>
                    )}

                    <div style={{ fontSize: "11px", color: "#64748B", marginTop: "6px" }}>
                      Your request will be validated before approval or processing.
                    </div>
                  </div>
                </div>

                <div>
                  {reviewStep && !amountValidationError && (
                    <div
                      style={{
                        backgroundColor: "#FFF7ED",
                        border: "1px solid #FED7AA",
                        borderRadius: "8px",
                        padding: "12px",
                        fontSize: "13px",
                        marginTop: "14px"
                      }}
                    >
                      Confirm submission of <strong>{formatCurrency(numericAmount, currencyCode)}</strong> via{" "}
                      <strong>{payoutMethod}</strong>
                      {destinationRef ? <> ({destinationRef})</> : null}?
                    </div>
                  )}

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      flexWrap: "wrap",
                      marginTop: "18px",
                      paddingTop: "14px",
                      borderTop: "1px solid #F1F5F9"
                    }}
                  >
                    <div style={{ display: "flex", gap: "10px" }}>
                      <button
                        type="submit"
                        disabled={submitting}
                        style={{
                          backgroundColor: "#F97316",
                          color: "#FFFFFF",
                          border: "none",
                          borderRadius: "8px",
                          padding: "11px 18px",
                          fontWeight: 600,
                          fontSize: "13px",
                          cursor: submitting ? "not-allowed" : "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "7px"
                        }}
                      >
                        <DocCheckIcon color="#FFFFFF" size={15} />
                        <span>
                          {submitting
                            ? "Submitting..."
                            : reviewStep
                            ? "Confirm & Submit Payout"
                            : "Review Payout Request"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReviewStep(false);
                          setSubmitError(null);
                          setActiveView("dashboard");
                        }}
                        style={{
                          backgroundColor: "#FFFFFF",
                          color: "#EA580C",
                          border: "1px solid #FED7AA",
                          borderRadius: "8px",
                          padding: "11px 18px",
                          fontWeight: 600,
                          fontSize: "13px",
                          cursor: "pointer"
                        }}
                      >
                        Cancel
                      </button>
                    </div>

                    <LockOutlineIcon color="#94A3B8" size={13} />
                  </div>
                </div>
              </div>
            </form>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: "16px",
                height: "100%"
              }}
            >
              <div style={{ backgroundColor: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "12px", padding: "20px" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "10px",
                    marginBottom: "12px"
                  }}
                >
                  <div>
                    <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "#0F172A" }}>Payout Summary</h3>
                    <p style={{ fontSize: "12px", color: "#64748B", margin: "2px 0 0" }}>
                      Payout request estimate
                    </p>
                  </div>
                  <div
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "8px",
                      backgroundColor: "#FFF7ED",
                      color: "#EA580C",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0
                    }}
                  >
                    <DocCheckIcon color="#EA580C" size={15} />
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", fontSize: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: "1px solid #F1F5F9" }}>
                    <span style={{ color: "#64748B" }}>Eligible balance</span>
                    <strong style={{ color: "#0F172A" }}>{formatCurrency(availableBalance, currencyCode)}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: "1px solid #F1F5F9" }}>
                    <span style={{ color: "#64748B" }}>Requested amount</span>
                    <strong style={{ color: "#EA580C", fontSize: "13px" }}>
                      {formatCurrency(validRequestedAmount, currencyCode)}
                    </strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: "1px solid #F1F5F9" }}>
                    <span style={{ color: "#64748B" }}>Applicable fees</span>
                    <strong style={{ color: "#0F172A" }}>
                      {feeAmount > 0 ? formatCurrency(feeAmount, currencyCode) : "Subject to configuration"}
                    </strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: "1px solid #F1F5F9" }}>
                    <span style={{ color: "#64748B" }}>Expected net transfer</span>
                    <strong style={{ color: "#0F172A" }}>
                      {validRequestedAmount > 0 && feeAmount > 0
                        ? formatCurrency(expectedNetTransfer, currencyCode)
                        : "Confirmed during processing"}
                    </strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "9px 0" }}>
                    <span style={{ color: "#64748B" }}>Destination</span>
                    <strong style={{ color: "#0F172A" }}>
                      {last4Digits ? `Account ending ${last4Digits}` : "—"}
                    </strong>
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: "#FFF7ED",
                    border: "1px solid #FFEDD5",
                    borderRadius: "8px",
                    padding: "10px 12px",
                    fontSize: "11px",
                    color: "#EA580C",
                    marginTop: "10px",
                    lineHeight: 1.45
                  }}
                >
                  <strong>ⓘ Submission does not mean payout completion.</strong>
                  <div style={{ color: "#EA580C", marginTop: "2px" }}>
                    Processing and approval are separate steps.
                  </div>
                </div>
              </div>

              <div
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  borderRadius: "14px",
                  padding: "22px",
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between"
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
                    <span
                      style={{
                        width: "34px",
                        height: "34px",
                        borderRadius: "999px",
                        backgroundColor: "#FFE8CC",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0
                      }}
                    >
                      <ShieldCheckIcon color="#EA580C" size={17} />
                    </span>
                    <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "#0F172A" }}>
                      Eligibility &amp; Validation
                    </h3>
                  </div>

                  <div
                    style={{
                      backgroundColor: "#FFEDD6",
                      border: "1px solid #FCD8AC",
                      borderRadius: "12px",
                      padding: "13px 15px",
                      fontSize: "12.5px",
                      color: "#B45309",
                      lineHeight: 1.5,
                      marginBottom: "14px"
                    }}
                  >
                    Before processing, the system verifies eligibility, allocation, provider status and approval rules.
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between" }}>
                  {eligibilityChecks.map((item, idx) => {
                    const isLast = idx === eligibilityChecks.length - 1;
                    return (
                      <div
                        key={idx}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          padding: "11px 2px",
                          borderBottomWidth: isLast ? "0px" : "1px",
                          borderBottomStyle: isLast ? "none" : "solid",
                          borderBottomColor: isLast ? "transparent" : "#F1F5F9",
                          color: "#0F172A",
                          fontSize: "13px",
                          fontWeight: 600
                        }}
                      >
                        <EligibilityRowIcon kind={item.kind} />
                        <span>{item.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div
                style={{
                  backgroundColor: "#FFEDD6",
                  border: "1px solid #FCD8AC",
                  borderLeft: "4px solid #F97316",
                  borderRadius: "12px",
                  padding: "16px 18px"
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "#0F172A",
                    marginBottom: "6px"
                  }}
                >
                  <LockOutlineIcon color="#EA580C" size={13} />
                  <span>Protected payout workflow</span>
                </div>
                <p style={{ fontSize: "12px", color: "#334155", margin: 0, lineHeight: 1.5 }}>
                  Only authenticated providers may request their own payouts. System-maintained payout results cannot be edited here.
                </p>
                <div style={{ fontSize: "11px", color: "#C25912", marginTop: "8px", fontWeight: 500 }}>
                  Final terms, fees and currency depend on configuration.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeView === "history" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "10px" }}>
            <div>
              <h1 style={{ fontSize: "26px", fontWeight: 700, margin: 0, lineHeight: 1.15, color: "#0F172A" }}>Payout History</h1>
              <p style={{ fontSize: "14px", color: "#64748B", margin: "2px 0 0" }}>
                View and track your payout transactions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveView("dashboard")}
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #FED7AA",
                color: "#EA580C",
                borderRadius: "8px",
                padding: "9px 14px",
                fontWeight: 600,
                fontSize: "13px",
                cursor: "pointer",
                whiteSpace: "nowrap"
              }}
            >
              ← Back to Dashboard
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
              marginBottom: "14px"
            }}
          >
            <div
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E2E8F0",
                borderRadius: "12px",
                padding: "18px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start"
              }}
            >
              <div>
                <div style={{ fontSize: "12px", color: "#64748B", fontWeight: 600 }}>Total Successful Payouts</div>
                <div style={{ fontSize: "24px", fontWeight: 700, margin: "6px 0", color: "#0F172A" }}>
                  {formatCurrency(historyData.summary?.totalSuccessful ?? 0, currencyCode)}
                </div>
                <div style={{ fontSize: "12px", color: "#16A34A" }}>● Verified successful transfers</div>
              </div>
              <span
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "999px",
                  backgroundColor: "#DCFCE7",
                  color: "#16A34A",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "13px",
                  fontWeight: 700
                }}
              >
                ✓
              </span>
            </div>

            <div
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E2E8F0",
                borderRadius: "12px",
                padding: "18px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start"
              }}
            >
              <div>
                <div style={{ fontSize: "12px", color: "#64748B", fontWeight: 600 }}>Currently Processing</div>
                <div style={{ fontSize: "24px", fontWeight: 700, margin: "6px 0", color: "#0F172A" }}>
                  {formatCurrency(historyData.summary?.currentlyProcessing ?? 0, currencyCode)}
                </div>
                <div style={{ fontSize: "12px", color: "#EA580C" }}>● Awaiting verified payment result</div>
              </div>
              <span
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "999px",
                  backgroundColor: "#FFF7ED",
                  color: "#EA580C",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "13px",
                  fontWeight: 700
                }}
              >
                ◔
              </span>
            </div>

            <div
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E2E8F0",
                borderRadius: "12px",
                padding: "18px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start"
              }}
            >
              <div>
                <div style={{ fontSize: "12px", color: "#64748B", fontWeight: 600 }}>Unresolved / Requires Review</div>
                <div style={{ fontSize: "24px", fontWeight: 700, margin: "6px 0", color: "#0F172A" }}>
                  {historyData.summary?.unresolvedCount ?? 0} payouts
                </div>
                <div style={{ fontSize: "12px", color: "#D97706" }}>● Not yet confirmed as successful</div>
              </div>
              <span
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "999px",
                  backgroundColor: "#FEF3C7",
                  color: "#D97706",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "13px",
                  fontWeight: 700
                }}
              >
                ⚠
              </span>
            </div>
          </div>

          <div style={{ backgroundColor: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "12px", padding: "16px", marginBottom: "18px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                flexWrap: "wrap",
                marginBottom: "12px"
              }}
            >
              <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: 700, color: "#0F172A" }}>
                <FilterFunnelIcon color="#F97316" size={14} />
                <span>Search &amp; Filter</span>
              </div>
              <span style={{ fontSize: "11px", color: "#64748B" }}>
                Filters apply to this provider&apos;s payout records
              </span>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: "12px",
                alignItems: "end"
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: "10px", fontWeight: 700, color: "#64748B", marginBottom: "5px" }}>
                  SEARCH
                </label>
                <input
                  type="text"
                  placeholder="Search payout ID"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    border: "1px solid #E2E8F0",
                    borderRadius: "8px",
                    padding: "9px 12px",
                    fontSize: "12px",
                    color: "#1E293B"
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "10px", fontWeight: 700, color: "#64748B", marginBottom: "5px" }}>
                  STATUS
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{
                    width: "100%",
                    border: "1px solid #E2E8F0",
                    borderRadius: "8px",
                    padding: "9px 12px",
                    fontSize: "12px",
                    backgroundColor: "#FFFFFF",
                    color: "#1E293B"
                  }}
                >
                  {ALL_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "10px", fontWeight: 700, color: "#64748B", marginBottom: "5px" }}>
                  DATE RANGE
                </label>
                <select
                  value={dateRangeFilter}
                  onChange={(e) => setDateRangeFilter(e.target.value)}
                  style={{
                    width: "100%",
                    border: "1px solid #E2E8F0",
                    borderRadius: "8px",
                    padding: "9px 12px",
                    fontSize: "12px",
                    backgroundColor: "#FFFFFF",
                    color: "#1E293B"
                  }}
                >
                  <option value="all">Select date range</option>
                  <option value="30d">Last 30 days</option>
                  <option value="90d">Last 90 days</option>
                  <option value="180d">Last 6 months</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "10px", fontWeight: 700, color: "#64748B", marginBottom: "5px" }}>
                  SORT
                </label>
                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  style={{
                    width: "100%",
                    border: "1px solid #E2E8F0",
                    borderRadius: "8px",
                    padding: "9px 12px",
                    fontSize: "12px",
                    backgroundColor: "#FFFFFF",
                    color: "#1E293B"
                  }}
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={handleApplyHistoryFilters}
                  style={{
                    backgroundColor: "#FFF7ED",
                    border: "1px solid #FED7AA",
                    color: "#EA580C",
                    borderRadius: "8px",
                    padding: "9px 14px",
                    fontWeight: 600,
                    fontSize: "12px",
                    cursor: "pointer",
                    whiteSpace: "nowrap"
                  }}
                >
                  Apply Filters
                </button>
                <button
                  type="button"
                  onClick={handleClearHistoryFilters}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#EA580C",
                    fontWeight: 500,
                    fontSize: "12px",
                    cursor: "pointer",
                    whiteSpace: "nowrap"
                  }}
                >
                  Clear Filters
                </button>
              </div>
            </div>

            <div style={{ fontSize: "10px", color: "#94A3B8", marginTop: "10px" }}>
              STATUS OPTIONS Pending · Awaiting Approval · Approved · Processing · Successful · Failed · Rejected · Cancelled · Requires Review · Reversed
            </div>
          </div>

          <div style={{ backgroundColor: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "12px", padding: "20px", marginBottom: "16px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                marginBottom: "14px",
                flexWrap: "wrap"
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <h2 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "#0F172A" }}>All Payouts</h2>
                  <span
                    style={{
                      backgroundColor: "#FFF7ED",
                      color: "#EA580C",
                      fontSize: "11px",
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: "999px"
                    }}
                  >
                    {totalHistoryCount}
                  </span>
                </div>
                <p style={{ fontSize: "12px", color: "#64748B", margin: "2px 0 0" }}>
                  Review payout information and latest verified status
                </p>
              </div>
              <span style={{ fontSize: "10px", fontWeight: 700, color: "#94A3B8", letterSpacing: "0.04em" }}>
                PROVIDER RECORDS ONLY
              </span>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #E2E8F0", color: "#64748B", textAlign: "left", fontSize: "11px" }}>
                    <th style={{ padding: "10px 8px" }}>PAYOUT REFERENCE</th>
                    <th style={{ padding: "10px 8px" }}>REQUEST DATE</th>
                    <th style={{ padding: "10px 8px" }}>AMOUNT</th>
                    <th style={{ padding: "10px 8px" }}>PAYOUT METHOD</th>
                    <th style={{ padding: "10px 8px" }}>DESTINATION</th>
                    <th style={{ padding: "10px 8px" }}>STATUS</th>
                    <th style={{ padding: "10px 8px", textAlign: "right" }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedHistoryItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ padding: "20px 8px", textAlign: "center", color: "#94A3B8" }}>
                        {loading ? "Loading payouts..." : "No payouts found."}
                      </td>
                    </tr>
                  ) : (
                    paginatedHistoryItems.map((row) => {
                      const rowLast4 = row.destination_ref ? String(row.destination_ref).slice(-4) : "";
                      return (
                        <tr key={row._id || row.payout_reference} style={{ borderBottom: "1px solid #F1F5F9" }}>
                          <td style={{ padding: "13px 8px", fontWeight: 700, color: "#0F172A" }}>{row.payout_reference}</td>
                          <td style={{ padding: "13px 8px", color: "#64748B", fontSize: "12px" }}>{formatDate(row.created_at)}</td>
                          <td style={{ padding: "13px 8px", fontWeight: 700, color: "#0F172A" }}>
                            {formatCurrency(row.payout_amount, row.currency || currencyCode)}
                          </td>
                          <td style={{ padding: "13px 8px", color: "#64748B", fontSize: "12px" }}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                              <MiniBankIcon color="#EA580C" />
                              <span>{row.payout_method || "—"}</span>
                            </span>
                          </td>
                          <td style={{ padding: "13px 8px", color: "#64748B", fontSize: "12px" }}>
                            {rowLast4 ? `•••• ${rowLast4}` : "—"}
                          </td>
                          <td style={{ padding: "13px 8px" }}>
                            <StatusPill status={row.payout_status} />
                          </td>
                          <td style={{ padding: "13px 8px", textAlign: "right" }}>
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(row)}
                              style={{
                                background: "none",
                                border: "none",
                                color: "#EA580C",
                                fontWeight: 600,
                                fontSize: "12px",
                                cursor: "pointer"
                              }}
                            >
                              View Details &gt;
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
                paddingTop: "14px",
                marginTop: "6px",
                borderTop: "1px solid #F1F5F9",
                fontSize: "12px",
                color: "#64748B"
              }}
            >
              <div>
                Showing {showingStart}–{showingEnd} of {totalHistoryCount} payouts
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  style={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #E2E8F0",
                    borderRadius: "6px",
                    padding: "5px 10px",
                    fontSize: "12px",
                    color: safePage <= 1 ? "#CBD5E1" : "#64748B",
                    cursor: safePage <= 1 ? "not-allowed" : "pointer"
                  }}
                >
                  &lt; Previous
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    style={{
                      backgroundColor: safePage === pageNum ? "#F97316" : "#FFFFFF",
                      color: safePage === pageNum ? "#FFFFFF" : "#64748B",
                      border: `1px solid ${safePage === pageNum ? "#F97316" : "#E2E8F0"}`,
                      borderRadius: "6px",
                      width: "28px",
                      height: "28px",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  style={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #E2E8F0",
                    borderRadius: "6px",
                    padding: "5px 10px",
                    fontSize: "12px",
                    color: safePage >= totalPages ? "#CBD5E1" : "#64748B",
                    cursor: safePage >= totalPages ? "not-allowed" : "pointer"
                  }}
                >
                  Next &gt;
                </button>
              </div>
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#FFF7ED",
              border: "1px solid #FFEDD5",
              borderRadius: "12px",
              padding: "14px 16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px"
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
              <span style={{ color: "#EA580C", fontWeight: 700, fontSize: "14px", lineHeight: 1.3 }}>ⓘ</span>
              <div>
                <div style={{ fontSize: "12px", fontWeight: 700, color: "#0F172A" }}>Payout record status</div>
                <div style={{ fontSize: "11px", color: "#64748B", marginTop: "2px" }}>
                  Payout records reflect their latest verified status. Transactions requiring review remain unresolved until their outcome is confirmed.
                </div>
              </div>
            </div>
            <ShieldCheckIcon color="#EA580C" size={15} />
          </div>
        </div>
      )}

      {activeView === "details" && (
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              marginBottom: "14px",
              flexWrap: "wrap"
            }}
          >
            <div>
              <h1 style={{ fontSize: "26px", fontWeight: 700, margin: 0, lineHeight: 1.15, color: "#0F172A" }}>
                Payout Details
              </h1>
              <p style={{ fontSize: "14px", color: "#64748B", margin: "2px 0 0" }}>
                View your payout transaction and processing information.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveView("history")}
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #FED7AA",
                color: "#EA580C",
                borderRadius: "8px",
                padding: "9px 14px",
                fontWeight: 600,
                fontSize: "13px",
                cursor: "pointer",
                whiteSpace: "nowrap"
              }}
            >
              ← Back to Payout History
            </button>
          </div>

          {loadingDetail ? (
            <div style={{ backgroundColor: "#FFFFFF", padding: "24px", borderRadius: "12px", border: "1px solid #E2E8F0" }}>
              Loading payout details...
            </div>
          ) : !detailPayout ? (
            <div
              role={detailError ? "alert" : undefined}
              style={{ backgroundColor: "#FFFFFF", padding: "24px", borderRadius: "12px", border: "1px solid #E2E8F0", color: "#64748B" }}
            >
              {detailError || "No payout details found."}
            </div>
          ) : (
            <>
              {detailPayout.payout_status === "Rejected" && (
                <div
                  style={{
                    backgroundColor: "#FEF2F2",
                    border: "1px solid #FECACA",
                    borderRadius: "10px",
                    padding: "14px 16px",
                    marginBottom: "16px",
                    color: "#991B1B",
                    fontSize: "13px"
                  }}
                >
                  <div style={{ fontWeight: 700 }}>Rejection reason</div>
                  <div style={{ marginTop: "4px", wordBreak: "break-word", whiteSpace: "pre-wrap" }}>
                    {detailPayout.failure_reason || "No reason on file."}
                  </div>
                </div>
              )}

              <div
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  borderLeft: "4px solid #F97316",
                  borderRadius: "12px",
                  padding: "20px 22px",
                  marginBottom: "18px",
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1.15fr) minmax(0, 1fr) minmax(0, 1fr)",
                  gap: "20px",
                  alignItems: "center"
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "12px",
                    minWidth: 0,
                    paddingRight: "16px",
                    borderRight: "1px solid #F1F5F9"
                  }}
                >
                  <div
                    style={{
                      width: "38px",
                      height: "38px",
                      borderRadius: "10px",
                      backgroundColor: "#FFF7ED",
                      border: "1px solid #FFEDD5",
                      color: "#EA580C",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0
                    }}
                  >
                    <ReceiptOutlineIcon color="#EA580C" size={16} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "10px", fontWeight: 700, color: "#64748B", letterSpacing: "0.05em" }}>
                      PAYOUT REFERENCE
                    </div>
                    <div style={{ fontSize: "20px", fontWeight: 700, marginTop: "3px", color: "#0F172A", wordBreak: "break-word" }}>
                      {detailPayout.payout_reference || "—"}
                    </div>
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        backgroundColor: "#FFF7ED",
                        border: "1px solid #FFEDD5",
                        color: "#EA580C",
                        borderRadius: "6px",
                        padding: "3px 8px",
                        fontSize: "10px",
                        fontWeight: 600,
                        marginTop: "8px"
                      }}
                    >
                      <LockOutlineIcon color="#EA580C" size={11} />
                      <span>Provider access only</span>
                    </div>
                  </div>
                </div>

                <div style={{ minWidth: 0, paddingRight: "16px", borderRight: "1px solid #F1F5F9" }}>
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#64748B", letterSpacing: "0.05em" }}>
                    PAYOUT AMOUNT
                  </div>
                  <div style={{ fontSize: "26px", fontWeight: 700, marginTop: "4px", color: "#0F172A" }}>
                    {formatCurrency(detailPayout.payout_amount, detailPayout.currency || currencyCode)}
                  </div>
                  <div style={{ fontSize: "11px", color: "#64748B", marginTop: "4px" }}>
                    Verified payout request amount
                  </div>
                </div>

                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#64748B", letterSpacing: "0.05em", marginBottom: "6px" }}>
                    CURRENT VERIFIED STATUS
                  </div>
                  <StatusPill status={detailPayout.payout_status} />
                  <div style={{ fontSize: "11px", color: "#64748B", marginTop: "8px" }}>
                    {detailPayout.completed_at ? (
                      <>
                        Completion verified <strong>on {formatDate(detailPayout.completed_at)}</strong>
                      </>
                    ) : (
                      "Status reflects latest verified record"
                    )}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1.4fr) minmax(320px, 1fr)",
                  gap: "18px",
                  alignItems: "stretch"
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: "18px", minWidth: 0, height: "100%" }}>
                  <div style={{ backgroundColor: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: "12px", padding: "20px 22px" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "16px",
                        paddingBottom: "12px",
                        borderBottom: "1px solid #F1F5F9"
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <DocumentTextIcon color="#EA580C" size={16} />
                        <h2 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "#0F172A" }}>
                          Transaction Information
                        </h2>
                      </div>
                      <span
                        style={{
                          fontSize: "10px",
                          fontWeight: 700,
                          color: "#94A3B8",
                          letterSpacing: "0.05em",
                          backgroundColor: "#F8FAFC",
                          border: "1px solid #E2E8F0",
                          borderRadius: "6px",
                          padding: "2px 8px"
                        }}
                      >
                        READ-ONLY
                      </span>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "14px 24px", fontSize: "13px" }}>
                      <div style={{ borderBottom: "1px solid #F1F5F9", paddingBottom: "10px" }}>
                        <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em" }}>PAYOUT ID</div>
                        <strong style={{ marginTop: "4px", display: "block", color: "#0F172A" }}>
                          {detailPayout.payout_reference || "—"}
                        </strong>
                      </div>
                      <div style={{ borderBottom: "1px solid #F1F5F9", paddingBottom: "10px" }}>
                        <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em" }}>PROVIDER</div>
                        <strong style={{ marginTop: "4px", display: "block", color: "#0F172A" }}>
                          {detailPayout.provider_name || "Service Provider"}
                        </strong>
                      </div>
                      <div style={{ borderBottom: "1px solid #F1F5F9", paddingBottom: "10px" }}>
                        <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em" }}>CREATED DATE</div>
                        <strong style={{ marginTop: "4px", display: "block", color: "#0F172A" }}>
                          {formatDate(detailPayout.created_at)}
                        </strong>
                      </div>
                      <div style={{ borderBottom: "1px solid #F1F5F9", paddingBottom: "10px" }}>
                        <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em" }}>INITIATED DATE</div>
                        <strong style={{ marginTop: "4px", display: "block", color: "#0F172A" }}>
                          {detailPayout.initiated_at ? formatDate(detailPayout.initiated_at) : formatDate(detailPayout.created_at)}
                        </strong>
                      </div>
                      <div style={{ borderBottom: "1px solid #F1F5F9", paddingBottom: "10px" }}>
                        <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em" }}>COMPLETED DATE</div>
                        <strong style={{ marginTop: "4px", display: "block", color: "#0F172A" }}>
                          {detailPayout.completed_at ? formatDate(detailPayout.completed_at) : "Pending"}
                        </strong>
                      </div>
                      <div style={{ borderBottom: "1px solid #F1F5F9", paddingBottom: "10px" }}>
                        <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em" }}>PAYOUT AMOUNT</div>
                        <strong style={{ marginTop: "4px", display: "block", color: "#0F172A" }}>
                          {formatCurrency(detailPayout.payout_amount, detailPayout.currency || currencyCode)}
                        </strong>
                      </div>
                      <div style={{ borderBottom: "1px solid #F1F5F9", paddingBottom: "10px" }}>
                        <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em" }}>CURRENCY</div>
                        <strong style={{ marginTop: "4px", display: "block", color: "#0F172A" }}>
                          {detailPayout.currency || currencyCode}
                        </strong>
                      </div>
                      <div style={{ borderBottom: "1px solid #F1F5F9", paddingBottom: "10px" }}>
                        <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em" }}>CURRENT STATUS</div>
                        <strong
                          style={{
                            marginTop: "4px",
                            display: "block",
                            color:
                              detailPayout.payout_status === "Successful"
                                ? "#16A34A"
                                : detailPayout.payout_status === "Failed" || detailPayout.payout_status === "Rejected"
                                ? "#DC2626"
                                : "#EA580C"
                          }}
                        >
                          {detailPayout.payout_status}
                        </strong>
                      </div>
                      <div style={{ borderBottom: "1px solid #F1F5F9", paddingBottom: "10px" }}>
                        <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em" }}>PAYOUT METHOD</div>
                        <strong style={{ marginTop: "4px", display: "block", color: "#0F172A" }}>
                          {detailPayout.payout_method || "—"}
                        </strong>
                      </div>
                      <div style={{ borderBottom: "1px solid #F1F5F9", paddingBottom: "10px" }}>
                        <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em" }}>DESTINATION REFERENCE</div>
                        <strong style={{ marginTop: "4px", display: "block", color: "#0F172A" }}>
                          {detailPayout.destination_ref
                            ? `Account •••• ${String(detailPayout.destination_ref).slice(-4)}`
                            : "—"}
                        </strong>
                      </div>
                      <div style={{ paddingTop: "2px" }}>
                        <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em" }}>EXTERNAL TRANSACTION REFERENCE</div>
                        <strong style={{ marginTop: "4px", display: "block", color: "#0F172A", wordBreak: "break-word" }}>
                          {detailPayout.external_txn_ref || "—"}
                        </strong>
                      </div>
                      <div style={{ paddingTop: "2px" }}>
                        <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700, letterSpacing: "0.04em" }}>RECORD VISIBILITY</div>
                        <strong style={{ marginTop: "4px", display: "block", color: "#0F172A" }}>
                          Provider account only
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #E2E8F0",
                      borderRadius: "12px",
                      padding: "20px 22px",
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between"
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: "12px",
                          flexWrap: "wrap",
                          gap: "8px"
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <LayersStackIcon color="#EA580C" size={16} />
                          <h2 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "#0F172A" }}>Related Earnings</h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveView("history")}
                          style={{
                            background: "none",
                            border: "none",
                            color: "#EA580C",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px"
                          }}
                        >
                          <ExternalArrowIcon color="#EA580C" size={12} />
                          <span>View Earnings History</span>
                        </button>
                      </div>

                      <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                          <thead>
                            <tr
                              style={{
                                backgroundColor: "#FFFBF5",
                                color: "#64748B",
                                textAlign: "left",
                                fontSize: "10px",
                                letterSpacing: "0.04em"
                              }}
                            >
                              <th style={{ padding: "10px 10px" }}>EARNINGS REFERENCE</th>
                              <th style={{ padding: "10px 10px" }}>RELATED BOOKING</th>
                              <th style={{ padding: "10px 10px" }}>ELIGIBLE AMOUNT</th>
                              <th style={{ padding: "10px 10px", textAlign: "right" }}>ALLOCATION</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detailEarnings.length > 0 ? (
                              detailEarnings.map((er, idx) => (
                                <tr key={er._id || idx} style={{ borderBottom: "1px solid #F1F5F9" }}>
                                  <td style={{ padding: "12px 10px", fontWeight: 700, color: "#0F172A" }}>
                                    {er.earningsRef ||
                                    er.earnings_reference ||
                                    er.earningsRefCode ||
                                    er.earnings_ref ||
                                    er.reference ||
                                    er.earningId?.earnings_reference ||
                                    (er._id ? `ERN-${String(er._id).slice(-6).toUpperCase()}` : "—")}
                                  </td>
                                  <td style={{ padding: "12px 10px", color: "#64748B", fontSize: "12px" }}>
                                    {er.bookingRef || er.booking_reference || String(er.booking_id || "—")}
                                  </td>
                                  <td style={{ padding: "12px 10px", fontWeight: 700, color: "#0F172A" }}>
                                    {formatCurrency(er.earnings_amount, er.currency || currencyCode)}
                                  </td>
                                  <td
                                    style={{
                                      padding: "12px 10px",
                                      textAlign: "right",
                                      color: "#16A34A",
                                      fontSize: "12px",
                                      fontWeight: 600
                                    }}
                                  >
                                    ✓ Included
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={4} style={{ padding: "18px 10px", textAlign: "center", color: "#94A3B8", fontSize: "12px" }}>
                                  No related earnings records found.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        paddingTop: "14px",
                        marginTop: "12px",
                        borderTop: "1px solid #F1F5F9",
                        fontSize: "12px"
                      }}
                    >
                      <span style={{ color: "#94A3B8", fontWeight: 700, fontSize: "10px", letterSpacing: "0.05em" }}>
                        TOTAL ALLOCATED
                      </span>
                      <strong style={{ fontSize: "15px", color: "#0F172A" }}>
                        {formatCurrency(totalAllocatedAmount, detailPayout.currency || currencyCode)}
                      </strong>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "18px", minWidth: 0, height: "100%" }}>
                  <div
                    style={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #E2E8F0",
                      borderRadius: "12px",
                      padding: "20px 22px",
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between"
                    }}
                  >
                    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <PulseActivityIcon color="#EA580C" size={16} />
                        <h2 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "#0F172A" }}>
                          Payout Processing Timeline
                        </h2>
                      </div>
                      <p
                        style={{
                          fontSize: "12px",
                          color: "#64748B",
                          margin: "4px 0 20px",
                          paddingBottom: "12px",
                          borderBottom: "1px solid #F1F5F9"
                        }}
                      >
                        Illustrative verified event sequence
                      </p>

                      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                        {timelineItems.map((item, i) => {
                          const isLast = i === timelineItems.length - 1;
                          const isSuccessStep =
                            isLast &&
                            (item.color === "#16A34A" ||
                              String(item.step || "").toLowerCase().includes("successful"));
                          const isErrorStep =
                            isLast &&
                            (item.color === "#DC2626" ||
                              String(item.step || "").toLowerCase().includes("failed") ||
                              String(item.step || "").toLowerCase().includes("rejected"));
                          const ringColor = isSuccessStep
                            ? "#16A34A"
                            : isErrorStep
                            ? "#DC2626"
                            : "#F97316";

                          return (
                            <div
                              key={i}
                              style={{
                                display: "flex",
                                alignItems: "stretch",
                                gap: "14px",
                                flex: isLast ? "0 0 auto" : 1
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  flexDirection: "column",
                                  alignItems: "center",
                                  width: "24px",
                                  flexShrink: 0
                                }}
                              >
                                <TimelineRingCheck
                                  color={ringColor}
                                  completed={true}
                                  state="completed"
                                />
                                {!isLast && (
                                  <div
                                    style={{
                                      width: "1.5px",
                                      flex: 1,
                                      minHeight: "34px",
                                      backgroundColor: "#E2E8F0",
                                      margin: "2px 0"
                                    }}
                                  />
                                )}
                              </div>

                              <div
                                style={{
                                  flex: 1,
                                  minWidth: 0,
                                  paddingBottom: isLast ? "2px" : "20px",
                                  paddingTop: "1px"
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "baseline",
                                    gap: "12px"
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: "13.5px",
                                      fontWeight: 700,
                                      color: isSuccessStep
                                        ? "#16A34A"
                                        : isErrorStep
                                        ? "#DC2626"
                                        : "#0F172A"
                                    }}
                                  >
                                    {item.step}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11.5px",
                                      fontWeight: 500,
                                      color: "#94A3B8",
                                      whiteSpace: "nowrap",
                                      flexShrink: 0
                                    }}
                                  >
                                    {item.timestamp ? formatDate(item.timestamp) : "—"}
                                  </div>
                                </div>
                                <div
                                  style={{
                                    fontSize: "12px",
                                    color: "#64748B",
                                    marginTop: "3px",
                                    lineHeight: 1.45
                                  }}
                                >
                                  {item.description}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div
                      style={{
                        backgroundColor: "#FFF7ED",
                        border: "1px solid #FFEDD5",
                        borderRadius: "8px",
                        padding: "11px 12px",
                        fontSize: "11.5px",
                        color: "#EA580C",
                        marginTop: "20px",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px"
                      }}
                    >
                      <span style={{ fontWeight: 700, fontSize: "13px" }}>ⓘ</span>
                      <span>Approval steps vary by configured payout rules.</span>
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: "#FFFFFF",
                      border: `1px solid ${
                        detailPayout.payout_status === "Successful"
                          ? "#BBF7D0"
                          : detailPayout.payout_status === "Failed" || detailPayout.payout_status === "Rejected"
                          ? "#FECACA"
                          : "#FED7AA"
                      }`,
                      borderRadius: "12px",
                      padding: "18px 20px",
                      display: "flex",
                      alignItems: "center",
                      gap: "12px"
                    }}
                  >
                    <DetailStatusBadgeIcon status={detailPayout.payout_status} />
                    <div>
                      <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#0F172A" }}>
                        {detailPayout.payout_status === "Successful"
                          ? "Verified successful result"
                          : `Current status: ${detailPayout.payout_status}`}
                      </div>
                      <div style={{ fontSize: "12px", color: "#64748B", marginTop: "2px", lineHeight: 1.4 }}>
                        {detailPayout.payout_status === "Successful"
                          ? "This payout has a verified successful processing result."
                          : "Latest status recorded from payout processing."}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div
                style={{
                  backgroundColor: "#FFF7ED",
                  border: "1px solid #FFEDD5",
                  borderRadius: "10px",
                  padding: "12px 16px",
                  fontSize: "12px",
                  color: "#1E293B",
                  marginTop: "18px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px"
                }}
              >
                <span style={{ color: "#EA580C", fontWeight: 700, fontSize: "14px" }}>ⓘ</span>
                <span>
                  Other payout records may be pending, processing, failed, or require review. Statuses are shown only after verification.
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                  marginTop: "16px"
                }}
              >
                <div style={{ fontSize: "11px", color: "#94A3B8" }}>Financial details masked for privacy</div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => setActiveView("history")}
                    style={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #FED7AA",
                      color: "#EA580C",
                      borderRadius: "8px",
                      padding: "9px 14px",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    ← Back to History
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveView("history")}
                    style={{
                      backgroundColor: "#F97316",
                      border: "none",
                      color: "#FFFFFF",
                      borderRadius: "8px",
                      padding: "9px 16px",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "7px"
                    }}
                  >
                    <LayersStackIcon color="#FFFFFF" size={14} />
                    <span>View Related Earnings</span>
                    <ExternalArrowIcon color="#FFFFFF" size={12} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}