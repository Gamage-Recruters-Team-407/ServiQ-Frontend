"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { USER_ROLES } from "@/utils/constants";
import { messagingService } from "@/services/messagingService";
import BookingMessageThread from "@/components/messaging/BookingMessageThread";

const SENDABLE_STATUSES = new Set(["requested", "accepted", "confirmed", "in progress"]);

function getErrorMessage(error, fallback) {
  return error?.message || fallback;
}

function getBookingLabel(bookingId) {
  return `Booking #${String(bookingId).slice(-6).toUpperCase()}`;
}

function getBookingStatus(status) {
  return String(status || "Status unavailable");
}

export default function MessagingWorkspace({ counterpartLabel, initialBookingId = "" }) {
  const router = useRouter();
  const { user, role, switchRole } = useAuth();
  const currentUserId = messagingService.getCurrentUserId(user);
  const [conversations, setConversations] = useState([]);
  const [selectedBookingId, setSelectedBookingId] = useState(initialBookingId);
  const [messageReloadKey, setMessageReloadKey] = useState(0);
  const [messageState, setMessageState] = useState({
    bookingId: "",
    items: [],
    meta: null,
    error: "",
    status: "idle"
  });
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [conversationsError, setConversationsError] = useState("");
  const conversationsRequestRef = useRef(0);
  const messagesRequestRef = useRef(0);

  const loadConversations = useCallback(async (preferredBookingId = "") => {
    const requestId = ++conversationsRequestRef.current;
    setConversationsLoading(true);
    setConversationsError("");

    try {
      const response = await messagingService.getConversations();
      if (requestId !== conversationsRequestRef.current) return;

      const items = Array.isArray(response?.data) ? response.data : [];
      setConversations(items);
      setSelectedBookingId((currentBookingId) => {
        if (preferredBookingId) return preferredBookingId;
        if (currentBookingId && items.some((item) => item.booking_id === currentBookingId)) {
          return currentBookingId;
        }
        return items[0]?.booking_id || "";
      });
    } catch (error) {
      if (requestId !== conversationsRequestRef.current) return;
      setConversations([]);
      setConversationsError(getErrorMessage(error, "Could not load your conversations."));
    } finally {
      if (requestId === conversationsRequestRef.current) setConversationsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const requestId = ++conversationsRequestRef.current;

    async function loadInitialConversations() {
      try {
        const response = await messagingService.getConversations();
        if (cancelled || requestId !== conversationsRequestRef.current) return;
        const items = Array.isArray(response?.data) ? response.data : [];
        setConversations(items);
        setSelectedBookingId((currentBookingId) =>
          initialBookingId || currentBookingId || items[0]?.booking_id || ""
        );
      } catch (error) {
        if (cancelled || requestId !== conversationsRequestRef.current) return;
        setConversations([]);
        setConversationsError(getErrorMessage(error, "Could not load your conversations."));
      } finally {
        if (!cancelled && requestId === conversationsRequestRef.current) setConversationsLoading(false);
      }
    }

    loadInitialConversations();
    return () => {
      cancelled = true;
    };
  }, [initialBookingId]);

  useEffect(() => {
    if (!selectedBookingId) return undefined;

    let cancelled = false;
    const requestId = ++messagesRequestRef.current;

    async function loadMessages() {
      try {
        const response = await messagingService.getMessages(selectedBookingId);
        if (cancelled || requestId !== messagesRequestRef.current) return;

        setMessageState({
          bookingId: selectedBookingId,
          items: Array.isArray(response?.data) ? response.data : [],
          meta: response?.meta || null,
          error: "",
          status: "loaded"
        });
        try {
          await messagingService.markRead(selectedBookingId);
          if (cancelled || requestId !== messagesRequestRef.current) return;
          setConversations((current) =>
            current.map((conversation) =>
              conversation.booking_id === selectedBookingId
                ? { ...conversation, unread_count: 0 }
                : conversation
            )
          );
        } catch (error) {
          if (!cancelled && requestId === messagesRequestRef.current) {
            setMessageState((current) =>
              current.bookingId === selectedBookingId
                ? { ...current, error: getErrorMessage(error, "Could not update the read status.") }
                : current
            );
          }
        }
      } catch (error) {
        if (cancelled || requestId !== messagesRequestRef.current) return;
        setMessageState({
          bookingId: selectedBookingId,
          items: [],
          meta: null,
          error: getErrorMessage(error, "Could not load this conversation."),
          status: "error"
        });
      }
    }

    loadMessages();
    return () => {
      cancelled = true;
    };
  }, [messageReloadKey, selectedBookingId]);

  const isCurrentMessageState = messageState.bookingId === selectedBookingId;
  const messages = isCurrentMessageState ? messageState.items : [];
  const messageMeta = isCurrentMessageState ? messageState.meta : null;
  const messagesError = isCurrentMessageState ? messageState.error : "";
  const messagesLoading = Boolean(selectedBookingId) &&
    (!isCurrentMessageState || messageState.status === "loading");

  const selectedConversation =
    conversations.find((conversation) => conversation.booking_id === selectedBookingId) ||
    (selectedBookingId
      ? {
          booking_id: selectedBookingId,
          booking_status: messageMeta?.booking_status,
          participant: { display_name: counterpartLabel }
        }
      : null);
  const bookingStatus = messageMeta?.booking_status || selectedConversation?.booking_status;
  const readOnly = bookingStatus
    ? !SENDABLE_STATUSES.has(String(bookingStatus).toLowerCase())
    : !messagesLoading;

  const handleSendMessage = useCallback(async (content, replyToId) => {
    if (!selectedBookingId) return;
    const response = await messagingService.sendMessage(selectedBookingId, content, replyToId);
    if (response?.data) {
      setMessageState((current) =>
        current.bookingId === selectedBookingId
          ? { ...current, items: [...current.items, response.data] }
          : current
      );
    }
    await loadConversations(selectedBookingId);
  }, [loadConversations, selectedBookingId]);

  const handleReactToMessage = useCallback(async (messageId, emoji) => {
    if (!selectedBookingId) return;
    const response = await messagingService.reactToMessage(selectedBookingId, messageId, emoji);
    if (response?.data) {
      setMessageState((current) =>
        current.bookingId === selectedBookingId
          ? {
              ...current,
              items: current.items.map((message) =>
                (message.id || message._id) === messageId ? response.data : message
              )
            }
          : current
      );
    }
  }, [selectedBookingId]);

  function switchDemoRole(nextRole) {
    switchRole(nextRole);
    const portal = nextRole === USER_ROLES.PROVIDER ? "provider" : "customer";
    const query = selectedBookingId
      ? `?bookingId=${encodeURIComponent(selectedBookingId)}`
      : "";
    router.replace(`/${portal}/messages${query}`);
  }

  return (
    <section className="mx-auto max-w-6xl">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] sm:text-3xl">Messages</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Coordinate with your {counterpartLabel.toLowerCase()} about a booking.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {messagingService.isDemoMode && (
            <>
              <span className="hidden rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 sm:inline">
                Demo · saved in this browser
              </span>
              <div className="inline-flex rounded-lg border border-amber-200 bg-amber-50 p-1">
                <button
                  type="button"
                  aria-pressed={role === USER_ROLES.CUSTOMER}
                  onClick={() => switchDemoRole(USER_ROLES.CUSTOMER)}
                  className={`rounded-md px-2 py-1 text-xs font-semibold ${
                    role === USER_ROLES.CUSTOMER ? "bg-white text-[#0F172A] shadow-sm" : "text-[#64748B]"
                  }`}
                >
                  Customer demo
                </button>
                <button
                  type="button"
                  aria-pressed={role === USER_ROLES.PROVIDER}
                  onClick={() => switchDemoRole(USER_ROLES.PROVIDER)}
                  className={`rounded-md px-2 py-1 text-xs font-semibold ${
                    role === USER_ROLES.PROVIDER ? "bg-white text-[#0F172A] shadow-sm" : "text-[#64748B]"
                  }`}
                >
                  Provider demo
                </button>
              </div>
            </>
          )}
          <button
            type="button"
            onClick={() => loadConversations(selectedBookingId)}
            disabled={conversationsLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </header>

      <div className="grid min-h-[520px] gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
          <h2 className="border-b border-[#E2E8F0] px-4 py-4 text-sm font-semibold text-[#0F172A]">
            Conversations
          </h2>
          {conversationsLoading && conversations.length === 0 ? (
            <p role="status" className="px-4 py-8 text-center text-sm text-[#64748B]">
              Loading conversations...
            </p>
          ) : conversationsError ? (
            <div className="p-4">
              <p role="alert" className="text-sm text-[#DC2626]">{conversationsError}</p>
              <button
                type="button"
                onClick={() => loadConversations(selectedBookingId)}
                className="mt-3 text-sm font-semibold text-[#EA580C] hover:underline"
              >
                Try again
              </button>
            </div>
          ) : conversations.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-medium text-[#0F172A]">
                {selectedBookingId ? "No messages yet" : "No conversations yet"}
              </p>
              <p className="mt-1 text-sm text-[#64748B]">
                {selectedBookingId
                  ? `Start this booking conversation with your ${counterpartLabel.toLowerCase()}.`
                  : `Open a booking to message your ${counterpartLabel.toLowerCase()}.`}
              </p>
            </div>
          ) : (
            <ul className="max-h-[520px] divide-y divide-[#F1F5F9] overflow-y-auto">
              {conversations.map((conversation) => {
                const active = conversation.booking_id === selectedBookingId;
                return (
                  <li key={conversation.booking_id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedBookingId(conversation.booking_id)}
                      className={`w-full px-4 py-3 text-left transition ${
                        active ? "bg-[#FFF7ED]" : "hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[#0F172A]">
                          {conversation.participant?.display_name || counterpartLabel}
                        </span>
                        {conversation.unread_count > 0 && (
                          <span className="shrink-0 rounded-full bg-[#F97316] px-2 py-0.5 text-xs font-bold text-white">
                            {conversation.unread_count}
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-xs text-[#64748B]">
                        {getBookingLabel(conversation.booking_id)} · {getBookingStatus(conversation.booking_status)}
                      </span>
                      <span className="mt-1 block truncate text-sm text-[#64748B]">
                        {conversation.latest_message?.content || "No messages yet"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <div className="min-w-0">
          {selectedConversation ? (
            <BookingMessageThread
              key={selectedBookingId}
              bookingReference={getBookingLabel(selectedBookingId)}
              participantName={selectedConversation.participant?.display_name || counterpartLabel}
              currentUserId={currentUserId}
              messages={messages}
              loading={messagesLoading}
              error={messagesError}
              onRetry={() => setMessageReloadKey((current) => current + 1)}
              readOnly={readOnly}
              onSendMessage={handleSendMessage}
              onReactMessage={handleReactToMessage}
            />
          ) : (
            <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white px-6 text-center">
              <p className="text-sm text-[#64748B]">Select a conversation to view its messages.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
