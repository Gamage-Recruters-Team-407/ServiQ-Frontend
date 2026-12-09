import { toMinutes } from "@/utils/dateUtils";

const position = (start, end) => ({
  left: `${(start / 1440) * 100}%`,
  width: `${(Math.max(end - start, 0) / 1440) * 100}%`,
});

/** 24-hour bar. `draft` previews the slot being edited. */
export default function DayTimeline({ items, draft, clash }) {
  const range = (s) => (s.fullDay ? [0, 1440] : [toMinutes(s.startTime), toMinutes(s.endTime)]);

  return (
    <div>
      <div className="relative h-4 overflow-hidden rounded-full bg-slategray-soft">
        {items.map((s) => (
          <span key={s._id} className="absolute inset-y-0 bg-slategray" style={position(...range(s))} />
        ))}
        {draft && (
          <span className={`absolute inset-y-0 transition-all ${clash ? "bg-red-500/80" : "bg-ecstasy/90"}`}
            style={position(...range(draft))} />
        )}
      </div>
      <div className="mt-1 flex justify-between text-[10px] font-medium text-slategray">
        <span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>12 AM</span>
      </div>
    </div>
  );
}
