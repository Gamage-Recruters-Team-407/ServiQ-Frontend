"use client";

import { useState } from "react";
import { BadgeCheck, Star } from "lucide-react";
import { assetUrl } from "@/services/providerService";
import { AVAILABILITY_STYLES } from "./compareUtils";

const initials = (name) =>
  String(name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

export function ProviderAvatar({ provider, size = 48, showVerified = false }) {
  const image = assetUrl(provider.profile_image);
  const [failedImage, setFailedImage] = useState(null);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {image && failedImage !== image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt={provider.name}
          onError={() => setFailedImage(image)}
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center rounded-full bg-[#FFEDD5] font-bold text-[#C2410C]"
          style={{ fontSize: size / 2.8 }}
        >
          {initials(provider.name)}
        </div>
      )}
      {showVerified && provider.verified && (
        <BadgeCheck className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-white fill-[#F97316] text-white" />
      )}
    </div>
  );
}

export function Stars({ value = 0, size = "h-4 w-4" }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${size} ${n <= Math.round(value) ? "fill-amber-400 text-amber-400" : "fill-slate-200 text-slate-200"}`}
        />
      ))}
    </span>
  );
}

export function AvailabilityBadge({ availability, className = "" }) {
  const style = AVAILABILITY_STYLES[availability?.status] || AVAILABILITY_STYLES.unavailable;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${style.badge} ${className}`}
    >
      <span className={`h-2 w-2 rounded-full ${style.dot}`} />
      {availability?.label || "Unavailable"}
    </span>
  );
}

export function Tag({ children, tone = "orange" }) {
  const tones = {
    orange: "bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]",
    green: "bg-emerald-50 text-emerald-700 border-emerald-200",
    blue: "bg-sky-50 text-sky-700 border-sky-200",
    slate: "bg-slate-100 text-slate-600 border-slate-200",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function NotListed({ children = "Not listed" }) {
  return <span className="text-sm italic text-[#94A3B8]">{children}</span>;
}
