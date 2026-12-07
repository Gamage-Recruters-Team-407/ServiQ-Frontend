"use client";

import { useMemo, useState } from "react";
import { formatCurrency } from "@/utils/formatters";
import styles from "./earnings.module.css";

const W = 800;
const H = 260;
const PAD = { top: 16, right: 16, bottom: 28, left: 56 };

const shortDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

const compact = (n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : `${n}`);

// Smooth area chart (pure SVG, no chart library). Hover shows a tooltip like the Figma design.
export default function EarningsAreaChart({ data = [] }) {
  const [hover, setHover] = useState(null);

  const geo = useMemo(() => {
    if (!data.length) return null;
    const max = Math.max(...data.map((d) => d.net), 1);
    const top = Math.ceil(max / 4000) * 4000 || 4000; // 4 even grid steps
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const x = (i) => PAD.left + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
    const y = (v) => PAD.top + innerH - (v / top) * innerH;
    const pts = data.map((d, i) => [x(i), y(d.net)]);

    // Catmull-Rom → cubic Bezier for a smooth line
    let line = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      line += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`;
    }
    const base = PAD.top + innerH;
    const area = `${line} L ${pts[pts.length - 1][0]} ${base} L ${pts[0][0]} ${base} Z`;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({ v: top * t, y: y(top * t) }));
    const step = Math.max(1, Math.ceil(data.length / 7));
    return { pts, line, area, ticks, step, innerW };
  }, [data]);

  if (!geo) {
    return <p className={styles.muted}>No earnings recorded for this period yet.</p>;
  }

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.round(((px - PAD.left) / geo.innerW) * (data.length - 1));
    setHover(Math.min(data.length - 1, Math.max(0, idx)));
  };

  const active = hover !== null ? data[hover] : null;
  const activePt = hover !== null ? geo.pts[hover] : null;

  return (
    <div className={styles.chartWrap}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.areaChart}
        role="img"
        aria-label="Net earnings over time"
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="earnFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F97316" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#F97316" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {geo.ticks.map((t) => (
          <g key={t.v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={t.y} y2={t.y} stroke="#E2E8F0" strokeDasharray="3 4" />
            <text x={PAD.left - 8} y={t.y + 4} textAnchor="end" fontSize="11" fill="#64748B">{compact(t.v)}</text>
          </g>
        ))}

        <path d={geo.area} fill="url(#earnFill)" />
        <path d={geo.line} fill="none" stroke="#F97316" strokeWidth="2.5" strokeLinecap="round" />

        {data.map((d, i) =>
          i % geo.step === 0 ? (
            <text key={d.date} x={geo.pts[i][0]} y={H - 8} textAnchor="middle" fontSize="11" fill="#64748B">
              {shortDate(d.date)}
            </text>
          ) : null
        )}

        {activePt && (
          <g>
            <line x1={activePt[0]} x2={activePt[0]} y1={PAD.top} y2={H - PAD.bottom} stroke="#FDBA74" strokeDasharray="4 4" />
            <circle cx={activePt[0]} cy={activePt[1]} r="5" fill="#fff" stroke="#F97316" strokeWidth="2.5" />
          </g>
        )}
      </svg>

      {active && (
        <div
          className={styles.tooltip}
          style={{
            left: `${(activePt[0] / W) * 100}%`,
            top: `${(activePt[1] / H) * 100}%`
          }}
        >
          <span className={styles.tooltipDate}>{shortDate(active.date)}</span>
          <strong>{formatCurrency(active.net)}</strong>
          <span className={styles.tooltipSub}>{active.count} transaction{active.count === 1 ? "" : "s"}</span>
        </div>
      )}
    </div>
  );
}
