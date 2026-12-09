import DayTimeline from "./DayTimeline";
import { Plus, Pin, Edit, Trash, Calendar } from "./icons";
import { formatDate, formatDuration, timeLabel, toMinutes } from "@/utils/dateUtils";

export default function DayPanel({ date, items, isPast, disabled, onAdd, onEdit, onDelete }) {
  const fullDay = items.some((s) => s.fullDay);
  const canAdd = !isPast && !fullDay && !disabled;

  return (
    <aside className="rounded-3xl border border-slategray-line bg-white p-5 shadow-sm lg:sticky lg:top-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-christine-dark">
        {formatDate(date, { weekday: "long" })}
      </p>
      <h2 className="mb-4 text-2xl font-bold text-ink">
        {formatDate(date, { month: "long", day: "numeric" })}
      </h2>

      <DayTimeline items={items} />

      <ul className="mt-5 space-y-3">
        {items.map((s) => (
          <li key={s._id} className={`rounded-2xl border border-l-4 border-slategray-line p-3 ${s.fullDay ? "border-l-slategray" : "border-l-ecstasy"}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink">{timeLabel(s)}</p>
                {!s.fullDay && (
                  <p className="text-xs text-slategray">{formatDuration(toMinutes(s.endTime) - toMinutes(s.startTime))}</p>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                {!isPast && (
                  <button type="button" onClick={() => onEdit(s)} aria-label="Edit schedule"
                    className="rounded-lg p-2 text-slategray hover:bg-ecstasy-soft hover:text-christine"><Edit /></button>
                )}
                <button type="button" onClick={() => onDelete(s)} aria-label="Delete schedule"
                  className="rounded-lg p-2 text-slategray hover:bg-red-50 hover:text-red-600"><Trash /></button>
              </div>
            </div>
            <p className="mt-2 flex items-start gap-1.5 text-sm text-ink">
              <Pin className="mt-0.5 h-4 w-4 shrink-0 text-christine" />
              <span className="min-w-0 break-words">{s.location}</span>
            </p>
            {s.reason && <p className="mt-1 break-words text-xs text-slategray">{s.reason}</p>}
          </li>
        ))}
      </ul>

      {items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slategray-line p-6 text-center">
          <Calendar className="mx-auto h-8 w-8 text-slategray" />
          <p className="mt-2 text-sm font-semibold text-ink">Nothing scheduled</p>
          <p className="text-xs text-slategray">
            {isPast ? "This day has passed." : "Customers see this day as open."}
          </p>
        </div>
      )}

      {canAdd && (
        <button type="button" onClick={() => onAdd(date)}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-christine bg-ecstasy-soft py-2.5 text-sm font-semibold text-christine-dark transition hover:bg-christine-dark hover:text-white">
          <Plus /> Add to this day
        </button>
      )}
    </aside>
  );
}
