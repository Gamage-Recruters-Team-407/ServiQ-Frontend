
import { Calendar, Clock, Sun, Pin } from "./icons";
import { formatDate, formatDuration, timeLabel, toMinutes } from "@/utils/dateUtils";

export default function StatsBar({ schedules, month, todayKey }) {
  const prefix = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
  const inMonth = schedules.filter((s) => s.date.startsWith(prefix));
  const minutes = inMonth
    .filter((s) => !s.fullDay)
    .reduce((sum, s) => sum + toMinutes(s.endTime) - toMinutes(s.startTime), 0);
  const next = schedules.find((s) => s.date >= todayKey);
  const monthName = month.toLocaleDateString("en-US", { month: "long" });

  const cards = [
    { label: `Busy days in ${monthName}`, value: new Set(inMonth.map((s) => s.date)).size, Icon: Calendar },
    { label: "Timed hours", value: formatDuration(minutes), Icon: Clock },
    { label: "Full days", value: inMonth.filter((s) => s.fullDay).length, Icon: Sun },
    {
      label: "Next up",
      value: next ? formatDate(next.date, { month: "short", day: "numeric" }) : "—",
      hint: next ? `${timeLabel(next)} · ${next.location}` : "Nothing scheduled",
      Icon: Pin,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(({ label, value, hint, Icon }) => (
        <div key={label} className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#64748B]">{label}</p>
            <span className="rounded-lg bg-[#FFEDD5] p-1.5 text-[#EA580C]"><Icon /></span>
          </div>
          <p className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">{value}</p>
          {hint && <p className="truncate text-xs text-[#64748B]">{hint}</p>}
        </div>
      ))}
    </div>
  );
}
