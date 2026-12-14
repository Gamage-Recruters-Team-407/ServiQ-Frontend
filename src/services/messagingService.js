import { apiClient } from "./api";

const DEMO_STORAGE_KEY = "serviq_demo_messaging_threads";
const CUSTOMER_ROLE = "Customer";
const PROVIDER_ROLE = "Service Provider";
const DEMO_CUSTOMER_ID = "demo_customer";
const DEMO_PROVIDER_ID = "demo_provider";
const DEFAULT_DEMO_BOOKING_ID = "demo-booking-01";
const DEMO_REACTIONS = ["👍", "❤️", "😂", "😮", "🙏"];
const DEMO_SENDABLE_STATUSES = new Set(["confirmed"]);
const DEMO_MESSAGING_ENABLED =
  process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_MESSAGING_DEMO_MODE === "true";

function getDemoActor() {
  const storedUser = localStorage.getItem("serviq_user");
  if (!storedUser) throw new Error("Sign in as a customer or provider to use messaging.");

  const user = JSON.parse(storedUser);
  const role = user.user_role || user.role;
  if (role !== CUSTOMER_ROLE && role !== PROVIDER_ROLE) {
    throw new Error("The messaging demo is available to customer and provider accounts.");
  }

  const displayName = `${user.first_name || ""} ${user.last_name || ""}`.trim();
  const isProvider = role === PROVIDER_ROLE;

  return {
    role,
    id: isProvider ? DEMO_PROVIDER_ID : DEMO_CUSTOMER_ID,
    counterpartRole: isProvider ? CUSTOMER_ROLE : PROVIDER_ROLE,
    displayName: displayName || (isProvider ? "Demo Provider" : "Demo Customer")
  };
}

function makeDemoMessage(senderId, recipientId, content, minutesAgo) {
  const sentAt = new Date(Date.now() - minutesAgo * 60 * 1000).toISOString();
  return {
    id: `demo-${minutesAgo}-${senderId}`,
    booking_id: DEFAULT_DEMO_BOOKING_ID,
    sender_id: senderId,
    recipient_id: recipientId,
    content,
    communication_status: "Sent",
    sent_at: sentAt,
    read_at: null
  };
}

function makeDemoThread(bookingId = DEFAULT_DEMO_BOOKING_ID) {
  return {
    booking_id: bookingId,
    booking_status: "Confirmed",
    participants: {
      [CUSTOMER_ROLE]: { id: DEMO_CUSTOMER_ID, display_name: "Demo Customer" },
      [PROVIDER_ROLE]: { id: DEMO_PROVIDER_ID, display_name: "Demo Provider" }
    },
    messages: bookingId === DEFAULT_DEMO_BOOKING_ID
      ? [
          makeDemoMessage(DEMO_CUSTOMER_ID, DEMO_PROVIDER_ID, "Hi, I wanted to confirm the booking details.", 12),
          makeDemoMessage(DEMO_PROVIDER_ID, DEMO_CUSTOMER_ID, "Hello! The booking is confirmed. Let me know if you have any questions.", 8)
        ]
      : []
  };
}

function readDemoThreads() {
  const storedThreads = localStorage.getItem(DEMO_STORAGE_KEY);
  if (!storedThreads) {
    const threads = [makeDemoThread()];
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(threads));
    return threads;
  }

  const threads = JSON.parse(storedThreads);
  if (!Array.isArray(threads)) throw new Error("Saved demo messages are invalid.");
  return threads;
}

function saveDemoThreads(threads) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(threads));
}

function ensureDemoThread(threads, bookingId, actor) {
  let thread = threads.find((item) => item.booking_id === bookingId);
  if (!thread) {
    thread = makeDemoThread(bookingId);
    threads.push(thread);
  }
  thread.participants[actor.role] = { id: actor.id, display_name: actor.displayName };
  return thread;
}

function getDemoMessageId() {
  return globalThis.crypto?.randomUUID?.() || `demo-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function demoResponse(data, meta = null) {
  return { success: true, data, ...(meta ? { meta } : {}) };
}

function filterConversations(conversations = [], { query = "", filter = "all" } = {}) {
  const searchTerms = String(query).trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);

  return conversations.filter((conversation) => {
    if (filter === "unread" && !(Number(conversation.unread_count) > 0)) return false;
    if (searchTerms.length === 0) return true;

    const bookingId = String(conversation.booking_id || "");
    const searchableText = [
      conversation.participant?.display_name,
      conversation.latest_message?.content,
      conversation.booking_status,
      bookingId,
      `Booking #${bookingId.slice(-6)}`
    ].filter(Boolean).join(" ").toLocaleLowerCase();

    return searchTerms.every((term) => searchableText.includes(term));
  });
}

function demoGetConversations(limit) {
  const actor = getDemoActor();
  const threads = readDemoThreads();
  ensureDemoThread(threads, DEFAULT_DEMO_BOOKING_ID, actor);
  threads.forEach((thread) => {
    thread.participants[actor.role] = { id: actor.id, display_name: actor.displayName };
  });
  saveDemoThreads(threads);

  const items = threads
    .map((thread) => {
      const latestMessage = [...thread.messages].sort(
        (a, b) => new Date(b.sent_at) - new Date(a.sent_at)
      )[0] || null;

      return {
        booking_id: thread.booking_id,
        booking_status: thread.booking_status,
        participant: thread.participants[actor.counterpartRole],
        latest_message: latestMessage,
        unread_count: thread.messages.filter(
          (message) => message.recipient_id === actor.id && !message.read_at
        ).length
      };
    })
    .sort((a, b) => {
      const aTime = a.latest_message ? new Date(a.latest_message.sent_at).getTime() : 0;
      const bTime = b.latest_message ? new Date(b.latest_message.sent_at).getTime() : 0;
      return bTime - aTime;
    })
    .slice(0, limit);

  return demoResponse(items, { limit });
}

function demoGetMessages(bookingId) {
  const actor = getDemoActor();
  const threads = readDemoThreads();
  const thread = ensureDemoThread(threads, bookingId, actor);
  saveDemoThreads(threads);
  return demoResponse(thread.messages, {
    booking_id: thread.booking_id,
    booking_status: thread.booking_status
  });
}

function demoSendMessage(bookingId, content, replyToId = null) {
  const trimmedContent = typeof content === "string" ? content.trim() : "";
  if (!trimmedContent || trimmedContent.length > 2000) {
    throw new Error("Message must contain 1 to 2000 characters.");
  }

  const actor = getDemoActor();
  const threads = readDemoThreads();
  const thread = ensureDemoThread(threads, bookingId, actor);
  if (replyToId && !thread.messages.some((item) => item.id === replyToId)) {
    throw new Error("Reply target not found in this conversation.");
  }
  const message = {
    id: getDemoMessageId(),
    booking_id: bookingId,
    sender_id: actor.id,
    recipient_id: thread.participants[actor.counterpartRole].id,
    content: trimmedContent,
    reply_to_id: replyToId,
    reactions: [],
    communication_status: "Sent",
    sent_at: new Date().toISOString(),
    read_at: null
  };
  thread.messages.push(message);
  saveDemoThreads(threads);
  return demoResponse(message);
}

function demoMarkRead(bookingId) {
  const actor = getDemoActor();
  const threads = readDemoThreads();
  const thread = ensureDemoThread(threads, bookingId, actor);
  let modified = 0;

  thread.messages.forEach((message) => {
    if (message.recipient_id === actor.id && !message.read_at) {
      message.communication_status = "Read";
      message.read_at = new Date().toISOString();
      modified += 1;
    }
  });

  saveDemoThreads(threads);
  return demoResponse({ modified });
}

function demoReactToMessage(bookingId, messageId, emoji) {
  const actor = getDemoActor();
  const threads = readDemoThreads();
  const thread = threads.find((item) => item.booking_id === bookingId);
  if (!thread) throw new Error("Conversation not found.");
  if (!DEMO_SENDABLE_STATUSES.has(String(thread.booking_status || "").toLowerCase())) {
    throw new Error("Messaging is closed for this booking.");
  }
  if (emoji !== null && !DEMO_REACTIONS.includes(emoji)) {
    throw new Error("Reaction is not supported.");
  }

  const message = thread.messages.find((item) => item.id === messageId);
  if (!message) throw new Error("Message not found in this conversation.");
  if (!Array.isArray(message.reactions)) message.reactions = [];
  const reactionIndex = message.reactions.findIndex(
    (reaction) => reaction.user_id === actor.id
  );

  if (emoji === null) {
    if (reactionIndex !== -1) message.reactions.splice(reactionIndex, 1);
  } else if (reactionIndex === -1) {
    message.reactions.push({ user_id: actor.id, emoji });
  } else {
    message.reactions[reactionIndex].emoji = emoji;
  }

  saveDemoThreads(threads);
  return demoResponse(message);
}

export const messagingService = {
  filterConversations,
  getConversations: (limit = 20) => DEMO_MESSAGING_ENABLED
    ? Promise.resolve(demoGetConversations(limit))
    : apiClient(`/messages?limit=${encodeURIComponent(limit)}`),
  getMessages: (bookingId) => DEMO_MESSAGING_ENABLED
    ? Promise.resolve(demoGetMessages(bookingId))
    : apiClient(`/messages/${encodeURIComponent(bookingId)}`),
  sendMessage: (bookingId, content, replyToId = null) => DEMO_MESSAGING_ENABLED
    ? Promise.resolve(demoSendMessage(bookingId, content, replyToId))
    : apiClient(`/messages/${encodeURIComponent(bookingId)}`, {
        method: "POST",
        body: { content, ...(replyToId ? { reply_to_id: replyToId } : {}) }
      }),
  reactToMessage: (bookingId, messageId, emoji) => DEMO_MESSAGING_ENABLED
    ? Promise.resolve(demoReactToMessage(bookingId, messageId, emoji))
    : apiClient(
        `/messages/${encodeURIComponent(bookingId)}/${encodeURIComponent(messageId)}/reaction`,
        { method: "PATCH", body: { emoji } }
      ),
  markRead: (bookingId) => DEMO_MESSAGING_ENABLED
    ? Promise.resolve(demoMarkRead(bookingId))
    : apiClient(`/messages/${encodeURIComponent(bookingId)}/read`, {
        method: "PATCH"
      }),
  isDemoMode: DEMO_MESSAGING_ENABLED,
  getCurrentUserId: (user) => {
    if (!DEMO_MESSAGING_ENABLED) return user?.id || user?._id || "";
    return (user?.user_role || user?.role) === PROVIDER_ROLE ? DEMO_PROVIDER_ID : DEMO_CUSTOMER_ID;
  }
};
