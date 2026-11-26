"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bot, Send, Sparkles, User } from "lucide-react";
import type {
  AqiReport,
  ChatResponse,
  HealthProfileId,
  LanguageCode,
} from "@/lib/types";

interface Props {
  aqiReport: AqiReport;
  profile: HealthProfileId;
  language: LanguageCode;
  customApiKey: string;
}

interface ChatItem {
  role: "user" | "assistant";
  content: string;
  meta?: string;
}

const QUICK_PROMPTS: Record<LanguageCode, string[]> = {
  en: [
    "Best time for an outdoor walk today?",
    "What CADR purifier for a 200 sq ft bedroom?",
    "Explain today's PM2.5 cigarette equivalent",
  ],
  hi: [
    "आज बाहर टहलने का सबसे सुरक्षित समय क्या है?",
    "बेडरूम के लिए कौन सा एयर प्यूरीफायर सही है?",
    "आज की हवा का PM2.5 असर सरल भाषा में समझाएँ",
  ],
  hinglish: [
    "Aaj walk ke liye best time kya hai?",
    "200 sq ft room ke liye purifier CADR batao",
    "Aaj ke PM2.5 ka cigarette equivalent explain karo",
  ],
};

export default function VayuBotPanel({
  aqiReport,
  profile,
  language,
  customApiKey,
}: Props) {
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      role: "assistant",
      content: `Hi! I'm VayuBot — grounded in ${aqiReport.city.name}'s live NAQI (${aqiReport.naqi}, ${aqiReport.category}). Ask me about safe walk times, masks, purifiers, or symptoms.`,
      meta: "Live Context Ready",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages([
      {
        role: "assistant",
        content: `Switched context to ${aqiReport.city.name} (NAQI ${aqiReport.naqi} · ${aqiReport.category}). Ask anything about outdoor timing, N95 masks, or indoor air!`,
        meta: "Live Context Updated",
      },
    ]);
  }, [aqiReport.city.id, aqiReport.city.name, aqiReport.naqi, aqiReport.category]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function handleSend(textToSend?: string) {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || loading) return;

    const userMsg: ChatItem = { role: "user", content: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textToSend) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: nextHistory.map(({ role, content }) => ({ role, content })),
          aqiReport,
          profile,
          language,
          customApiKey: customApiKey || undefined,
        }),
      });
      const data = (await res.json()) as ChatResponse;
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply || "Unable to formulate a reply right now.",
          meta:
            data.engine === "gemini-live"
              ? `Gemini (${data.modelUsed})`
              : "Smart Local AI",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Network hiccup while contacting VayuBot. Please retry.",
          meta: "Fallback",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-[460px] flex-col rounded-2xl border border-white/10 bg-slate-900/60 backdrop-blur-xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white shadow-lg shadow-cyan-500/20">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">VayuBot Copilot</h3>
            <p className="text-[11px] text-slate-400">
              Context-aware AI for {aqiReport.city.name}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-medium text-cyan-300">
          <Sparkles className="h-3 w-3" />
          {language.toUpperCase()}
        </span>
      </div>

      {/* Messages */}
      <div
        className="flex-1 space-y-3 overflow-y-auto p-4"
        role="log"
        aria-live="polite"
        aria-label="VayuBot conversation messages"
      >
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex gap-2.5 ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {m.role === "assistant" && (
              <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-300">
                <Bot className="h-3.5 w-3.5" />
              </div>
            )}
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                m.role === "user"
                  ? "bg-indigo-600 text-white"
                  : "border border-white/10 bg-slate-950/75 text-slate-200"
              }`}
            >
              <div className="whitespace-pre-wrap">{m.content}</div>
              {m.meta && (
                <div className="mt-1 text-[10px] text-slate-400">{m.meta}</div>
              )}
            </div>
            {m.role === "user" && (
              <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-500/25 text-indigo-200">
                <User className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-cyan-300">
            <Bot className="h-4 w-4 animate-pulse" />
            Analyzing {aqiReport.city.name} air telemetry...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick Prompts */}
      <div className="flex gap-1.5 overflow-x-auto border-t border-white/5 px-3 py-2">
        {QUICK_PROMPTS[language].map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => handleSend(q)}
            disabled={loading}
            className="shrink-0 rounded-full border border-white/10 bg-slate-950/70 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-cyan-400/40 hover:text-cyan-200 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center gap-2 border-t border-white/10 p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask VayuBot about ${aqiReport.city.name} air...`}
          className="flex-1 rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-400/50 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500 text-slate-950 transition hover:bg-cyan-400 disabled:opacity-40"
          aria-label="Send message"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}
