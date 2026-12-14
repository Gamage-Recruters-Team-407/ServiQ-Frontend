"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { bookingService } from "@/services/bookingService";

const styles = {
  timeline: "m-0 grid list-none gap-0 p-0",
  timelineItem: "relative grid min-h-[38px] grid-cols-[22px_minmax(0,1fr)] gap-2 before:absolute before:bottom-[-1px] before:left-[10px] before:top-5 before:w-0.5 before:bg-[#ebdfd5] before:content-[''] last:before:hidden",
  timelineComplete: "before:bg-[#97510f]",
  timelineCurrent: "before:bg-[#97510f]",
  timelineActiveCard: "",
  timelineMarker: "z-10 grid h-[21px] w-[21px] place-items-center rounded-full border border-[#ecdfd5] bg-white text-[10px] text-[#93857e]",
  timelineCompleteMarker: "border-[#965414] bg-[#965414] text-white",
  timelineCurrentMarker: "border-[3px] border-[#ffd1a9] bg-[#f27618] text-white",
  timelineCopy: "min-w-0 py-0.5 pb-2",
  timelineCurrentCopy: "pt-1",
  timelineActiveCopy: "-mt-0.5 mb-1 rounded-md border border-[#ffbd8b] bg-[#fff8f2] p-2",
  timelineHeading: "flex min-h-3 items-center gap-1.5",
  currentTag: "rounded-full bg-[#ffead8] px-1.5 py-0.5 text-[8px] font-bold uppercase text-[#9a480c]",
  activeMilestoneDetails: "mt-1 text-[9px] leading-5 text-[#675951]",
  pageHeader: "mb-3 flex min-h-[42px] flex-col items-start justify-between gap-3 sm:flex-row sm:items-center",
  pageBreadcrumb: "mb-1 text-[11px] text-[#776b67]",
  headerActions: "flex shrink-0 items-center gap-2",
  queueBadge: "inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-md border border-[#eee8e2] bg-white px-3 text-[11px] text-[#4b3b32]",
  updatedBadge: "inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md border border-[#eee8e2] bg-white px-3 text-[11px] text-[#4b3b32]",
  workspaceGrid: "grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(330px,0.78fr)_minmax(0,1.12fr)]",
  listColumn: "grid min-w-0 content-start gap-3",
  detailColumn: "grid min-w-0 content-start gap-3",
  panel: "min-w-0 rounded-[10px] border border-[#eee8e3] bg-white p-3",
  emptyDetail: "grid min-h-24 place-content-center gap-1 text-center",
  panelHeading: "flex items-start justify-between gap-2",
  panelTitle: "m-0 text-sm font-bold text-[#242c40]",
  panelDescription: "mt-1 text-[11px] leading-5 text-[#776c68]",
  countBadge: "shrink-0 rounded-full bg-[#eeedff] px-2 py-1 text-[10px] font-bold text-[#50527f]",
  searchBox: "mt-3 flex h-9 items-center gap-2 rounded-md border border-[#eee8e4] px-3 text-[#817772]",
  searchInput: "w-full border-0 bg-transparent text-xs text-[#272e3d] outline-none placeholder:text-[#948a86]",
  tabs: "my-2 flex gap-1.5",
  tab: "inline-flex min-h-7 items-center gap-1.5 rounded-md bg-[#eeedff] px-3 text-[11px] text-[#45466f]",
  activeTab: "bg-[#a64b08] text-white",
  bookingList: "grid gap-1.5",
  bookingCard: "min-h-[82px] w-full rounded-md border border-[#eee8e3] bg-white p-2.5 text-left text-inherit",
  selectedBooking: "border-l-[3px] border-l-[#f87513] border-[#efc7a8] bg-[#fff9f4]",
  bookingCardTop: "flex items-start gap-2",
  serviceIcon: "grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[#ffe9d9] text-sm font-bold text-[#a34a08]",
  bookingCardTitle: "grid min-w-0 flex-1 gap-0.5",
  bookingCardBottom: "mt-2 flex items-center justify-between gap-2 border-t border-[#f2ede9] pt-1.5 text-[10px] text-[#786d67]",
  statusBadge: "inline-flex shrink-0 items-center gap-1 rounded-full bg-[#ffecd8] px-2 py-1 text-[10px] font-bold text-[#99460d]",
  badgeConfirmed: "bg-[#eeedff] text-[#535784]",
  emptyState: "p-4 text-center text-xs text-[#786e69]",
  listFooter: "mt-2 flex items-center justify-between gap-2 text-[11px] text-[#786e68]",
  tipCard: "flex min-h-16 items-start gap-2 rounded-lg border border-[#e8e4fa] bg-[#f2f1ff] p-3 text-[#343455]",
  tipIcon: "text-base text-[#a64b0b]",
  detailHeader: "flex items-start justify-between gap-3 border-b border-[#f0ebe8] pb-3",
  titleWithStatus: "flex flex-wrap items-center gap-2",
  bookingMeta: "mt-1 text-[11px] leading-5 text-[#554b48]",
  location: "mt-1 text-[11px] text-[#524944]",
  quickActions: "flex gap-1.5",
  sectionHeading: "mb-2 mt-3 flex items-center justify-between gap-2",
  currentStatus: "mt-1 flex min-h-14 items-center gap-2 rounded-md border border-[#e8e5fa] bg-[#f5f4ff] p-2",
  statusIcon: "grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[#ffe7d0] text-sm text-[#a14a0e]",
  actionBar: "mt-3 flex min-h-11 flex-wrap items-center gap-2 border-t border-[#f0ebe8] pt-3",
  primaryButton: "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-[#f27618] bg-[#f27618] px-3 text-xs font-bold text-white no-underline hover:bg-[#dc650c] disabled:cursor-not-allowed disabled:opacity-60",
  secondaryButton: "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-[#e9e1dc] bg-white px-3 text-xs font-semibold text-[#32394a] no-underline",
  actionSpacer: "flex-1",
  textAction: "whitespace-nowrap text-[11px] font-semibold text-[#a64b0b] no-underline",
  pendingConfirmation: "ml-auto text-[11px] text-[#9a5a25]",
  bottomCards: "grid grid-cols-1 gap-3 sm:grid-cols-2",
  customerNote: "my-2 min-h-9 text-[11px] leading-5 text-[#756b66]",
  noteFooter: "flex justify-between gap-2 border-t border-[#f1ece8] pt-2 text-[10px] text-[#4d3e35]",
  checklistHeading: "flex justify-between gap-2",
  checklist: "mt-2 grid list-none gap-1 p-0",
  checklistDone: "text-[#383d4b]",
  checklistEmpty: "mt-2 text-[11px] text-[#786e69]",
  updatePageHeader: "mb-4 flex min-h-16 flex-col items-start justify-between gap-3 sm:flex-row sm:items-start",
  backLink: "mt-1 whitespace-nowrap text-xs text-[#a64b0b] no-underline",
  updateGrid: "grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(250px,0.85fr)]",
  updateMain: "grid gap-4",
  bookingSummary: "p-4",
  bookingReference: "mt-1 text-[11px] text-[#68615e]",
  summaryGrid: "mt-3 grid grid-cols-1 gap-3 border-t border-[#f0ebe8] pt-3 sm:grid-cols-2 xl:grid-cols-4",
  stepper: "relative grid grid-cols-4 items-start pt-1 before:absolute before:left-[12.5%] before:right-[12.5%] before:top-[13px] before:h-0.5 before:bg-[linear-gradient(to_right,#a64b08_0%,#a64b08_67%,#eadfd7_67%,#eadfd7_100%)] before:content-['']",
  step: "z-10 grid justify-items-center gap-1.5 text-center text-[11px] text-[#625851]",
  stepDone: "text-[#625851]",
  stepCurrent: "text-[#a64b0b]",
  stepMarker: "grid h-7 w-7 place-items-center rounded-full border border-[#eadfd7] bg-white text-xs text-[#80756d]",
  stepDoneMarker: "border-[#965414] bg-[#965414] text-white",
  stepCurrentMarker: "border-4 border-[#ffd5b5] bg-[#f27618] text-white",
  formIntro: "mb-3 mt-1 text-xs text-[#756c68]",
  formGrid: "grid grid-cols-1 gap-3 sm:grid-cols-2",
  formLabel: "grid content-start gap-1.5 text-xs font-bold text-[#514a48]",
  readonlyInput: "flex min-h-10 items-center gap-2 rounded-md border border-[#eee6e0] bg-white px-3 text-xs font-normal text-[#3d4351]",
  readonlyDot: "h-2 w-2 rounded-full bg-[#f27618]",
  noteField: "mt-3 grid gap-2 text-xs font-bold text-[#514a48]",
  textarea: "min-h-20 w-full resize-y rounded-md border border-[#eee6e0] bg-white p-3 text-xs font-normal text-[#3d4351] outline-none placeholder:text-[#9a918c] focus:border-[#f27618]",
  errorMessage: "my-2 rounded-md border border-[#f1b6ae] bg-[#fff2f0] px-3 py-2 text-xs text-[#9f3025]",
  formActions: "mt-3 flex flex-col-reverse justify-between gap-2 border-t border-[#f0ebe8] pt-3 sm:flex-row sm:items-center",
  updateAside: "grid gap-4",
  summaryList: "my-3 grid gap-2.5",
  completionPrompt: "rounded-lg border border-[#ffbd7d] bg-[#fff8f4] p-4",
  loadingState: "p-6 text-sm text-[#625e67]"
};

const TABS = ["Active", "Completed", "All"];
const MILESTONE_STEPS = [
  { title: "Booking Accepted", status: "Accepted", description: "Initial booking confirmed and placed into the service queue." },
  { title: "Appointment Confirmed", status: "Confirmed", description: "Appointment details confirmed with the customer." },
  { title: "Service Started", status: "Started", description: "Provider arrived and began the scheduled service." },
  { title: "In Progress", status: "In Progress", description: "Work is currently underway." },
  { title: "Service Completed", status: "Completed", description: "Final inspection and customer confirmation." }
];

function getStatus(booking) {
  return booking.booking_status;
}

function formatDate(value, options = {}) {
  if (!value) return "Not scheduled";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not scheduled";
  return new Intl.DateTimeFormat(undefined, options).format(date);
}

function getAddress(location = {}) {
  return [location.address, location.city, location.state, location.postal_code]
    .filter(Boolean)
    .join(", ") || "Location not provided";
}

function getMilestoneIndex(status) {
  if (status === "Accepted") return 0;
  if (status === "Confirmed") return 1;
  if (status === "In Progress") return 3;
  if (status === "Completed") return 4;
  return -1;
}

function MilestoneTimeline({ booking }) {
  const currentStatus = getStatus(booking);
  const activeIndex = getMilestoneIndex(currentStatus);
  const milestones = booking.completion?.milestones || [];

  return (
    <ol className={styles.timeline}>
      {MILESTONE_STEPS.map((step, index) => {
        const milestone = milestones.find((item) => item.status === step.status);
        const complete = activeIndex > index || currentStatus === "Completed";
        const current = activeIndex === index && currentStatus !== "Completed";
        return (
          <li
            className={`${styles.timelineItem} ${complete ? styles.timelineComplete : ""} ${current ? styles.timelineCurrent : ""} ${current ? styles.timelineActiveCard : ""}`}
            key={step.status}
          >
            <span className={`${styles.timelineMarker} ${complete ? styles.timelineCompleteMarker : current ? styles.timelineCurrentMarker : ""}`} aria-hidden="true">
              {complete ? "✓" : current ? "➤" : "♧"}
            </span>
            <div className={`${styles.timelineCopy} ${current ? styles.timelineCurrentCopy : ""} ${current ? styles.timelineActiveCopy : ""}`}>
              <div className={styles.timelineHeading}>
                <strong className="text-[11px] font-bold text-[#2b3344]">{step.title}</strong>
                {current && <span className={styles.currentTag}>Current</span>}
                {milestone && (
                  <time className="ml-auto whitespace-nowrap font-mono text-[9px] text-[#796f68]">{formatDate(milestone.updated_at, { hour: "numeric", minute: "2-digit" })}</time>
                )}
              </div>
              <p className="mt-1 text-[10px] leading-5 text-[#786e69]">{milestone?.note || step.description}</p>
              {current && (
                <div className={styles.activeMilestoneDetails}>
                  {milestone?.note || step.description}
                  {booking.completion?.evidence_urls?.length > 0 && (
                    <span className="mt-2 block border-t border-[#f1e2d6] pt-1.5 text-[#8a4c1c]">▣ {booking.completion.evidence_urls.length} in-progress photo{booking.completion.evidence_urls.length === 1 ? "" : "s"} recorded</span>
                  )}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function ProgressOverview({ bookings, selectedId, onSelect, onRefresh }) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("Active");
  const visibleBookings = useMemo(() => {
    const search = query.trim().toLowerCase();
    return bookings.filter((booking) => {
      const completed = booking.booking_status === "Completed";
      const active = ["Accepted", "Confirmed", "In Progress"].includes(booking.booking_status);
      const matchesTab = tab === "All" || (tab === "Completed" ? completed : active);
      const matchesQuery = !search || [
        booking.service_name,
        booking.customer_name,
        booking.booking_reference
      ].some((value) => value?.toLowerCase().includes(search));
      return matchesTab && matchesQuery;
    });
  }, [bookings, query, tab]);
  const selectedBooking = visibleBookings.find((booking) => booking.id === selectedId)
    || visibleBookings[0];
  const displayedBookings = visibleBookings.slice(0, 3);

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <p className={styles.pageBreadcrumb}>Dashboard <span className="px-1 text-[#ada39e]">/</span> <b className="font-semibold text-[#a94c0a]">Service Progress</b></p>
          <h1 className="m-0 text-xl font-bold leading-tight text-[#22283a] sm:text-2xl">Service Progress</h1>
          <p className="mt-1 text-xs leading-5 text-[#756c69]">Track and manage operational milestones for your ongoing service appointments.</p>
        </div>
        <div className={styles.headerActions}>
          <span className={styles.queueBadge}><i className="h-2 w-2 rounded-full bg-[#f87513]" /> LIVE QUEUE <b className="border-l border-[#eee8e2] pl-2 text-xs">{bookings.filter((booking) => ["Accepted", "Confirmed", "In Progress"].includes(booking.booking_status)).length} Active</b></span>
          <button className={styles.updatedBadge} onClick={onRefresh} type="button">◷ <b className="text-[10px] font-medium">Updated 2m ago</b></button>
        </div>
      </div>
      <div className={styles.workspaceGrid}>
        <section className={styles.listColumn} aria-label="Services in progress">
          <div className={styles.panel}>
            <div className={styles.panelHeading}>
              <div><h2 className={styles.panelTitle}>My Services in Progress</h2><p className={styles.panelDescription}>Select an appointment to inspect or update progress.</p></div>
              <span className={styles.countBadge}>{bookings.filter((booking) => booking.booking_status !== "Completed").length} active</span>
            </div>
            <label className={styles.searchBox}>
              <span className="text-sm" aria-hidden="true">⌕</span>
              <input className={styles.searchInput} aria-label="Search services" onChange={(event) => setQuery(event.target.value)} placeholder="Search services, bookings, customers..." value={query} />
            </label>
            <div className={styles.tabs} role="tablist" aria-label="Filter bookings">
              {TABS.map((item) => {
                const count = item === "Active"
                  ? bookings.filter((booking) => booking.booking_status !== "Completed").length
                  : item === "Completed"
                    ? bookings.filter((booking) => booking.booking_status === "Completed").length
                    : null;
                return (
                  <button aria-selected={tab === item} className={`${styles.tab} ${tab === item ? styles.activeTab : ""}`} key={item} onClick={() => setTab(item)} role="tab" type="button">
                    {item}{count !== null && <span className="text-[10px]">{count}</span>}
                  </button>
                );
              })}
            </div>
            <div className={styles.bookingList}>
              {displayedBookings.length ? displayedBookings.map((booking) => (
                <button aria-pressed={selectedBooking?.id === booking.id} className={`${styles.bookingCard} ${selectedBooking?.id === booking.id ? styles.selectedBooking : ""}`} key={booking.id} onClick={() => onSelect(booking.id)} type="button">
                  <div className={styles.bookingCardTop}>
                    <span className={styles.serviceIcon} aria-hidden="true">{booking.service_name?.toLowerCase().includes("clean") ? "▤" : booking.service_name?.toLowerCase().includes("plumb") ? "⚒" : "ϟ"}</span>
                    <div className={styles.bookingCardTitle}>
                      <strong className="truncate text-[11px] font-bold text-[#283044]">{booking.service_name}</strong>
                      <span className="text-[10px] text-[#6f6561]">Customer: {booking.customer_name}</span>
                      <small className="text-[10px] text-[#867b75]">{booking.booking_reference}</small>
                    </div>
                    <span className={`${styles.statusBadge} ${booking.booking_status === "Confirmed" ? styles.badgeConfirmed : ""}`}>● {booking.booking_status}</span>
                  </div>
                  <div className={styles.bookingCardBottom}>
                    <span>◷ Last updated {formatDate(booking.completion?.milestones?.at(-1)?.updated_at, { hour: "numeric", minute: "2-digit" })}</span>
                    <span className="text-[#a94b0a]">{selectedBooking?.id === booking.id ? "Active View" : "View"} ›</span>
                  </div>
                </button>
              )) : <p className={styles.emptyState}>No bookings match this filter.</p>}
            </div>
            <div className={styles.listFooter}>
              <span>Showing {displayedBookings.length} of {visibleBookings.length} services</span>
              {visibleBookings.length > 3 && <button className="border-0 bg-transparent p-0 text-[11px] text-[#a94b0a]" onClick={() => setTab("All")} type="button">View All History →</button>}
            </div>
          </div>
          <aside className={styles.tipCard}>
            <span className={styles.tipIcon}>♧</span>
            <div><strong className="text-[11px] text-[#2e3346]">Pro tip for 5-star ratings</strong><p className="mt-1 text-[10px] leading-5 text-[#69677b]">Keeping the milestone timeline updated sends immediate push notifications to customers, reducing inbound calls.</p></div>
          </aside>
        </section>
        <section className={styles.detailColumn} aria-label="Selected service details">
          {selectedBooking ? (
            <div className={styles.panel}>
              <div className={styles.detailHeader}>
                <div>
                  <div className={styles.titleWithStatus}><h2 className="m-0 text-sm font-bold text-[#242c40]">{selectedBooking.service_name}</h2><span className={styles.statusBadge}>● {getStatus(selectedBooking)}</span></div>
                  <p className={styles.bookingMeta}>{selectedBooking.booking_reference} <span className="px-1 text-[#a59a94]">·</span> ♙ {selectedBooking.customer_name}
                    {selectedBooking.scheduled_start && <> <span className="px-1 text-[#a59a94]">·</span> ◷ {formatDate(selectedBooking.scheduled_start, { dateStyle: "medium", timeStyle: "short" })}</>}
                  </p>
                  <p className={styles.location}>⌖ {getAddress(selectedBooking.service_location)}</p>
                </div>
                <div className={styles.quickActions}>
                  <button className="grid h-8 w-8 place-items-center rounded-md border border-[#eee6e0] bg-white text-xs text-[#5e4d44]" aria-label="Open booking messages" type="button">▤</button>
                  <button className="grid h-8 w-8 place-items-center rounded-md border border-[#eee6e0] bg-white text-xs text-[#5e4d44]" aria-label="Call customer" type="button">♧</button>
                  <button className="grid h-8 w-8 place-items-center rounded-md border border-[#eee6e0] bg-white text-xs text-[#5e4d44]" aria-label="View service location" type="button">⌖</button>
                </div>
              </div>
              <div className={styles.sectionHeading}>
                <div><h3 className="m-0 text-xs font-bold text-[#242c40]">Service Progress Milestones</h3><p className="mt-1 text-[10px] leading-5 text-[#776c68]">Chronological activity record with customer delivery confirmation stamps.</p></div>
                <span className="whitespace-nowrap text-[9px] font-bold text-[#79675d]">STAGE {Math.max(1, getMilestoneIndex(getStatus(selectedBooking)) + 1)} OF 5</span>
              </div>
              <MilestoneTimeline booking={selectedBooking} />
              <div className={styles.currentStatus}>
                <span className={styles.statusIcon}>◷</span>
                <div className="min-w-0 flex-1"><strong className="text-[11px] text-[#293044]">Current Status: <b className="text-[#a34b0c]">{getStatus(selectedBooking)}</b></strong><p className="mt-1 text-[10px] text-[#756b68]">Customer {selectedBooking.customer_name} can see live milestone status updates.</p></div>
                <small className="text-right text-[9px] text-[#786d68]">Last updated<br /><b className="text-[#293044]">{formatDate(selectedBooking.completion?.milestones?.at(-1)?.updated_at, { hour: "numeric", minute: "2-digit" })}</b></small>
              </div>
              <div className={styles.actionBar}>
                {(selectedBooking.booking_status === "Confirmed" || selectedBooking.booking_status === "In Progress") && (
                  <Link className={styles.primaryButton} href={`/provider/progress/update/${selectedBooking.id}`}>↗ Update Status</Link>
                )}
                <Link className={styles.secondaryButton} href="/provider/bookings">▣ View Bookings</Link>
                <span className={styles.actionSpacer} />
                <Link className={styles.textAction} href="/provider/messages">▤ Message</Link>
                {selectedBooking.booking_status === "In Progress" && <Link className={styles.textAction} href={`/provider/progress/update/${selectedBooking.id}`}>Mark as Completed →</Link>}
                {selectedBooking.booking_status === "Completed" && !selectedBooking.completion?.completion_confirmation && <span className={styles.pendingConfirmation}>Awaiting customer confirmation</span>}
              </div>
            </div>
          ) : (
            <div className={`${styles.panel} ${styles.emptyDetail}`}><h2 className="m-0 text-sm font-bold text-[#242c40]">No service selected</h2><p className="m-0 text-xs text-[#786e69]">Choose an active booking to see its progress.</p></div>
          )}
          {selectedBooking && (
            <div className={styles.bottomCards}>
              <section className={styles.panel}>
                <h3 className="m-0 text-xs font-bold text-[#242c40]">☰ Customer Notes</h3>
                <p className={styles.customerNote}>{selectedBooking.service_requirements || "No additional customer notes for this appointment."}</p>
                <div className={styles.noteFooter}><span>Special access {selectedBooking.service_location?.notes ? "authorized" : "not specified"}</span><b className="font-semibold text-[#a64b0b]">{selectedBooking.service_location?.notes ? "Details available" : ""}</b></div>
              </section>
              <section className={styles.panel}>
                <div className={styles.checklistHeading}><h3 className="m-0 text-xs font-bold text-[#242c40]">☷ Safety Checklist</h3><span className="text-[10px] text-[#71635b]">{selectedBooking.completion?.safety_checklist?.filter((item) => item.completed).length || 0}/{selectedBooking.completion?.safety_checklist?.length || 0} Done</span></div>
                {selectedBooking.completion?.safety_checklist?.length ? (
                  <ul className={styles.checklist}>
                    {selectedBooking.completion.safety_checklist.map((item) => <li className={`flex items-center gap-1.5 text-[10px] ${item.completed ? styles.checklistDone : "text-[#8b807a]"}`} key={item.label}><span className="text-xs text-[#a34b0c]">{item.completed ? "☑" : "☐"}</span>{item.label}</li>)}
                  </ul>
                ) : <p className={styles.checklistEmpty}>No safety checklist recorded for this service.</p>}
              </section>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function UpdateProgressForm({ booking, onCancel, onUpdated }) {
  const currentStatus = getStatus(booking);
  const nextStatus = currentStatus === "Confirmed" ? "In Progress"
    : currentStatus === "In Progress" ? "Completed" : "";
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (!nextStatus) return;
    setSaving(true);
    setError("");
    try {
      await bookingService.updateServiceProgress(booking.id, nextStatus, note);
      onUpdated();
    } catch (requestError) {
      setError(requestError.message || "Unable to update service status. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const stepIndex = currentStatus === "Confirmed" ? 1 : currentStatus === "In Progress" ? 2 : 3;

  return (
    <>
      <header className={styles.updatePageHeader}>
        <div>
          <p className={styles.pageBreadcrumb}>Dashboard <span className="px-1 text-[#ada39e]">/</span> <Link className="font-semibold text-[#a94c0a] no-underline" href="/provider/progress">Service Progress</Link> <span className="px-1 text-[#ada39e]">/</span> <b className="font-semibold text-[#a94c0a]">Update Status</b></p>
          <h1 className="m-0 text-xl font-bold tracking-tight text-[#22283a] sm:text-2xl">Update Service Status</h1>
          <p className="mt-1 text-xs text-[#756c69]">Manage the progress of your active service.</p>
        </div>
        <Link className={styles.backLink} href="/provider/progress">← Back to Service Progress</Link>
      </header>
      <div className={styles.updateGrid}>
        <div className={styles.updateMain}>
          <section className={`${styles.panel} ${styles.bookingSummary}`}>
            <div className={styles.titleWithStatus}>
              <h2 className="m-0 text-base font-bold text-[#242c40]">{booking.service_name}</h2>
              <span className={styles.statusBadge}>● {currentStatus}</span>
            </div>
            <p className={styles.bookingReference}>Booking Ref: <strong className="font-bold text-[#303748]">{booking.booking_reference}</strong></p>
            <div className={styles.summaryGrid}>
              <div className="grid content-start gap-1"><span className="text-[11px] text-[#7a706b]">Customer</span><strong className="text-xs leading-5 text-[#303748]">{booking.customer_name}</strong></div>
              <div className="grid content-start gap-1"><span className="text-[11px] text-[#7a706b]">Scheduled Date</span><strong className="text-xs leading-5 text-[#303748]">{formatDate(booking.scheduled_start, { dateStyle: "medium" })}</strong></div>
              <div className="grid content-start gap-1"><span className="text-[11px] text-[#7a706b]">Scheduled Time</span><strong className="text-xs leading-5 text-[#303748]">{formatDate(booking.scheduled_start, { timeStyle: "short" })}</strong></div>
              <div className="grid content-start gap-1"><span className="text-[11px] text-[#7a706b]">Service Location</span><strong className="text-xs leading-5 text-[#303748]">{getAddress(booking.service_location)}</strong></div>
            </div>
          </section>
          <section className={styles.panel}>
            <div className={styles.sectionHeading}><h2 className="m-0 text-sm font-bold text-[#242c40]">Service Progress</h2><span className="rounded-full bg-[#fff1e6] px-2 py-1 text-[10px] font-bold text-[#a24c12]">Step {stepIndex + 1} of 4</span></div>
            <div className={styles.stepper}>
              {["Accepted", "Confirmed", "In Progress", "Completed"].map((status, index) => {
                const done = index < stepIndex;
                return (
                  <div className={`${styles.step} ${done ? styles.stepDone : ""} ${index === stepIndex ? styles.stepCurrent : ""}`} key={status}>
                    <span className={`${styles.stepMarker} ${done ? styles.stepDoneMarker : index === stepIndex ? styles.stepCurrentMarker : ""}`}>{done ? "✓" : index === stepIndex ? "●" : "⌛"}</span><strong>{status}</strong>
                  </div>
                );
              })}
            </div>
          </section>
          <form className={`${styles.panel} p-4`} id="service-status-form" onSubmit={handleSubmit}>
            <h2 className="m-0 text-sm font-bold text-[#242c40]">Update Status</h2>
            <p className={styles.formIntro}>Select the next available status for this service.</p>
            <div className={styles.formGrid}>
              <label className={styles.formLabel}><span>Current Status</span><span className={styles.readonlyInput}><i className={styles.readonlyDot} />{currentStatus}<small className="ml-auto text-[10px] text-[#776d68]">(Read-only)</small></span></label>
              <label className={styles.formLabel}><span>Next Status <b className="text-[#f27618]">*</b></span><span className={styles.readonlyInput}>{nextStatus === "Completed" ? "Work Completed (Proceed to Completion)" : nextStatus || "No further status available"}</span></label>
            </div>
            <label className={styles.noteField}>
              <span>Update Note (Optional)</span>
              <textarea className={styles.textarea} maxLength={500} onChange={(event) => setNote(event.target.value)} placeholder="Add a brief update about your service..." value={note} />
            </label>
            {error && <p className={styles.errorMessage} role="alert">{error}</p>}
            <div className={styles.formActions}>
              <button className={styles.secondaryButton} onClick={onCancel} type="button">Cancel</button>
              <button className={styles.primaryButton} disabled={saving || !nextStatus} type="submit">{saving ? "Saving..." : "✓ Save Status Update"}</button>
            </div>
          </form>
        </div>
        <aside className={styles.updateAside}>
          <section className={styles.panel}>
            <h2 className="m-0 text-sm font-bold text-[#242c40]">Booking Summary</h2>
            <dl className={styles.summaryList}>
            <div className="grid grid-cols-2 gap-2"><dt className="text-[11px] text-[#7a706b]">Booking Ref</dt><dd className="m-0 text-right text-xs leading-5 text-[#303748]">{booking.booking_reference}</dd></div>
            <div className="grid grid-cols-2 gap-2"><dt className="text-[11px] text-[#7a706b]">Customer</dt><dd className="m-0 text-right text-xs leading-5 text-[#303748]">{booking.customer_name}</dd></div>
            <div className="grid grid-cols-2 gap-2"><dt className="text-[11px] text-[#7a706b]">Scheduled Window</dt><dd className="m-0 text-right text-xs leading-5 text-[#303748]">{formatDate(booking.scheduled_start, { dateStyle: "medium", timeStyle: "short" })}</dd></div>
            <div className="grid grid-cols-2 gap-2"><dt className="text-[11px] text-[#7a706b]">Location</dt><dd className="m-0 text-right text-xs leading-5 text-[#303748]">{booking.service_location?.city || getAddress(booking.service_location)}</dd></div>
            </dl>
            <Link className={styles.textAction} href="/provider/bookings">View Bookings →</Link>
          </section>
          <section className={styles.completionPrompt}>
            <h2 className="m-0 text-sm font-bold text-[#263045]">⊙ Finished the Service?</h2>
            <p className="my-2 text-xs leading-5 text-[#756a65]">If your service work is complete, proceed to the completion workflow.</p>
            <button className="border-0 bg-transparent p-0 text-xs font-bold text-[#a64b0b] disabled:cursor-not-allowed disabled:opacity-60" disabled={saving || nextStatus !== "Completed"} form="service-status-form" type="submit">Mark as Completed →</button>
          </section>
        </aside>
      </div>
    </>
  );
}

export default function ServiceProgressWorkspace({ bookingId }) {
  const router = useRouter();
  const [bookings, setBookings] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await bookingService.getServiceProgress();
      const items = response.data || [];
      setBookings(items);
      if (bookingId) setSelectedId(bookingId);
      else setSelectedId((current) => current || items[0]?.id || "");
    } catch (requestError) {
      setError(requestError.message || "Unable to load service progress.");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    let active = true;
    bookingService.getServiceProgress()
      .then((response) => {
        if (!active) return;
        const items = response.data || [];
        setBookings(items);
        setSelectedId(bookingId || items[0]?.id || "");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Unable to load service progress.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookingId]);

  if (loading) return <p className={styles.loadingState}>Loading service progress...</p>;

  const selectedBooking = bookings.find((booking) => booking.id === bookingId);
  if (bookingId) {
    if (error) {
      return <p className={styles.errorMessage} role="alert">{error}</p>;
    }
    if (!selectedBooking) {
      return <div className={styles.panel}><h1 className="m-0 text-base font-bold text-[#242c40]">Booking not found</h1><p className="my-2 text-xs text-[#786e69]">This booking is not available in your service progress list.</p><Link className={styles.secondaryButton} href="/provider/progress">Back to Service Progress</Link></div>;
    }
    return <UpdateProgressForm booking={selectedBooking} onCancel={() => router.push("/provider/progress")} onUpdated={() => router.push("/provider/progress")} />;
  }

  return (
    <>
      {error && <p className={styles.errorMessage} role="alert">{error}</p>}
      <ProgressOverview bookings={bookings} onRefresh={loadBookings} onSelect={setSelectedId} selectedId={selectedId} />
    </>
  );
}
