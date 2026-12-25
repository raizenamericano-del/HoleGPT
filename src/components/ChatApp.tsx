"use client";

import {
  AlertCircle,
  Check,
  Copy,
  Menu,
  RefreshCw,
  Share2,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { ChatSidebar } from "@/components/ChatSidebar";
import { Composer } from "@/components/Composer";
import { Logo } from "@/components/Logo";
import { Markdown } from "@/components/Markdown";
import { ThemeToggle } from "@/components/ThemeToggle";
import { apiRequest, copyText } from "@/lib/client-api";
import { cn } from "@/lib/cn";
import { MODEL_PROFILES } from "@/lib/model-profiles";
import type {
  ChatDetail,
  ChatMessage,
  ChatSummary,
  ModelProfileId,
  SessionUser,
} from "@/types";

type Toast = { message: string; kind: "success" | "error" };
type StreamPayload = {
  chatId?: string;
  userMessageId?: string | null;
  regenerateMessageId?: string | null;
  text?: string;
  provider?: string;
  providerId?: string;
  messageId?: string | null;
  persisted?: boolean;
  message?: string;
  reason?: string;
};
type ClientEvent = { event: string; data: StreamPayload };

function titleFromMessage(content: string) {
  const clean = content.replace(/\s+/g, " ").trim();
  return clean.length > 48 ? `${clean.slice(0, 47)}…` : clean || "New chat";
}

function takeEvents(buffer: string): { events: ClientEvent[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const events: ClientEvent[] = [];
  let rest = normalized;
  let boundary = rest.indexOf("\n\n");
  while (boundary !== -1) {
    const block = rest.slice(0, boundary);
    rest = rest.slice(boundary + 2);
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
    }
    if (dataLines.length > 0) {
      const raw = dataLines.join("\n");
      if (raw.trim() !== "[DONE]") {
        try {
          events.push({ event, data: JSON.parse(raw) as StreamPayload });
        } catch {
          // Ignore malformed keep-alive frames; the next valid frame can still arrive.
        }
      }
    }
    boundary = rest.indexOf("\n\n");
  }
  return { events, rest };
}

export function ChatApp({ initialUser }: { initialUser: SessionUser }) {
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [activeChat, setActiveChat] = useState<ChatDetail | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [model, setModel] = useState<ModelProfileId>("auto");
  const [loadingChat, setLoadingChat] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const messagesRef = useRef<ChatMessage[]>([]);
  const activeChatRef = useRef<ChatDetail | null>(null);
  const modelRef = useRef<ModelProfileId>("auto");
  const streamingRef = useRef(false);
  const toastTimer = useRef<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const updateMessages = useCallback((updater: (current: ChatMessage[]) => ChatMessage[]) => {
    setMessages((current) => {
      const next = updater(current);
      messagesRef.current = next;
      return next;
    });
  }, []);

  const setActive = useCallback((chat: ChatDetail | null) => {
    activeChatRef.current = chat;
    setActiveChat(chat);
  }, []);

  const showToast = useCallback((message: string, kind: "success" | "error" = "success") => {
    setToast({ message, kind });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: streaming ? "smooth" : "auto" });
  }, [messages, streaming]);

  const loadChats = useCallback(async () => {
    try {
      const data = await apiRequest<{ chats: ChatSummary[] }>("/api/chats");
      setChats(data.chats);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Riwayat tidak dapat dimuat.", "error");
    }
  }, [showToast]);

  useEffect(() => {
    void loadChats();
  }, [loadChats]);

  function selectModel(value: ModelProfileId) {
    modelRef.current = value;
    setModel(value);
  }

  async function openChat(id: string) {
    if (streamingRef.current) return;
    setLoadingChat(true);
    try {
      const data = await apiRequest<{ chat: ChatDetail }>(`/api/chats/${id}`);
      setActive(data.chat);
      updateMessages(() => data.chat.messages);
      const nextModel = MODEL_PROFILES.some((profile) => profile.id === data.chat.model)
        ? data.chat.model as ModelProfileId
        : "auto";
      selectModel(nextModel);
      setSidebarOpen(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Chat tidak dapat dibuka.", "error");
    } finally {
      setLoadingChat(false);
    }
  }

  function newChat() {
    if (streamingRef.current) return;
    setActive(null);
    updateMessages(() => []);
    selectModel("auto");
    setInput("");
    setSidebarOpen(false);
  }

  async function deleteChat(id: string) {
    if (streamingRef.current) return;
    if (!window.confirm("Hapus percakapan ini secara permanen?")) return;
    try {
      await apiRequest<{ ok: boolean }>(`/api/chats/${id}`, { method: "DELETE" });
      setChats((current) => current.filter((chat) => chat.id !== id));
      if (activeChatRef.current?.id === id) newChat();
      showToast("Percakapan dihapus.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Chat gagal dihapus.", "error");
    }
  }

  async function logout() {
    try {
      await apiRequest<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/";
    }
  }

  async function ensureChat(content: string) {
    if (activeChatRef.current) return activeChatRef.current;
    const data = await apiRequest<{ chat: ChatSummary }>("/api/chats", {
      method: "POST",
      body: JSON.stringify({ title: titleFromMessage(content), model: modelRef.current }),
    });
    const chat: ChatDetail = { ...data.chat, messages: [] };
    setActive(chat);
    setChats((current) => [data.chat, ...current.filter((item) => item.id !== data.chat.id)]);
    return chat;
  }

  async function runStream({
    chatId,
    content,
    regenerateMessageId,
    tempUserMessageId,
    assistantId,
    previousMessages,
  }: {
    chatId: string;
    content: string;
    regenerateMessageId?: string;
    tempUserMessageId?: string;
    assistantId: string;
    previousMessages: ChatMessage[];
  }) {
    const controller = new AbortController();
    streamingRef.current = true;
    setStreaming(true);
    setStreamingId(assistantId);
    let receivedDone = false;
    let streamError: Error | null = null;
    let resetNotified = false;
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;

    const handleEvent = (event: ClientEvent) => {
      const { data } = event;
      if (event.event === "meta") {
        if (data.chatId && activeChatRef.current?.id === data.chatId) {
          if (activeChatRef.current) {
            setActive({ ...activeChatRef.current, updatedAt: new Date().toISOString() });
          }
        }
        if (data.userMessageId && tempUserMessageId) {
          updateMessages((current) => current.map((message) =>
            message.id === tempUserMessageId ? { ...message, id: data.userMessageId! } : message,
          ));
        }
      }
      if (event.event === "delta" && data.text) {
        updateMessages((current) => current.map((message) =>
          message.id === assistantId
            ? { ...message, content: message.content + data.text!, provider: data.providerId ?? message.provider }
            : message,
        ));
      }
      if (event.event === "reset" && event.data.reason === "failover") {
        updateMessages((current) => current.map((message) =>
          message.id === assistantId ? { ...message, content: "" } : message,
        ));
        if (!resetNotified) {
          resetNotified = true;
          showToast("Provider pertama terputus. Mencoba provider cadangan...");
        }
      }
      if (event.event === "done") {
        receivedDone = true;
        const finalId = data.messageId || assistantId;
        updateMessages((current) => current.map((message) =>
          message.id === assistantId
            ? { ...message, id: finalId, content: data.text ?? "", provider: data.provider ?? null }
            : message,
        ));
        if (data.persisted === false) {
          showToast("Respons diterima, tetapi belum tersimpan ke database.", "error");
        }
      }
      if (event.event === "error") {
        streamError = new Error(data.message || "Respons gagal diambil dari provider.");
      }
    };

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatId,
          model: modelRef.current,
          ...(regenerateMessageId ? { regenerateMessageId } : { message: content }),
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error || `Server merespons HTTP ${response.status}.`);
      }
      if (!response.body) throw new Error("Browser tidak menerima stream response.");
      reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const result = await reader.read();
        if (result.done) break;
        buffer += decoder.decode(result.value, { stream: true });
        const parsed = takeEvents(buffer);
        buffer = parsed.rest;
        for (const event of parsed.events) {
          handleEvent(event);
          if (streamError) throw streamError;
        }
      }
      buffer += decoder.decode();
      const finalEvents = takeEvents(`${buffer}\n\n`);
      for (const event of finalEvents.events) {
        handleEvent(event);
        if (streamError) throw streamError;
      }
      if (!receivedDone && !streamError) throw new Error("Stream terputus sebelum respons selesai.");
    } catch (error) {
      if (reader) {
        try {
          await reader.cancel();
        } catch {
          // The response stream may already be closed.
        }
      }
      if (regenerateMessageId) {
        updateMessages(() => previousMessages);
      } else {
        updateMessages((current) => current.filter((message) => message.id !== assistantId));
      }
      showToast(error instanceof Error ? error.message : "Respons gagal diambil.", "error");
    } finally {
      streamingRef.current = false;
      setStreaming(false);
      setStreamingId(null);
      void loadChats();
    }
  }

  async function handleSend() {
    const content = input.trim();
    if (!content || streamingRef.current) return;
    setInput("");
    try {
      let chat = await ensureChat(content);
      if (chat.title === "New chat") {
        const titled = { ...chat, title: titleFromMessage(content) };
        setActive(titled);
        chat = titled;
      }
      const tempUserMessageId = `user-${Date.now()}`;
      const assistantId = `assistant-${Date.now()}`;
      updateMessages((current) => [
        ...current,
        { id: tempUserMessageId, role: "user", content },
        { id: assistantId, role: "assistant", content: "", provider: null },
      ]);
      await runStream({
        chatId: chat.id,
        content,
        tempUserMessageId,
        assistantId,
        previousMessages: [],
      });
    } catch (error) {
      setInput(content);
      showToast(error instanceof Error ? error.message : "Pesan tidak dapat dikirim.", "error");
    }
  }

  async function regenerate(messageId: string) {
    const chat = activeChatRef.current;
    const current = messagesRef.current;
    const target = current.find((message) => message.id === messageId);
    if (!chat || !target || target.role !== "assistant" || streamingRef.current) return;
    if (current[current.length - 1]?.id !== messageId) {
      showToast("Regenerate hanya tersedia untuk jawaban terakhir.", "error");
      return;
    }
    const previous = current;
    updateMessages((currentMessages) => currentMessages.map((message) =>
      message.id === messageId ? { ...message, content: "" } : message,
    ));
    await runStream({
      chatId: chat.id,
      content: "",
      regenerateMessageId: messageId,
      assistantId: messageId,
      previousMessages: previous,
    });
  }

  async function shareChat() {
    const chat = activeChatRef.current;
    if (!chat || streamingRef.current) return;
    try {
      const data = await apiRequest<{ token: string; url: string }>(`/api/chats/${chat.id}/share`, { method: "POST" });
      const url = `${window.location.origin}/share/${data.token}`;
      await copyText(url);
      if (activeChatRef.current) {
        setActive({ ...activeChatRef.current, shareToken: data.token });
      }
      setChats((current) => current.map((item) => item.id === chat.id ? { ...item, shareToken: data.token } : item));
      showToast("Link share disalin ke clipboard.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Link share gagal dibuat.", "error");
    }
  }

  async function copyMessage(content: string) {
    try {
      await copyText(content);
      showToast("Pesan disalin.");
    } catch {
      showToast("Pesan tidak dapat disalin.", "error");
    }
  }

  const suggestions = [
    "Jelaskan quantum computing dengan analogi sederhana",
    "Buat fungsi debounce di TypeScript",
    "Tulis caption Instagram tentang kopi pagi",
    "Susun rencana belajar 7 hari yang realistis",
  ];

  return (
    <div className="chat-shell">
      <ChatSidebar
        user={initialUser}
        chats={chats}
        activeChatId={activeChat?.id}
        open={sidebarOpen}
        disabled={streaming}
        onClose={() => setSidebarOpen(false)}
        onSelect={(id) => void openChat(id)}
        onNew={newChat}
        onDelete={(id) => void deleteChat(id)}
        onLogout={() => void logout()}
      />
      <div className="flex min-h-screen flex-col lg:pl-[280px]">
        <header className="chat-header sticky top-0 z-20 flex h-[72px] items-center justify-between gap-3 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" className="btn-ghost h-10 w-10 shrink-0 lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Buka menu"><Menu size={19} /></button>
            <div className="min-w-0">
              <h1 className="text-main truncate text-sm font-bold sm:text-base">{activeChat?.title || "Percakapan baru"}</h1>
              <p className="text-muted mt-0.5 flex items-center gap-1.5 text-[10px]"><span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />3 provider publik · tanpa API key</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <select className="model-select max-w-[112px] sm:max-w-none" value={model} onChange={(event) => selectModel(event.target.value as ModelProfileId)} aria-label="Pilih model atau gaya" title="Model aktual ditentukan oleh provider publik">
              {MODEL_PROFILES.map((profile) => <option key={profile.id} value={profile.id}>{profile.label}</option>)}
            </select>
            {activeChat && (
              <button type="button" className="btn-ghost h-9 px-2.5 text-xs" onClick={() => void shareChat()} disabled={streaming} title="Bagikan chat">
                <Share2 size={16} /><span className="hidden sm:inline">Share</span>
              </button>
            )}
            <ThemeToggle className="hidden sm:inline-flex" />
          </div>
        </header>
        <main className="flex-1">
          <div className="scrollbar-thin mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
            {loadingChat ? (
              <div className="flex min-h-[50vh] items-center justify-center"><div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--accent)]" /></div>
            ) : messages.length === 0 ? (
              <div className="flex min-h-[calc(100vh-230px)] flex-col items-center justify-center py-8 text-center animate-fade-up">
                <div className="relative mb-6 grid h-20 w-20 place-items-center rounded-3xl border border-[var(--line)] bg-[var(--panel)] shadow-glow">
                  <Logo showText={false} compact className="scale-125" />
                  <span className="absolute -right-2 -top-2 h-3 w-3 rounded-full bg-[var(--accent)]" />
                </div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--accent)]">Your open AI workspace</p>
                <h2 className="text-main text-3xl font-black tracking-[-0.05em] sm:text-4xl">Apa yang bisa saya bantu?</h2>
                <p className="text-muted mt-3 max-w-md text-sm leading-6">Tulis pertanyaan, minta kode, atau mulai dari salah satu ide berikut.</p>
                <div className="mt-8 grid w-full max-w-2xl gap-2.5 sm:grid-cols-2">
                  {suggestions.map((suggestion) => (
                    <button key={suggestion} type="button" className="surface group rounded-xl p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[var(--accent)]" onClick={() => setInput(suggestion)}>
                      <Sparkles size={15} className="text-[var(--accent)]" />
                      <span className="text-main mt-2 block text-xs font-semibold leading-5">{suggestion}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                {messages.map((message, index) => {
                  const isUser = message.role === "user";
                  const isStreaming = streamingId === message.id;
                  const isLastAssistant = !isUser && index === messages.length - 1;
                  return (
                    <article key={message.id} className={cn("message-row animate-fade-up flex gap-3 py-5", isUser && "flex-row-reverse")}>
                      <div className={cn("mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[var(--line)] bg-[var(--panel)]", isUser && "bg-[var(--accent-bright)] text-[var(--accent-ink)]")}>
                        {isUser ? <span className="text-[10px] font-black">{(initialUser.name || initialUser.email).slice(0, 2).toUpperCase()}</span> : <Logo showText={false} compact className="scale-90" />}
                      </div>
                      <div className={cn("min-w-0 max-w-[88%] flex-1", isUser && "flex-none")}>
                        <div className={cn("flex items-center gap-2", isUser && "justify-end")}>
                          <span className="text-main text-xs font-bold">{isUser ? "Anda" : "HoleGPT"}</span>
                          {!isUser && message.provider && <span className="text-muted text-[10px]">via {message.provider}</span>}
                        </div>
                        <div className={cn("mt-2 rounded-2xl px-4 py-3", isUser ? "user-bubble" : "border border-[var(--line)] bg-[var(--panel)]")}>
                          {isUser ? (
                            <p className="text-main whitespace-pre-wrap text-left text-sm leading-6">{message.content}</p>
                          ) : message.content ? (
                            <Markdown content={message.content} />
                          ) : isStreaming ? (
                            <div className="flex h-7 items-center gap-1.5" aria-label="HoleGPT sedang menulis"><span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" /></div>
                          ) : (
                            <p className="text-muted text-sm">Belum ada respons.</p>
                          )}
                          {isStreaming && message.content && <div className="mt-2 flex gap-1"><span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" /></div>}
                        </div>
                      <div className={cn("message-actions mt-2 flex gap-1", isUser && "justify-end")}>
                        <button type="button" className="btn-ghost h-7 px-2 text-[10px]" onClick={() => void copyMessage(message.content)} disabled={!message.content}><Copy size={12} />Copy</button>
                        {isLastAssistant && !streaming && (
                          <button type="button" className="btn-ghost h-7 px-2 text-[10px]" onClick={() => void regenerate(message.id)}><RefreshCw size={12} />Regenerate</button>
                        )}
                      </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            <div ref={endRef} />
          </div>
        </main>
        <Composer value={input} onChange={setInput} onSend={() => void handleSend()} disabled={loadingChat} streaming={streaming} />
      </div>
      {toast && (
        <div role="status" className={cn("toast-enter fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-card", toast.kind === "error" ? "border-red-400/30 bg-red-500 text-white" : "border-[var(--line)] bg-[var(--panel)] text-main")}>
          {toast.kind === "error" ? <AlertCircle size={17} className="mt-0.5 shrink-0" /> : <Check size={17} className="mt-0.5 shrink-0 text-[var(--accent)]" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
