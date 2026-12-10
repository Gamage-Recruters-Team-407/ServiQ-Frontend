"use client";

import React, { useState } from "react";
import Link from "next/link";
import { aiService } from "@/services/aiService";
import { formatCurrency } from "@/utils/formatters";

const INITIAL_MESSAGE = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I'm ServiQ Assistant. Tell me what local service you need, your city, and your budget — or ask how booking, comparison, or payments work."
};

function renderInlineMarkdown(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={index}>{part.slice(2, -2)}</strong>
    ) : (
      part
    )
  );
}

function AssistantMessageContent({ content }) {
  const blocks = [];
  let paragraph = [];
  let listType = null;
  let listItems = [];

  function flushParagraph() {
    if (paragraph.length > 0) {
      blocks.push({ type: "paragraph", content: paragraph.join("\n") });
      paragraph = [];
    }
  }

  function flushList() {
    if (listItems.length > 0) {
      blocks.push({ type: listType, items: listItems });
      listType = null;
      listItems = [];
    }
  }

  for (const line of String(content || "").split(/\r?\n/)) {
    const orderedItem = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const unorderedItem = line.match(/^\s*[-*]\s+(.*)$/);

    if (orderedItem || unorderedItem) {
      flushParagraph();
      const nextListType = orderedItem ? "ordered" : "unordered";
      if (listType && listType !== nextListType) flushList();
      listType = nextListType;
      listItems.push((orderedItem || unorderedItem)[1]);
    } else if (!line.trim()) {
      flushParagraph();
      flushList();
    } else {
      flushList();
      paragraph.push(line);
    }
  }

  flushParagraph();
  flushList();

  return (
    <div className="space-y-2">
      {blocks.map((block, index) => {
        if (block.type === "paragraph") {
          return (
            <p key={index} className="whitespace-pre-line">
              {renderInlineMarkdown(block.content)}
            </p>
          );
        }

        const ListTag = block.type === "ordered" ? "ol" : "ul";
        const listStyle = block.type === "ordered" ? "list-decimal" : "list-disc";
        return (
          <ListTag key={index} className={`${listStyle} space-y-1 pl-5`}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{renderInlineMarkdown(item)}</li>
            ))}
          </ListTag>
        );
      })}
    </div>
  );
}

export default function AIServiceAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [sessionId] = useState(() => `web-${Date.now()}`);
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);

  async function sendMessage(rawText) {
    const trimmed = String(rawText || "").trim();
    if (!trimmed || isProcessing) return;

    const userMsg = { id: `u-${Date.now()}`, role: "user", content: trimmed };
    const historyPayload = messages
      .filter((m) => m.id !== "welcome")
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsProcessing(true);

    try {
      const response = await aiService.assist({
        message: trimmed,
        sessionId,
        history: historyPayload
      });
      const payload = response?.data || {};

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content:
            payload.reply ||
            "I couldn't process that right now. Try browsing our Services page.",
          source: payload.source,
          clarificationOptions: payload.clarificationOptions || [],
          suggestedProviders: payload.suggestedProviders || [],
          quickActions: payload.quickActions || []
        }
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content:
            err.message ||
            "The AI assistant is temporarily unreachable. You can still browse all services directly.",
          quickActions: [{ label: "Browse Services", href: "/services" }]
        }
      ]);
    } finally {
      setIsProcessing(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendMessage(input);
  }

  function handleClearChat() {
    setMessages([INITIAL_MESSAGE]);
  }

  return (
    <>
      {/* Floating Widget Trigger */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-orange-600 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-orange-700"
      >
        <span>✨</span>
        <span>{isOpen ? "Close Assistant" : "ServiQ AI Assistant"}</span>
      </button>

      {/* Assistant Chat Drawer */}
      {isOpen && (
        <div className="fixed bottom-24 right-6 z-50 flex max-h-[78vh] w-[400px] max-w-[92vw] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <span className="text-lg">✨</span>
              <div>
                <h4 className="text-sm font-bold">ServiQ AI Assistant</h4>
                <p className="text-[11px] text-orange-300">
                  Search &amp; Support Helper
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearChat}
                className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close AI Assistant"
                className="rounded-md px-2 py-1 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-orange-600 text-white"
                      : "border border-slate-200 bg-white text-slate-800 shadow-sm"
                  }`}
                >
                  <AssistantMessageContent content={msg.content} />
                </div>

                {/* Clarification Quick Chips */}
                {Array.isArray(msg.clarificationOptions) &&
                  msg.clarificationOptions.length > 0 && (
                    <div className="mt-2 flex max-w-[92%] flex-wrap gap-1.5">
                      {msg.clarificationOptions.map((opt) => (
                        <button
                          key={`${opt.field}-${opt.label}`}
                          type="button"
                          onClick={() => sendMessage(opt.value)}
                          className="rounded-full border border-orange-300 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 hover:bg-orange-100"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}

                {/* Suggested Provider Cards */}
                {Array.isArray(msg.suggestedProviders) &&
                  msg.suggestedProviders.length > 0 && (
                    <div className="mt-2 w-full space-y-2">
                      {msg.suggestedProviders.map((prov) => (
                        <div
                          key={prov.serviceId}
                          className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold text-slate-900">
                                {prov.serviceName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {prov.providerName}
                              </p>
                            </div>
                            <span className="text-xs font-bold text-orange-600">
                              {formatCurrency(prov.priceAmount)}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                            <span>
                              ★ {Number(prov.ratingAverage || 0).toFixed(1)} (
                              {prov.ratingCount || 0})
                            </span>
                            <div className="flex gap-1.5">
                              <Link
                                href={prov.links?.serviceDetails || `/services/${prov.serviceId}`}
                                onClick={() => setIsOpen(false)}
                                className="rounded-md border border-slate-200 px-2 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Details
                              </Link>
                              <Link
                                href={`/customer/bookings/new?provider_id=${encodeURIComponent(prov.providerId)}&service_id=${encodeURIComponent(prov.serviceId)}`}
                                onClick={() => setIsOpen(false)}
                                className="rounded-md bg-orange-600 px-2.5 py-1 font-semibold text-white hover:bg-orange-700"
                              >
                                Book
                              </Link>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                {/* Quick Actions */}
                {Array.isArray(msg.quickActions) && msg.quickActions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.quickActions.map((act) => (
                      <Link
                        key={act.href}
                        href={act.href}
                        onClick={() => setIsOpen(false)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {act.label} →
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {isProcessing && (
              <div className="flex items-start">
                <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-500">
                  Thinking...
                </div>
              </div>
            )}
          </div>

          {/* Input Form */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask for a service or help..."
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-orange-500"
            />
            <button
              type="submit"
              disabled={isProcessing || !input.trim()}
              className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </div>
      )}
    </>
  );
}
