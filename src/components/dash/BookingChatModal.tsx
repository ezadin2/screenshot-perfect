import React, { useState, useEffect, useRef } from "react";
import { api } from "@/lib/api-client";
import { useI18n } from "@/lib/i18n";
import { toast } from "sonner";
import { ago, btn } from "./parts";

export type ChatViewer = "owner" | "renter" | "admin";

export interface BookingChatModalProps {
  bookingId: string;
  listingTitle?: string;
  onClose: () => void;
  currentUserId?: string;
  /** @deprecated use viewer */
  isOwner?: boolean;
  viewer?: ChatViewer;
}

const ROLE_STYLE: Record<string, string> = {
  owner: "border border-primary/20 bg-primary/10 text-primary",
  renter: "border border-accent/25 bg-accent-soft text-accent",
  admin: "border border-border bg-muted text-muted-foreground",
};

export function BookingChatModal({
  bookingId,
  listingTitle,
  onClose,
  currentUserId,
  isOwner,
  viewer: viewerProp,
}: BookingChatModalProps) {
  const { tr } = useI18n();
  const viewer: ChatViewer = viewerProp ?? (isOwner ? "owner" : "renter");
  const resolvedTitle = listingTitle ?? tr("Rental Handover & Logistics", "የኪራይ ርክክብ እና ሎጂስቲክስ");
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const errorShown = useRef(false);

  useEffect(() => {
    let alive = true;
    const fetchMessages = async () => {
      try {
        const data = await api.getBookingMessages(bookingId);
        if (alive) {
          setMessages(Array.isArray(data) ? data : []);
          errorShown.current = false;
        }
      } catch (err: any) {
        if (alive && !errorShown.current) {
          toast.error(err?.message || tr("Couldn't load messages", "መልዕክቶችን መጫን አልተቻለም"));
          errorShown.current = true;
        }
      } finally {
        if (alive) setLoading(false);
      }
    };
    void fetchMessages();
    const interval = setInterval(() => void fetchMessages(), 5000);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [bookingId, tr]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (viewer !== "admin") inputRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, viewer]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const sent = await api.sendBookingMessage(bookingId, body);
      setMessages((prev) => [...prev, sent]);
      setText("");
      if (sent?.has_masked_pii) {
        toast.info(tr("Phone/email details were masked for your safety.", "ለደህንነትዎ ሲባል የስልክ እና የኢሜይል መረጃዎች ተደብቀዋል።"));
      }
    } catch (err: any) {
      toast.error(err?.message || tr("Couldn't send message", "መልዕክቱን መላክ አልተቻለም"));
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void send();
  };
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  const isMine = (m: any) => {
    if (currentUserId && m.sender_id) return m.sender_id === currentUserId;
    if (viewer === "admin") return m.sender_role === "admin";
    return m.sender_role === viewer;
  };

  const roleName = (role: string) => {
    if (role === "owner") return tr("Owner", "ባለቤት");
    if (role === "renter") return tr("Renter", "ተከራይ");
    if (role === "admin") return tr("Admin", "አስተዳዳሪ");
    return role;
  };

  const subtitle =
    viewer === "admin"
      ? tr("Monitoring owner and renter conversation", "የባለቤት እና የተከራይ ውይይት ክትትል")
      : viewer === "owner"
        ? tr("Coordinate handover with your renter", "ከተከራይዎ ጋር ርክክብን ያቀናጁ")
        : tr("Coordinate handover with the owner", "ከባለቤቱ ጋር ርክክብን ያቀናጁ");

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${tr("Chat", "ውይይት")}: ${resolvedTitle}`}
    >
      <div className="flex h-dvh w-full min-w-0 flex-col overflow-hidden bg-card shadow-lift sm:h-[min(640px,calc(100dvh-2rem))] sm:max-w-xl sm:rounded-2xl sm:border sm:border-border">
        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-accent uppercase">
              {tr("Handover chat", "የርክክብ ውይይት")}
            </p>
            <h3 className="mt-0.5 truncate font-display text-sm font-bold leading-tight text-foreground sm:text-base">
              {resolvedTitle}
            </h3>
            <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={tr("Close chat", "ውይይቱን ዝጋ")} className={btn}>
            {tr("Close", "ዝጋ")}
          </button>
        </div>

        <div className="shrink-0 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2.5 text-xs leading-snug text-amber-900 dark:text-amber-200 sm:px-5">
          <span className="font-semibold">{tr("Privacy protection:", "የግላዊነት ጥበቃ:")}</span>{" "}
          {tr(
            "Keep all coordination inside FaydaRent. Phone numbers and emails are masked automatically.",
            "ሁሉንም ግንኙነቶች በፋይዳሬንት ውስጥ ያድርጉ። ስልክ ቁጥሮች እና ኢሜይሎች በራስ-ሰር ይደበቃሉ።",
          )}
        </div>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-muted/25 px-4 py-4 sm:px-5">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              {tr("Loading conversation...", "ውይይቱ በመጫን ላይ...")}
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 p-6 text-center text-muted-foreground">
              <p className="font-display text-sm font-semibold text-foreground">{tr("No messages yet", "ገና ምንም መልዕክት የለም")}</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed">
                {viewer === "admin"
                  ? tr("The owner and renter have not exchanged messages yet.", "ባለቤቱ እና ተከራዩ ገና መልዕክት አልተለዋወጡም።")
                  : tr(
                      "Coordinate check-in time, meeting point, and key or asset handover here.",
                      "የመረከቢያ ሰዓት፣ የመገናኛ ቦታ እና የቁልፍ ወይም የንብረት ርክክብን እዚህ ያቀናጁ።",
                    )}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {messages.map((m) => {
                const mine = isMine(m);
                const role = String(m.sender_role || "user");
                return (
                  <li key={m.id} className={`flex min-w-0 flex-col ${mine ? "items-end" : "items-start"}`}>
                    <div className="mb-1 flex items-center gap-2 px-1 text-[11px] text-muted-foreground">
                      <span className={`rounded-md px-2 py-0.5 font-semibold capitalize ${ROLE_STYLE[role] ?? ROLE_STYLE["admin"]}`}>
                        {mine ? tr("You", "እርስዎ") : roleName(role)}
                      </span>
                      <span className="font-mono">{ago(m.created_at)}</span>
                    </div>
                    <div
                      className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed [overflow-wrap:anywhere] sm:max-w-[75%] ${
                        mine
                          ? "rounded-br-sm bg-primary text-primary-foreground"
                          : "rounded-bl-sm border border-border bg-card text-foreground shadow-xs"
                      }`}
                    >
                      {m.message}
                    </div>
                    {m.has_masked_pii && (
                      <span className="mt-1 px-1 text-[11px] text-amber-700 dark:text-amber-400">
                        {tr("Contact details hidden for safety", "ለደህንነት ሲባል የግንኙነት ዝርዝሮች ተደብቀዋል")}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex shrink-0 items-end gap-2 border-t border-border bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4"
        >
          <textarea
            ref={inputRef}
            rows={1}
            placeholder={
              viewer === "admin" ? tr("Send a message as admin...", "እንደ አስተዳዳሪ መልዕክት ይላኩ...") : tr("Write a message...", "መልዕክት ይጻፉ...")
            }
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            className="max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground outline-hidden focus:border-accent sm:text-sm"
            maxLength={1000}
            aria-label={tr("Message", "መልዕክት")}
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            aria-label={tr("Send message", "መልዕክት ላክ")}
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-accent px-4 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-95 disabled:opacity-40"
          >
            {sending ? tr("Sending...", "በመላክ ላይ...") : tr("Send", "ላክ")}
          </button>
        </form>
      </div>
    </div>
  );
}
