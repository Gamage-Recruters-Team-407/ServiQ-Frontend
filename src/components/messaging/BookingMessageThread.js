"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, LoaderCircle, MessageCircle, Reply, Send, SmilePlus, X } from "lucide-react";

const REACTIONS = [
  { emoji: "👍", label: "Like" },
  { emoji: "❤️", label: "Love" },
  { emoji: "😂", label: "Laugh" },
  { emoji: "😮", label: "Surprised" },
  { emoji: "🙏", label: "Thanks" }
];

function getSenderId(sender) {
  const senderId = sender && typeof sender === "object"
    ? sender.id || sender._id || sender.user_id?.id || sender.user_id?._id || sender.user_id
    : sender;
  return String(senderId || "").trim().toLowerCase();
}

function getMessageId(message) {
  return String(message?.id || message?._id || "");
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

function isOwnMessage(message, currentUserId) {
  if (typeof message.is_own_message === "boolean") return message.is_own_message;
  const viewerId = String(currentUserId || "").trim().toLowerCase();
  return Boolean(viewerId) && getSenderId(message.sender_id) === viewerId;
}

function groupReactions(reactions = [], currentUserId) {
  const groups = new Map();
  const viewerId = String(currentUserId || "").trim().toLowerCase();
  reactions.forEach((reaction) => {
    if (!reaction?.emoji) return;
    const group = groups.get(reaction.emoji) || { emoji: reaction.emoji, count: 0, selected: false };
    group.count += 1;
    group.selected ||= Boolean(viewerId) && getSenderId(reaction.user_id) === viewerId;
    groups.set(reaction.emoji, group);
  });
  return Array.from(groups.values());
}

function formatMessageTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function getMessageDayKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function formatMessageDay(value, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const messageDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysAgo = Math.round((today.getTime() - messageDay.getTime()) / 86400000);
  if (daysAgo === 0) return "Today";
  if (daysAgo === 1) return "Yesterday";

  const options = { month: "long", day: "numeric" };
  if (date.getFullYear() !== now.getFullYear()) options.year = "numeric";
  return date.toLocaleDateString(undefined, options);
}

export default function BookingMessageThread({
  bookingReference,
  participantName = "Booking participant",
  bookingStatus = "",
  currentUserId,
  messages = [],
  loading = false,
  readOnly = false,
  error = "",
  onRetry,
  onSendMessage,
  onReactMessage
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [reactionError, setReactionError] = useState("");
  const [replyToId, setReplyToId] = useState("");
  const [openReactionMessageId, setOpenReactionMessageId] = useState("");
  const endOfMessagesRef = useRef(null);
  const messageInputRef = useRef(null);
  const replyTarget = messages.find((message) => getMessageId(message) === replyToId);
  let previousDayKey = "";
  const messagesWithDayLabels = messages.map((message) => {
    const sentAt = message.sent_at || message.created_at;
    const dayKey = getMessageDayKey(sentAt);
    const dayLabel = dayKey && dayKey !== previousDayKey ? formatMessageDay(sentAt) : "";
    if (dayKey) previousDayKey = dayKey;
    return { message, dayLabel };
  });

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSubmit(event) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || sending || readOnly || typeof onSendMessage !== "function") return;

    setSending(true);
    setSendError("");
    try {
      await onSendMessage(content, replyToId || null);
      setDraft("");
      setReplyToId("");
    } catch (sendFailure) {
      setSendError(sendFailure?.message || "Message could not be sent. Please try again.");
    } finally {
      setSending(false);
    }
  }

  async function handleReaction(message, emoji) {
    if (readOnly || typeof onReactMessage !== "function") return;
    const messageId = getMessageId(message);
    const currentUserIdNormalized = String(currentUserId || "").trim().toLowerCase();
    const existingReaction = (message.reactions || []).find(
      (reaction) => getSenderId(reaction.user_id) === currentUserIdNormalized
    );
    const nextEmoji = existingReaction?.emoji === emoji ? null : emoji;

    setReactionError("");
    try {
      await onReactMessage(messageId, nextEmoji);
      setOpenReactionMessageId("");
    } catch (reactionFailure) {
      setReactionError(reactionFailure?.message || "Reaction could not be saved. Please try again.");
    }
  }

  return (
    <section className="flex h-[min(76vh,760px)] min-h-[480px] flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm lg:h-full">
      <header className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-5 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#FED7AA] bg-[#FFF7ED] text-base font-bold text-[#C2410C]">
            {getParticipantInitials(participantName)}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-[#0F172A] sm:text-lg">{participantName}</h2>
            {bookingReference && (
              <p className="mt-0.5 truncate text-xs text-[#64748B]">{bookingReference}</p>
            )}
          </div>
        </div>
        {String(bookingStatus).toLowerCase() === "confirmed" && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#F0FDF4] px-3 py-1.5 text-xs font-semibold text-[#15803D]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Confirmed
          </span>
        )}
      </header>

      <ol
        aria-label="Message history"
        aria-live="polite"
        className="flex-1 space-y-4 overflow-y-auto bg-[#FFFAF4] p-4 sm:p-6"
      >
        {loading ? (
          <li role="status" className="flex flex-col items-center py-16 text-center">
            <LoaderCircle className="h-7 w-7 animate-spin text-[#F97316]" aria-hidden="true" />
            <span className="mt-3 text-sm font-medium text-[#64748B]">Loading your conversation...</span>
          </li>
        ) : messages.length === 0 ? (
          <li className="flex flex-col items-center py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#F97316] shadow-sm ring-1 ring-[#E2E8F0]">
              <MessageCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-4 text-base font-bold text-[#0F172A]">Start the conversation</p>
            <p className="mt-1 max-w-xs text-sm text-[#64748B]">
              Send a message to coordinate the details for this booking.
            </p>
          </li>
        ) : (
          messagesWithDayLabels.map(({ message, dayLabel }) => {
            const ownMessage = isOwnMessage(message, currentUserId);
            const time = formatMessageTime(message.sent_at || message.created_at);
            const messageId = getMessageId(message);
            const replyMessage = messages.find(
              (candidate) => getMessageId(candidate) === String(message.reply_to_id || "")
            );
            const reactions = groupReactions(message.reactions, currentUserId);

            return (
              <li
                key={messageId}
                className={`flex w-full flex-col ${ownMessage ? "items-end" : "items-start"}`}
              >
                {dayLabel && (
                  <div className="my-1 flex w-full justify-center">
                    <span className="rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#64748B] shadow-sm">
                      {dayLabel}
                    </span>
                  </div>
                )}
                <div className="group relative w-fit max-w-[85%] sm:max-w-[75%]">
                  {openReactionMessageId === messageId && !readOnly && (
                    <div
                      role="group"
                      aria-label="Choose a reaction"
                      className={`absolute -top-11 z-10 flex gap-1 rounded-full border border-[#CBD5E1] bg-white p-1 shadow-lg ${
                        ownMessage ? "right-0" : "left-0"
                      }`}
                    >
                      {REACTIONS.map(({ emoji, label }) => (
                        <button
                          key={emoji}
                          type="button"
                          title={label}
                          aria-label={`React with ${label}`}
                          onClick={() => handleReaction(message, emoji)}
                          className="rounded-full p-1.5 text-lg leading-none transition hover:scale-110 hover:bg-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                  {!readOnly && typeof onReactMessage === "function" && openReactionMessageId !== messageId && (
                    <div
                      className={`absolute -top-9 z-10 flex gap-1 rounded-lg border border-[#CBD5E1] bg-white p-1 shadow-md opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 ${
                        ownMessage ? "right-0" : "left-0"
                      }`}
                    >
                      <button
                        type="button"
                        aria-label="Reply to message"
                        title="Reply"
                        onClick={() => {
                          setReplyToId(messageId);
                          setOpenReactionMessageId("");
                          messageInputRef.current?.focus();
                        }}
                        className="rounded-md p-1.5 text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                      >
                        <Reply className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="React to message"
                        title="React"
                        aria-expanded={openReactionMessageId === messageId}
                        onClick={() => setOpenReactionMessageId(
                          openReactionMessageId === messageId ? "" : messageId
                        )}
                        className="rounded-md p-1.5 text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                      >
                        <SmilePlus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  <article
                    className={`w-fit max-w-full rounded-2xl px-4 py-2.5 ${
                      ownMessage
                        ? "rounded-br-md bg-[#F97316] text-white"
                        : "rounded-bl-md border border-[#CBD5E1] bg-white text-[#0F172A] shadow-sm"
                    }`}
                  >
                    {message.reply_to_id && (
                      <div className={`mb-2 rounded-lg border-l-2 px-2.5 py-1.5 ${
                        ownMessage
                          ? "border-white/70 bg-black/10"
                          : "border-[#F97316] bg-[#F8FAFC]"
                      }`}>
                        <p className={`text-[11px] font-semibold ${
                          ownMessage ? "text-white/90" : "text-[#C2410C]"
                        }`}>
                          {replyMessage
                            ? (isOwnMessage(replyMessage, currentUserId) ? "You" : participantName)
                            : "Reply"}
                        </p>
                        <p className="line-clamp-2 whitespace-pre-wrap break-words text-xs opacity-90">
                          {replyMessage?.content || "Original message unavailable"}
                        </p>
                      </div>
                    )}
                    <p className="whitespace-pre-wrap break-words text-sm">{message.content}</p>
                    {time && (
                      <time
                        dateTime={message.sent_at || message.created_at}
                        className={`mt-1 block text-right text-[11px] ${
                          ownMessage ? "text-white/80" : "text-[#64748B]"
                        }`}
                      >
                        {time}
                      </time>
                    )}
                  </article>
                </div>
                {reactions.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {reactions.map((reaction) => (
                      <button
                        key={reaction.emoji}
                        type="button"
                        disabled={readOnly || typeof onReactMessage !== "function"}
                        aria-pressed={reaction.selected}
                        aria-label={`${reaction.emoji} reaction, ${reaction.count}`}
                        onClick={() => handleReaction(message, reaction.emoji)}
                        className={`rounded-full border px-2 py-0.5 text-xs ${
                          reaction.selected
                            ? "border-[#FDBA74] bg-[#FFF7ED]"
                            : "border-[#E2E8F0] bg-white"
                        } disabled:cursor-default`}
                      >
                        {reaction.emoji} {reaction.count}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            );
          })
        )}
        <li ref={endOfMessagesRef} aria-hidden="true" />
      </ol>

      {(error || sendError || reactionError) && (
        <div role="alert" className="border-t border-red-100 bg-red-50 px-5 py-3 text-sm text-red-700">
          <p>{sendError || reactionError || error}</p>
          {error && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-1 font-semibold text-[#B91C1C] underline"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {readOnly ? (
        <div className="flex items-center justify-center gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4 text-center text-sm text-[#64748B]">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>This conversation is read-only.</span>
        </div>
      ) : (
        <div className="border-t border-[#E2E8F0] bg-white p-4 sm:p-5">
          {replyTarget && (
            <div className="mb-3 flex items-start justify-between gap-3 rounded-xl border border-[#FED7AA] border-l-4 border-l-[#F97316] bg-[#FFFAF4] px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#C2410C]">
                  Replying to {isOwnMessage(replyTarget, currentUserId) ? "you" : participantName}
                </p>
                <p className="mt-0.5 truncate text-sm text-[#475569]">{replyTarget.content}</p>
              </div>
              <button
                type="button"
                aria-label="Cancel reply"
                onClick={() => setReplyToId("")}
                className="shrink-0 rounded-md p-1 text-[#64748B] hover:bg-white hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
          <form onSubmit={handleSubmit} className="flex gap-2">
            <label className="sr-only" htmlFor="booking-message-input">Write a message</label>
            <input
              ref={messageInputRef}
              id="booking-message-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write a message..."
              maxLength={2000}
              disabled={loading || sending}
              className="min-w-0 flex-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-sm text-[#0F172A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#F97316] focus:bg-white focus:ring-2 focus:ring-[#F97316]/20 disabled:cursor-not-allowed disabled:bg-[#F8FAFC]"
            />
            <button
              type="submit"
              disabled={loading || sending || !draft.trim() || typeof onSendMessage !== "function"}
              aria-label="Send message"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F97316] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{sending ? "Sending..." : "Send"}</span>
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
