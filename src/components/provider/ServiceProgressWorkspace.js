"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { bookingService } from "@/services/bookingService";
import styles from "./ServiceProgressWorkspace.module.css";

const TABS = ["Active", "Completed", "All"];
const STATUS_STEPS = ["Confirmed", "In Progress", "Completed"];
const MILESTONE_STEPS = [
  { title: "Booking Accepted", status: "Accepted", description: "Initial booking confirmed and placed into the service queue." },
  { title: "Appointment Confirmed", status: "Confirmed", description: "Appointment details confirmed with the customer." },
  { title: "Service Started", status: "Started", description: "Provider arrived and began the scheduled service." },
  { title: "In Progress", status: "In Progress", description: "Work is currently underway." },
  { title: "Service Completed", status: "Completed", description: "Final inspection and customer confirmation." }
];
const NAV_GROUPS = [
  {
    title: "Overview",
    links: [{ label: "Dashboard", href: "/provider/dashboard", icon: "▦" }]
  },
  {
    title: "Service Operations",
    links: [
      { label: "Booking Requests", href: "/provider/bookings", icon: "▣" },
      { label: "Booking History", href: "/provider/bookings", icon: "◷" },
      { label: "My Services", href: "/provider/services", icon: "▤" },
      { label: "Schedule & Availability", href: "/provider/availability", icon: "▦" },
      { label: "Service Progress", href: "/provider/progress", icon: "➤", active: true },
      { label: "Messages", href: "/provider/messages", icon: "▱" }
    ]
  },
  {
    title: "Financial Management",
    links: [
      { label: "Earnings", href: "/provider/earnings", icon: "▣" },
      { label: "Payouts", href: "/provider/payouts", icon: "♧" }
    ]
  },
  {
    title: "Feedback & Support",
    links: [
      { label: "Customer Reviews", href: "/provider/reviews", icon: "☆" },
      { label: "My Disputes", href: "/provider/disputes", icon: "⚒" }
    ]
  },
  {
    title: "Account",
    links: [
      { label: "Provider Profile", href: "/provider/profile", icon: "♙" },
      { label: "Notifications", href: "/provider/profile", icon: "♧" },
      { label: "Account Settings", href: "/provider/profile", icon: "⚙" }
    ]
  }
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

function PortalChrome({ children, providerName, updating = false }) {
  return (
    <div className={styles.appShell}>
      <header className={styles.topbar}>
        <Link className={styles.brand} href="/provider/dashboard">
          <span className={styles.brandMark} aria-hidden="true">⌁</span>
          <span><strong>Local Services</strong><small>Provider Portal</small></span>
        </Link>
        <div className={styles.topbarRight}>
          <div className={styles.topBreadcrumb}>Provider Portal <span>/</span> <b>Service Progress</b>{updating && <> <span>/</span> Update Status</>}</div>
          <button className={styles.notificationButton} aria-label="Notifications" type="button">♧<i /></button>
          <span className={styles.avatar}>{providerName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "SP"}</span>
          <span className={styles.providerName}>{providerName}</span>
          <span className={styles.chevron}>⌄</span>
        </div>
      </header>
      <div className={styles.portalBody}>
        <aside className={styles.sidebar}>
          <nav aria-label="Provider navigation">
            {NAV_GROUPS.map((group) => (
              <section className={styles.navGroup} key={group.title}>
                <h2>{group.title}</h2>
                {group.links.map((item) => (
                  <Link className={`${styles.navLink} ${item.active ? styles.navLinkActive : ""}`} href={item.href} key={item.label}>
                    <span aria-hidden="true">{item.icon}</span>{item.label}
                  </Link>
                ))}
              </section>
            ))}
            <Link className={styles.logoutLink} href="/login"><span aria-hidden="true">⇥</span>Log Out</Link>
          </nav>
          <div className={styles.profileCard}>
            <span className={styles.profileAvatar}>♙</span>
            <div><strong>{providerName}</strong><span>Service Provider</span><small>✓ Verified Pro</small></div>
            <span className={styles.profileExit}>⇥</span>
          </div>
        </aside>
        <main className={styles.mainContent}>{children}</main>
      </div>
    </div>
  );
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
            <span className={styles.timelineMarker} aria-hidden="true">
              {complete ? "✓" : current ? "➤" : "♧"}
            </span>
            <div className={styles.timelineCopy}>
              <div className={styles.timelineHeading}>
                <strong>{step.title}</strong>
                {current && <span className={styles.currentTag}>Current</span>}
                {milestone && (
                  <time>{formatDate(milestone.updated_at, { hour: "numeric", minute: "2-digit" })}</time>
                )}
              </div>
              <p>{milestone?.note || step.description}</p>
              {current && (
                <div className={styles.activeMilestoneDetails}>
                  {milestone?.note || step.description}
                  {booking.completion?.evidence_urls?.length > 0 && (
                    <span>▣ {booking.completion.evidence_urls.length} in-progress photo{booking.completion.evidence_urls.length === 1 ? "" : "s"} recorded</span>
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
          <p className={styles.pageBreadcrumb}>Dashboard <span>/</span> <b>Service Progress</b></p>
          <h1>Service Progress</h1>
          <p>Track and manage operational milestones for your ongoing service appointments.</p>
        </div>
        <div className={styles.headerActions}>
          <span className={styles.queueBadge}><i /> LIVE QUEUE <b>{bookings.filter((booking) => ["Accepted", "Confirmed", "In Progress"].includes(booking.booking_status)).length} Active</b></span>
          <button className={styles.updatedBadge} onClick={onRefresh} type="button">◷ <b>Updated 2m ago</b></button>
        </div>
      </div>
      <div className={styles.workspaceGrid}>
        <section className={styles.listColumn} aria-label="Services in progress">
          <div className={styles.panel}>
            <div className={styles.panelHeading}>
              <div><h2>My Services in Progress</h2><p>Select an appointment to inspect or update progress.</p></div>
              <span className={styles.countBadge}>{bookings.filter((booking) => booking.booking_status !== "Completed").length} active</span>
            </div>
            <label className={styles.searchBox}>
              <span aria-hidden="true">⌕</span>
              <input aria-label="Search services" onChange={(event) => setQuery(event.target.value)} placeholder="Search services, bookings, customers..." value={query} />
            </label>
            <div className={styles.tabs} role="tablist" aria-label="Filter bookings">
              {TABS.map((item) => {
                const count = item === "Active"
                  ? bookings.filter((booking) => booking.booking_status !== "Completed").length
                  : item === "Completed"
                    ? bookings.filter((booking) => booking.booking_status === "Completed").length
                    : null;
                return (
                  <button aria-selected={tab === item} className={tab === item ? styles.activeTab : ""} key={item} onClick={() => setTab(item)} role="tab" type="button">
                    {item}{count !== null && <span>{count}</span>}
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
                      <strong>{booking.service_name}</strong>
                      <span>Customer: {booking.customer_name}</span>
                      <small>{booking.booking_reference}</small>
                    </div>
                    <span className={`${styles.statusBadge} ${booking.booking_status === "Confirmed" ? styles.badgeConfirmed : ""}`}>● {booking.booking_status}</span>
                  </div>
                  <div className={styles.bookingCardBottom}>
                    <span>◷ Last updated {formatDate(booking.completion?.milestones?.at(-1)?.updated_at, { hour: "numeric", minute: "2-digit" })}</span>
                    <span>{selectedBooking?.id === booking.id ? "Active View" : "View"} ›</span>
                  </div>
                </button>
              )) : <p className={styles.emptyState}>No bookings match this filter.</p>}
            </div>
            <div className={styles.listFooter}>
              <span>Showing {displayedBookings.length} of {visibleBookings.length} services</span>
              {visibleBookings.length > 3 && <button onClick={() => setTab("All")} type="button">View All History →</button>}
            </div>
          </div>
          <aside className={styles.tipCard}>
            <span className={styles.tipIcon}>♧</span>
            <div><strong>Pro tip for 5-star ratings</strong><p>Keeping the milestone timeline updated sends immediate push notifications to customers, reducing inbound calls.</p></div>
          </aside>
        </section>
        <section className={styles.detailColumn} aria-label="Selected service details">
          {selectedBooking ? (
            <div className={styles.panel}>
              <div className={styles.detailHeader}>
                <div>
                  <div className={styles.titleWithStatus}><h2>{selectedBooking.service_name}</h2><span className={styles.statusBadge}>● {getStatus(selectedBooking)}</span></div>
                  <p className={styles.bookingMeta}>{selectedBooking.booking_reference} <span>·</span> ♙ {selectedBooking.customer_name}
                    {selectedBooking.scheduled_start && <> <span>·</span> ◷ {formatDate(selectedBooking.scheduled_start, { dateStyle: "medium", timeStyle: "short" })}</>}
                  </p>
                  <p className={styles.location}>⌖ {getAddress(selectedBooking.service_location)}</p>
                </div>
                <div className={styles.quickActions}>
                  <button aria-label="Open booking messages" type="button">▤</button>
                  <button aria-label="Call customer" type="button">♧</button>
                  <button aria-label="View service location" type="button">⌖</button>
                </div>
              </div>
              <div className={styles.sectionHeading}>
                <div><h3>Service Progress Milestones</h3><p>Chronological activity record with customer delivery confirmation stamps.</p></div>
                <span>STAGE {Math.max(1, getMilestoneIndex(getStatus(selectedBooking)) + 1)} OF 5</span>
              </div>
              <MilestoneTimeline booking={selectedBooking} />
              <div className={styles.currentStatus}>
                <span className={styles.statusIcon}>◷</span>
                <div><strong>Current Status: <b>{getStatus(selectedBooking)}</b></strong><p>Customer {selectedBooking.customer_name} can see live milestone status updates.</p></div>
                <small>Last updated<br /><b>{formatDate(selectedBooking.completion?.milestones?.at(-1)?.updated_at, { hour: "numeric", minute: "2-digit" })}</b></small>
              </div>
              <div className={styles.actionBar}>
                {(selectedBooking.booking_status === "Confirmed" || selectedBooking.booking_status === "In Progress") && (
                  <Link className={styles.primaryButton} href={`/provider/progress/update/${selectedBooking.id}`}>↗ Update Status</Link>
                )}
                <Link className={styles.secondaryButton} href={`/bookings/${selectedBooking.id}`}>▣ View Booking</Link>
                <span className={styles.actionSpacer} />
                <Link className={styles.textAction} href="/provider/messages">▤ Message</Link>
                {selectedBooking.booking_status === "In Progress" && <Link className={styles.textAction} href={`/provider/progress/update/${selectedBooking.id}`}>Mark as Completed →</Link>}
                {selectedBooking.booking_status === "Completed" && !selectedBooking.completion?.completion_confirmation && <span className={styles.pendingConfirmation}>Awaiting customer confirmation</span>}
              </div>
            </div>
          ) : (
            <div className={`${styles.panel} ${styles.emptyDetail}`}><h2>No service selected</h2><p>Choose an active booking to see its progress.</p></div>
          )}
          {selectedBooking && (
            <div className={styles.bottomCards}>
              <section className={styles.panel}>
                <h3>☰ Customer Notes</h3>
                <p className={styles.customerNote}>{selectedBooking.service_requirements || "No additional customer notes for this appointment."}</p>
                <div className={styles.noteFooter}><span>Special access {selectedBooking.service_location?.notes ? "authorized" : "not specified"}</span><b>{selectedBooking.service_location?.notes ? "Details available" : ""}</b></div>
              </section>
              <section className={styles.panel}>
                <div className={styles.checklistHeading}><h3>☷ Safety Checklist</h3><span>{selectedBooking.completion?.safety_checklist?.filter((item) => item.completed).length || 0}/{selectedBooking.completion?.safety_checklist?.length || 0} Done</span></div>
                {selectedBooking.completion?.safety_checklist?.length ? (
                  <ul className={styles.checklist}>
                    {selectedBooking.completion.safety_checklist.map((item) => <li className={item.completed ? styles.checklistDone : ""} key={item.label}><span>{item.completed ? "☑" : "☐"}</span>{item.label}</li>)}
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
  const providerName = booking.provider_name || "Service Provider";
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
    <PortalChrome providerName={providerName} updating>
      <header className={styles.updatePageHeader}>
        <div>
          <p className={styles.pageBreadcrumb}>Dashboard <span>/</span> <Link href="/provider/progress">Service Progress</Link> <span>/</span> <b>Update Status</b></p>
          <h1>Update Service Status</h1>
          <p>Manage the progress of your active service.</p>
        </div>
        <Link className={styles.backLink} href="/provider/progress">← Back to Service Progress</Link>
      </header>
      <div className={styles.updateGrid}>
        <div className={styles.updateMain}>
          <section className={`${styles.panel} ${styles.bookingSummary}`}>
            <div className={styles.titleWithStatus}>
              <h2>{booking.service_name}</h2>
              <span className={styles.statusBadge}>● {currentStatus}</span>
            </div>
            <p className={styles.bookingReference}>Booking Ref: <strong>{booking.booking_reference}</strong></p>
            <div className={styles.summaryGrid}>
              <div><span>Customer</span><strong>{booking.customer_name}</strong></div>
              <div><span>Scheduled Date</span><strong>{formatDate(booking.scheduled_start, { dateStyle: "medium" })}</strong></div>
              <div><span>Scheduled Time</span><strong>{formatDate(booking.scheduled_start, { timeStyle: "short" })}</strong></div>
              <div><span>Service Location</span><strong>{getAddress(booking.service_location)}</strong></div>
            </div>
          </section>
          <section className={styles.panel}>
            <div className={styles.sectionHeading}><h2>Service Progress</h2><span>Step {stepIndex + 1} of 4</span></div>
            <div className={styles.stepper}>
              {["Accepted", "Confirmed", "In Progress", "Completed"].map((status, index) => {
                const done = index < stepIndex;
                return (
                  <div className={`${styles.step} ${done ? styles.stepDone : ""} ${index === stepIndex ? styles.stepCurrent : ""}`} key={status}>
                    <span>{done ? "✓" : index === stepIndex ? "●" : "⌛"}</span><strong>{status}</strong>
                  </div>
                );
              })}
            </div>
          </section>
          <form className={`${styles.panel} ${styles.updateForm}`} id="service-status-form" onSubmit={handleSubmit}>
            <h2>Update Status</h2>
            <p className={styles.formIntro}>Select the next available status for this service.</p>
            <div className={styles.formGrid}>
              <label><span>Current Status</span><span className={styles.readonlyInput}><i />{currentStatus}<small>(Read-only)</small></span></label>
              <label><span>Next Status <b>*</b></span><span className={styles.readonlyInput}>{nextStatus === "Completed" ? "Work Completed (Proceed to Completion)" : nextStatus || "No further status available"}</span></label>
            </div>
            <label className={styles.noteField}>
              <span>Update Note (Optional)</span>
              <textarea maxLength={500} onChange={(event) => setNote(event.target.value)} placeholder="Add a brief update about your service..." value={note} />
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
            <h2>Booking Summary</h2>
            <dl className={styles.summaryList}>
              <div><dt>Booking Ref</dt><dd>{booking.booking_reference}</dd></div>
              <div><dt>Customer</dt><dd>{booking.customer_name}</dd></div>
              <div><dt>Scheduled Window</dt><dd>{formatDate(booking.scheduled_start, { dateStyle: "medium", timeStyle: "short" })}</dd></div>
              <div><dt>Location</dt><dd>{booking.service_location?.city || getAddress(booking.service_location)}</dd></div>
            </dl>
            <Link className={styles.textAction} href={`/bookings/${booking.id}`}>View Booking Details →</Link>
          </section>
          <section className={styles.completionPrompt}>
            <h2>⊙ Finished the Service?</h2>
            <p>If your service work is complete, proceed to the completion workflow.</p>
            <button disabled={saving || nextStatus !== "Completed"} form="service-status-form" type="submit">Mark as Completed →</button>
          </section>
        </aside>
      </div>
    </PortalChrome>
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

  if (loading) return <PortalChrome providerName="Service Provider"><p className={styles.loadingState}>Loading service progress...</p></PortalChrome>;

  const selectedBooking = bookings.find((booking) => booking.id === bookingId);
  if (bookingId) {
    if (error) {
      return <PortalChrome providerName="Service Provider"><p className={styles.errorMessage} role="alert">{error}</p></PortalChrome>;
    }
    if (!selectedBooking) {
      return <PortalChrome providerName="Service Provider"><div className={styles.panel}><h1>Booking not found</h1><p>This booking is not available in your service progress list.</p><Link className={styles.secondaryButton} href="/provider/progress">Back to Service Progress</Link></div></PortalChrome>;
    }
    return <UpdateProgressForm booking={selectedBooking} onCancel={() => router.push("/provider/progress")} onUpdated={() => router.push("/provider/progress")} />;
  }

  return (
    <PortalChrome providerName={bookings[0]?.provider_name || "Service Provider"}>
      {error && <p className={styles.errorMessage} role="alert">{error}</p>}
      <ProgressOverview bookings={bookings} onRefresh={loadBookings} onSelect={setSelectedId} selectedId={selectedId} />
    </PortalChrome>
  );
}
