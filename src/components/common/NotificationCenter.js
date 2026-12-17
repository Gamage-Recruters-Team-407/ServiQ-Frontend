"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import { USER_ROLES } from "@/utils/constants";
import NotificationItem from "@/components/notifications/NotificationItem";
import styles from "@/components/notifications/notifications.module.css";

export default function NotificationCenter({ triggerRef }) {
  const { role } = useAuth();
  const {
    notifications,
    isOpen,
    setIsOpen,
    loading,
    error,
    refresh,
    unreadCount,
    markAllAsRead,
    markAsRead,
    markAsUnread
  } = useNotifications();
  const panelRef = useRef(null);
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [markingAll, setMarkingAll] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [actionError, setActionError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const viewAllHref =
    role === USER_ROLES.CUSTOMER
      ? "/customer/notifications"
      : role === USER_ROLES.PROVIDER
        ? "/provider/notifications"
        : role === USER_ROLES.ADMIN
          ? "/admin/notifications"
          : null;

  const close = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) window.requestAnimationFrame(() => triggerRef?.current?.focus());
  }, [setIsOpen, triggerRef]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const onPointerDown = (event) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panelRef.current?.contains(target) || triggerRef?.current?.contains(target)) return;
      setIsOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") close(true);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [close, isOpen, setIsOpen, triggerRef]);

  const setBusy = (id, busy) => {
    setBusyIds((current) => {
      const next = new Set(current);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const changeRead = async (notification, read) => {
    setBusy(notification.id, true);
    setActionError("");
    try {
      if (read) await markAsRead(notification.id);
      else await markAsUnread(notification.id);
      setAnnouncement(read ? "Notification marked as read" : "Notification marked as unread");
    } catch (requestError) {
      setActionError(requestError.message || "Could not update the notification.");
    } finally {
      setBusy(notification.id, false);
    }
  };

  const openNotification = (notification) => {
    if (!notification.read) void changeRead(notification, true);
    close();
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    setActionError("");
    try {
      const modified = await markAllAsRead();
      setAnnouncement(`${modified} notification${modified === 1 ? "" : "s"} marked as read`);
    } catch (requestError) {
      setActionError(requestError.message || "Could not mark all notifications as read.");
    } finally {
      setMarkingAll(false);
    }
  };

  const retry = async () => {
    setRetrying(true);
    setActionError("");
    try {
      await refresh();
    } catch (requestError) {
      setActionError(requestError.message || "Could not load notifications.");
    } finally {
      setRetrying(false);
    }
  };

  if (!isOpen) return null;

  return (
    <section
      ref={panelRef}
      id="notification-center"
      className={styles.center}
      role="dialog"
      aria-modal="false"
      aria-labelledby="notification-center-title"
      aria-describedby="notification-center-description"
      aria-busy={loading || markingAll}
    >
      <header className={styles.centerHeader}>
        <div>
          <h2 id="notification-center-title" className={styles.centerTitle}>Notifications</h2>
          <p id="notification-center-description" className={styles.centerDescription}>Your latest updates</p>
        </div>
        <div className={styles.centerActions}>
          <button
            type="button"
            className={styles.centerAction}
            onClick={markAllRead}
            disabled={markingAll || unreadCount === 0}
          >
            {markingAll ? "Marking…" : "Mark all read"}
          </button>
          <button
            type="button"
            className={styles.centerClose}
            onClick={() => close(true)}
            aria-label="Close notifications"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className={styles.centerBody}>
        {(actionError || error) && (
          <div className={styles.alert} role="alert">
            <span>{actionError || error}</span>
            <button type="button" className={styles.action} onClick={retry} disabled={retrying}>
              {retrying ? "Retrying…" : "Retry"}
            </button>
          </div>
        )}

        {loading ? (
          <div className={styles.centerSkeletons} aria-label="Loading notifications">
            {[0, 1, 2].map((item) => <div key={item} className={styles.skeleton} />)}
          </div>
        ) : notifications.length === 0 && !error && !actionError ? (
          <div className={styles.centerEmpty}>
            <Bell className={styles.centerEmptyIcon} aria-hidden="true" />
            <p className={styles.emptyTitle}>You&apos;re all caught up</p>
            <p className={styles.emptyText}>New updates about your bookings and account will appear here.</p>
          </div>
        ) : notifications.length > 0 ? (
          <ul className={styles.centerList} aria-label="Recent notifications">
            {notifications.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                busy={busyIds.has(notification.id) || markingAll}
                onToggleRead={(item) => void changeRead(item, !item.read)}
                onOpen={openNotification}
              />
            ))}
          </ul>
        ) : null}
      </div>
      {viewAllHref && (
        <footer className={styles.centerFooter}>
          <Link href={viewAllHref} className={styles.centerViewAll} onClick={() => close()}>
            View all notifications
          </Link>
        </footer>
      )}
      <div className={styles.srOnly} role="status" aria-live="polite">{announcement}</div>
    </section>
  );
}
