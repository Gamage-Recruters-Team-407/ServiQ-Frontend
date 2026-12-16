"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, RefreshCw, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { USER_ROLES } from "@/utils/constants";
import { messagingService } from "@/services/messagingService";
import BookingMessageThread from "@/components/messaging/BookingMessageThread";

function getErrorMessage(error, fallback) {
  return error?.message || fallback;
}

function getBookingLabel(bookingId) {
  return `Booking #${String(bookingId).slice(-6).toUpperCase()}`;
}

function getBookingStatus(status) {
  return String(status || "Status unavailable");
}

function getParticipantInitials(name) {
  const initials = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return initials || "?";
}

function formatConversationTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay) {
    return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  }
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function getLinkedParticipantName(name, roleLabel) {
  if (!name || name.startsWith(`${roleLabel} #`)) return "";
  return name;
}

export default function MessagingWorkspace({
  counterpartLabel,
  initialBookingId = "",
  initialParticipantName = ""
}) {
  const router = useRouter();
  const { user, role, switchRole } = useAuth();
  const currentUserId = messagingService.getCurrentUserId(user);
  const [conversations, setConversations] = useState([]);
  const [conversationSearch, setConversationSearch] = useState("");
  const [conversationFilter, setConversationFilter] = useState("all");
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
      const response = await messagingService.getConversations(50);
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
        const response = await messagingService.getConversations(50);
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
          participant: { display_name: initialParticipantName || counterpartLabel }
        }
      : null);
  const bookingStatus = messageMeta?.booking_status || selectedConversation?.booking_status;
  const linkedParticipantName = getLinkedParticipantName(initialParticipantName, counterpartLabel);
  const selectedParticipantName =
    String(selectedBookingId) === String(initialBookingId) && linkedParticipantName
      ? linkedParticipantName
      : selectedConversation?.participant?.display_name || counterpartLabel;
  const visibleConversations = messagingService.filterConversations(conversations, {
    query: conversationSearch,
    filter: conversationFilter
  });
  const unreadConversationCount = conversations.filter(
    (conversation) => Number(conversation.unread_count) > 0
  ).length;
  const readOnly = bookingStatus
    ? !["accepted", "confirmed"].includes(String(bookingStatus).toLowerCase())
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

  const handleRefresh = useCallback(() => {
    if (selectedBookingId) {
      setMessageReloadKey((current) => current + 1);
    }
    return loadConversations(selectedBookingId);
  }, [loadConversations, selectedBookingId]);

  function switchDemoRole(nextRole) {
    switchRole(nextRole);
    const portal = nextRole === USER_ROLES.PROVIDER ? "provider" : "customer";
    const query = selectedBookingId
      ? `?bookingId=${encodeURIComponent(selectedBookingId)}`
      : "";
    router.replace(`/${portal}/messages${query}`);
  }

  return (
    <section className="mx-auto max-w-7xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl">
            Messages
          </h1>
          <p className="mt-2 text-sm text-[#64748B] sm:text-base">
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
            onClick={handleRefresh}
            disabled={conversationsLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] shadow-sm transition hover:border-[#F97316] hover:bg-[#FFFBF7] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${conversationsLoading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            {conversationsLoading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </header>

      <div className="grid min-h-[620px] gap-5 lg:min-h-[600px] lg:grid-cols-[330px_minmax(0,1fr)]">
        <aside className="flex min-h-[440px] flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">Conversations</h2>
            </div>
            <span className="rounded-full bg-[#FFF7ED] px-2.5 py-1 text-xs font-bold text-[#C2410C]">
              {conversations.length}
            </span>
          </div>
          <div className="space-y-3 border-b border-[#E2E8F0] bg-white p-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                aria-hidden="true"
              />
              <label className="sr-only" htmlFor="conversation-search">
                Search conversations
              </label>
              <input
                id="conversation-search"
                type="search"
                value={conversationSearch}
                onChange={(event) => setConversationSearch(event.target.value)}
                placeholder="Search name or message"
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] py-2.5 pl-9 pr-9 text-sm text-[#0F172A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/20"
              />
              {conversationSearch && (
                <button
                  type="button"
                  aria-label="Clear conversation search"
                  onClick={() => setConversationSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748B] hover:bg-white hover:text-[#0F172A]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <div role="group" aria-label="Filter conversations" className="grid grid-cols-2 gap-1 rounded-xl bg-[#F1F5F9] p-1">
              {[
                { id: "all", label: "All", count: conversations.length },
                { id: "unread", label: "Unread", count: unreadConversationCount }
              ].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={conversationFilter === option.id}
                  onClick={() => setConversationFilter(option.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold transition ${
                    conversationFilter === option.id
                      ? "bg-white text-[#0F172A] shadow-sm"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  <span>{option.label}</span>
                  <span className="text-[11px] text-[#64748B]">{option.count}</span>
                </button>
              ))}
            </div>
          </div>
          {conversationsLoading && conversations.length === 0 ? (
            <p role="status" className="px-4 py-10 text-center text-sm text-[#64748B]">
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
          ) : visibleConversations.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-medium text-[#0F172A]">
                {conversationFilter === "unread" && !conversationSearch.trim()
                  ? "No unread conversations"
                  : "No conversations found"}
              </p>
              <p className="mt-1 text-sm text-[#64748B]">
                Try another search or view all conversations.
              </p>
              <button
                type="button"
                onClick={() => {
                  setConversationSearch("");
                  setConversationFilter("all");
                }}
                className="mt-3 text-sm font-semibold text-[#EA580C] hover:underline"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <ul className="max-h-[560px] flex-1 divide-y divide-[#F1F5F9] overflow-y-auto">
              {visibleConversations.map((conversation) => {
                const active = conversation.booking_id === selectedBookingId;
                const participantName =
                  String(conversation.booking_id) === String(initialBookingId) && linkedParticipantName
                    ? linkedParticipantName
                    : conversation.participant?.display_name || counterpartLabel;
                const latestMessage = conversation.latest_message;
                const unread = Number(conversation.unread_count) > 0;
                return (
                  <li key={conversation.booking_id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedBookingId(conversation.booking_id)}
                      className={`flex w-full items-start gap-3 border-l-[3px] px-4 py-4 text-left transition ${
                        active
                          ? "border-l-[#F97316] bg-[#FFF7ED]"
                          : "border-l-transparent hover:bg-[#FFFBF7]"
                      }`}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#FED7AA] bg-[#FFF7ED] text-sm font-bold text-[#C2410C]">
                        {getParticipantInitials(participantName)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className={`truncate text-sm text-[#0F172A] ${unread ? "font-bold" : "font-semibold"}`}>
                            {participantName}
                          </span>
                          <span className={`shrink-0 text-[11px] ${unread ? "font-semibold text-[#C2410C]" : "text-[#94A3B8]"}`}>
                            {formatConversationTime(latestMessage?.sent_at)}
                          </span>
                        </span>
                        <span className="mt-1 flex items-center justify-between gap-2">
                          <span className="truncate text-xs text-[#64748B]">
                            {getBookingLabel(conversation.booking_id)}
                          </span>
                          <span className="shrink-0 rounded-full bg-[#F0FDF4] px-2 py-0.5 text-[10px] font-semibold text-[#15803D]">
                            {getBookingStatus(conversation.booking_status)}
                          </span>
                        </span>
                        <span className={`mt-2 flex items-center justify-between gap-2 text-sm ${
                          unread ? "font-semibold text-[#334155]" : "text-[#64748B]"
                        }`}>
                          <span className="truncate">
                            {latestMessage?.content || "No messages yet"}
                          </span>
                          {unread && (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#F97316] px-1.5 text-[10px] font-bold text-white">
                              {conversation.unread_count}
                            </span>
                          )}
                        </span>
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
              participantName={selectedParticipantName}
              bookingStatus={bookingStatus}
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
            <div className="flex min-h-[480px] flex-col items-center justify-center rounded-2xl border border-[#CBD5E1] bg-white px-6 text-center shadow-sm lg:h-full">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFF7ED] text-[#F97316]">
                <MessageCircle className="h-7 w-7" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-lg font-bold text-[#0F172A]">Your booking conversations</h2>
              <p className="mt-1 max-w-sm text-sm text-[#64748B]">
                Select a conversation to view messages and coordinate with your {counterpartLabel.toLowerCase()}.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
