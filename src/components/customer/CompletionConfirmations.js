"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { bookingService } from "@/services/bookingService";
import styles from "./CompletionConfirmations.module.css";

function formatDate(value) {
  if (!value) return "Date not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date not available"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function CompletionConfirmations() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmingId, setConfirmingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await bookingService.getServiceProgress();
      setBookings(response.data || []);
    } catch (requestError) {
      setError(requestError.message || "Unable to load your service bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    bookingService.getServiceProgress()
      .then((response) => {
        if (active) setBookings(response.data || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Unable to load your service bookings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function confirmCompletion(bookingId) {
    setConfirmingId(bookingId);
    setError("");
    setMessage("");
    try {
      const response = await bookingService.confirmServiceCompletion(bookingId);
      setMessage(response.message || "Service completion confirmed.");
      await loadBookings();
    } catch (requestError) {
      setError(requestError.message || "Unable to confirm service completion.");
    } finally {
      setConfirmingId("");
    }
  }

  const pending = bookings.filter((booking) =>
    booking.booking_status === "Completed" && !booking.completion?.completion_confirmation
  );
  const confirmed = bookings.filter((booking) => booking.completion?.completion_confirmation);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p>Customer Portal / My Bookings</p>
          <h1>Service Completion</h1>
          <span>Review completed work and confirm when your service is finished.</span>
        </div>
        <Link href="/customer/dashboard">Back to Dashboard</Link>
      </header>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {message && <p className={styles.success} role="status">{message}</p>}
      {loading ? (
        <p className={styles.empty}>Loading your bookings...</p>
      ) : (
        <>
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <div><h2>Awaiting your confirmation</h2><p>Confirm only after you have checked that the work is complete.</p></div>
              <span>{pending.length} pending</span>
            </div>
            {pending.length ? pending.map((booking) => (
              <article className={styles.card} key={booking.id}>
                <div className={styles.cardHeading}>
                  <div><h3>{booking.service_name}</h3><p>{booking.booking_reference} | {booking.provider_name}</p></div>
                  <span className={styles.pending}>Needs confirmation</span>
                </div>
                <dl>
                  <div><dt>Completed</dt><dd>{formatDate(booking.completion?.completion_datetime)}</dd></div>
                  <div><dt>Location</dt><dd>{[booking.service_location?.address, booking.service_location?.city].filter(Boolean).join(", ") || "Not provided"}</dd></div>
                </dl>
                {booking.completion?.completion_notes && <p className={styles.note}>{booking.completion.completion_notes}</p>}
                <div className={styles.cardActions}>
                  <Link href={`/bookings/${booking.id}`}>View booking</Link>
                  <button disabled={confirmingId === booking.id} onClick={() => confirmCompletion(booking.id)} type="button">
                    {confirmingId === booking.id ? "Confirming..." : "Confirm Service Completed"}
                  </button>
                </div>
              </article>
            )) : <p className={styles.empty}>There are no services awaiting confirmation.</p>}
          </section>
          {confirmed.length > 0 && (
            <section className={styles.section}>
              <div className={styles.sectionHeader}><div><h2>Confirmed services</h2><p>Your completed services.</p></div></div>
              {confirmed.map((booking) => (
                <article className={styles.confirmedCard} key={booking.id}>
                  <div><h3>{booking.service_name}</h3><p>{booking.booking_reference} | Confirmed {formatDate(booking.completion?.confirmed_by_customer_at)}</p></div>
                  <span>Confirmed</span>
                </article>
              ))}
            </section>
          )}
        </>
      )}
    </main>
  );
}
