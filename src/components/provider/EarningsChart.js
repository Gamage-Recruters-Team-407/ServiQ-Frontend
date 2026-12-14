"use client";

import React, { useMemo, useState } from "react";
import { formatCurrency } from "@/utils/formatters";

export default function EarningsChart({ data = [], currency = "LKR" }) {
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const width = 760;
  const height = 250;
  const padLeft = 64;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 36;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const { points, maxVal, yTicks, linePath, areaPath } = useMemo(() => {
    if (!data.length) {
      return { points: [], maxVal: 0, yTicks: [0], linePath: "", areaPath: "" };
    }

    const rawMax = Math.max(...data.map((d) => Number(d.net_earnings || 0)), 0);
    const niceMax = rawMax <= 0 ? 1000 : Math.ceil(rawMax * 1.15);
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(niceMax * t));

    const pts = data.map((d, idx) => {
      const x =
        data.length === 1
          ? padLeft + innerW / 2
          : padLeft + (idx / (data.length - 1)) * innerW;
      const val = Number(d.net_earnings || 0);
      const y = padTop + innerH - (val / niceMax) * innerH;
      return { x, y, ...d };
    });

    const buildSmoothPath = (ptsList) => {
      if (ptsList.length === 1) {
        return `M ${ptsList[0].x} ${ptsList[0].y}`;
      }
      let path = `M ${ptsList[0].x} ${ptsList[0].y}`;
      for (let i = 0; i < ptsList.length - 1; i++) {
        const p0 = ptsList[i];
        const p1 = ptsList[i + 1];
        const cx = (p0.x + p1.x) / 2;
        path += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
      }
      return path;
    };

    const lPath = buildSmoothPath(pts);
    const baseY = padTop + innerH;
    const aPath =
      pts.length === 1
        ? `${lPath} L ${pts[0].x} ${baseY} Z`
        : `${lPath} L ${pts[pts.length - 1].x} ${baseY} L ${pts[0].x} ${baseY} Z`;

    return {
      points: pts,
      maxVal: niceMax,
      yTicks: ticks,
      linePath: lPath,
      areaPath: aPath
    };
  }, [data, innerW, innerH]);

  if (!data.length || data.every((d) => Number(d.net_earnings || 0) === 0 && d.count === 0)) {
    return (
      <div className="h-[240px] flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#FFF7ED]/50 text-center px-4">
        <p className="text-base font-semibold text-[#0F172A]">
          No earnings recorded in this period
        </p>
        <p className="text-sm text-[#64748B] mt-1 max-w-sm">
          Completed bookings with successful payments will appear here automatically.
        </p>
      </div>
    );
  }

  const labelStep = Math.max(1, Math.ceil(points.length / 7));
  const activePoint = hoveredIndex !== null ? points[hoveredIndex] : null;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[250px] overflow-visible select-none"
        role="img"
        aria-label="Provider net earnings overview chart"
      >
        <defs>
          <linearGradient id="serviqOrangeArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F97316" stopOpacity="0.28" />
            <stop offset="65%" stopColor="#FDBA74" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#FFF7ED" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal Gridlines & Y-Axis Labels */}
        {yTicks.map((tick) => {
          const y = padTop + innerH - (tick / (maxVal || 1)) * innerH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={padLeft - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#64748B"
              >
                {tick >= 1000 ? `${Math.round(tick / 1000)}k` : tick}
              </text>
            </g>
          );
        })}

        {/* Area & Line */}
        <path d={areaPath} fill="url(#serviqOrangeArea)" />
        <path
          d={linePath}
          fill="none"
          stroke="#F97316"
          strokeWidth="2.75"
          strokeLinecap="round"
        />

        {/* X-Axis Labels */}
        {points.map((pt, idx) => {
          const showLabel =
            idx === 0 || idx === points.length - 1 || idx % labelStep === 0;
          if (!showLabel) return null;
          return (
            <text
              key={pt.date}
              x={pt.x}
              y={height - 10}
              textAnchor="middle"
              fontSize="11"
              fill="#64748B"
            >
              {pt.label}
            </text>
          );
        })}

        {/* Active Hover Vertical Guide & Point */}
        {activePoint && (
          <g>
            <line
              x1={activePoint.x}
              y1={padTop}
              x2={activePoint.x}
              y2={padTop + innerH}
              stroke="#FDBA74"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            <circle
              cx={activePoint.x}
              cy={activePoint.y}
              r="5.5"
              fill="#F97316"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
          </g>
        )}

        {/* Invisible Hover Targets */}
        {points.map((pt, idx) => {
          const sliceW = points.length > 1 ? innerW / (points.length - 1) : innerW;
          return (
            <rect
              key={`hit-${pt.date}`}
              x={pt.x - sliceW / 2}
              y={padTop}
              width={Math.max(sliceW, 12)}
              height={innerH}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
            />
          );
        })}
      </svg>

      {/* Floating Tooltip */}
      {activePoint && (
        <div
          className="pointer-events-none absolute top-2 z-20 rounded-xl bg-[#0F172A] text-[#FFFFFF] px-3.5 py-2.5 shadow-lg text-sm border border-slate-700"
          style={{
            left: `${Math.min(Math.max((activePoint.x / width) * 100, 12), 78)}%`,
            transform: "translateX(-50%)"
          }}
        >
          <div className="font-semibold text-[#FDBA74]">{activePoint.label}</div>
          <div className="text-base font-bold mt-0.5">
            {formatCurrency(activePoint.net_earnings, currency)}
          </div>
          <div className="text-xs text-slate-300 mt-0.5">
            Gross: {formatCurrency(activePoint.gross_amount, currency)} • {activePoint.count}{" "}
            {activePoint.count === 1 ? "job" : "jobs"}
          </div>
        </div>
      )}
    </div>
  );
}
