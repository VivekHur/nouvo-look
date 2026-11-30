"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ChatMessage = { id: string; sender: "ADMIN" | "CUSTOMER"; body: string; createdAt: string | Date };

type Labels = {
  empty: string;
  placeholder: string;
  send: string;
  sending: string;
  you: string;
  other: string;
  error: string;
  hint: string;
};

const POLL_MS = 5_000;

/**
 * Order chat. Polls for new messages every few seconds while the page is visible
 * (no real-time server needed). Used on the customer order page and in the admin.
 */
export function ChatBox({
  url,
  headers = {},
  me,
  initial,
  labels,
  locale = "en",
}: {
  url: string;
  headers?: Record<string, string>;
  me: "ADMIN" | "CUSTOMER";
  initial: ChatMessage[];
  labels: Labels;
  locale?: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(initial);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const lastAt = useRef<string | null>(initial.length ? new Date(initial[initial.length - 1].createdAt).toISOString() : null);
  const stickToBottom = useRef(true);
  // Kept in a ref so a new object on re-render doesn't restart polling.
  const headersRef = useRef(headers);
  headersRef.current = headers;

  // Access tokens expire after 15 minutes: refresh once and retry.
  const request = useCallback(
    async (input: string, init: RequestInit = {}): Promise<Response> => {
      const go = () => fetch(input, { ...init, headers: { ...headersRef.current, ...(init.headers ?? {}) } });
      let res = await go();
      if (res.status === 401 || (res.status === 404 && !headersRef.current["x-order-token"])) {
        const refreshed = await fetch("/api/v1/auth/refresh", { method: "POST" });
        if (refreshed.ok) res = await go();
      }
      return res;
    },
    [],
  );

  const merge = useCallback((incoming: ChatMessage[]) => {
    if (!incoming.length) return;
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const next = [...prev, ...incoming.filter((m) => !seen.has(m.id))];
      return next;
    });
    const newest = incoming[incoming.length - 1];
    const iso = new Date(newest.createdAt).toISOString();
    if (!lastAt.current || iso > lastAt.current) lastAt.current = iso;
  }, []);

  const poll = useCallback(async () => {
    try {
      const qs = lastAt.current ? `?since=${encodeURIComponent(lastAt.current)}` : "";
      const res = await request(`${url}${qs}`);
      if (!res.ok) return;
      const data = (await res.json()) as { messages: ChatMessage[] };
      merge(data.messages);
    } catch {
      /* offline for a moment: try again next time */
    }
  }, [url, request, merge]);

  useEffect(() => {
    poll(); // marks the conversation as read
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (!timer) timer = setInterval(poll, POLL_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        poll();
        start();
      } else stop();
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [poll]);

  useEffect(() => {
    const el = list.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await request(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error?.message ?? labels.error);
        return;
      }
      stickToBottom.current = true;
      merge([data as ChatMessage]);
      setText("");
    } catch {
      setError(labels.error);
    } finally {
      setSending(false);
    }
  }

  const time = (d: string | Date) =>
    new Date(d).toLocaleString(locale === "fr" ? "fr-FR" : "en-GB", {
      timeZone: "Indian/Mauritius",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div>
      <div
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
        className="max-h-[420px] min-h-32 space-y-3 overflow-y-auto rounded-2xl bg-blush-50 p-3 sm:p-4"
        aria-live="polite"
      >
        {messages.length === 0 && <p className="py-6 text-center text-sm text-muted">{labels.empty}</p>}
        {messages.map((m) => {
          const mine = m.sender === me;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${mine ? "rounded-br-md bg-ink text-white" : "rounded-bl-md bg-white"}`}>
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={`mt-1 text-[11px] ${mine ? "text-white/60" : "text-muted"}`}>
                  {mine ? labels.you : labels.other} · {time(m.createdAt)}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <form
        className="mt-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            maxLength={2000}
            placeholder={labels.placeholder}
            aria-label={labels.placeholder}
            className="block min-h-12 w-full resize-y rounded-2xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-ink sm:text-sm"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="shrink-0 rounded-full bg-ink px-5 py-3 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50"
          >
            {sending ? labels.sending : labels.send}
          </button>
        </div>
        <p className="mt-1 hidden text-xs text-muted sm:block">{labels.hint}</p>
        {error && (
          <p role="alert" className="mt-2 text-sm text-rose-700">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
