"use client";

import { LogOut, MessageSquarePlus, Search, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/cn";
import type { ChatSummary, SessionUser } from "@/types";

type Props = {
  user: SessionUser;
  chats: ChatSummary[];
  activeChatId?: string;
  open: boolean;
  disabled?: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onLogout: () => void;
};

export function ChatSidebar({
  user,
  chats,
  activeChatId,
  open,
  disabled,
  onClose,
  onSelect,
  onNew,
  onDelete,
  onLogout,
}: Props) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(
    () => chats.filter((chat) => chat.title.toLowerCase().includes(query.trim().toLowerCase())),
    [chats, query],
  );
  const initials = (user.name || user.email).slice(0, 2).toUpperCase();

  return (
    <>
      {open && <button type="button" aria-label="Tutup sidebar" className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm lg:hidden" onClick={onClose} />}
      <aside className={cn(
        "sidebar-surface fixed inset-y-0 left-0 z-40 flex w-[280px] flex-col transition-transform duration-200 lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )}>
        <div className="flex h-[72px] items-center justify-between px-5">
          <Logo />
          <button type="button" className="btn-ghost h-9 w-9 lg:hidden" onClick={onClose} aria-label="Tutup menu"><X size={18} /></button>
        </div>
        <div className="px-3">
          <button type="button" className="btn-primary h-11 w-full px-4 text-sm" onClick={onNew} disabled={disabled}>
            <MessageSquarePlus size={17} /> Chat baru
          </button>
        </div>
        <div className="relative mx-5 mt-4">
          <Search size={15} className="text-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} className="input-field h-10 py-0 pl-9 text-xs" placeholder="Cari percakapan..." aria-label="Cari percakapan" />
        </div>
        <div className="scrollbar-thin mt-5 flex-1 overflow-y-auto px-3 pb-4">
          <p className="text-muted px-2 pb-2 text-[10px] font-bold uppercase tracking-[0.16em]">Riwayat</p>
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-muted text-xs">{query ? "Tidak ada chat yang cocok." : "Belum ada percakapan."}</p>
            </div>
          ) : (
            <div className="space-y-1">
              {filtered.map((chat) => (
                <div key={chat.id} className={cn("group flex items-center rounded-xl border transition", activeChatId === chat.id ? "border-[var(--line)] bg-[var(--panel)]" : "border-transparent hover:bg-[var(--panel)]")}>
                  <button type="button" className="min-w-0 flex-1 px-3 py-3 text-left" onClick={() => onSelect(chat.id)} disabled={disabled}>
                    <span className="text-main block truncate text-xs font-semibold">{chat.title}</span>
                    <span className="text-muted mt-1 block text-[10px]">{chat._count?.messages ?? 0} pesan · {chat.model}</span>
                  </button>
                  <button type="button" className="btn-ghost mr-1 h-8 w-8 shrink-0 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100" onClick={() => onDelete(chat.id)} disabled={disabled} aria-label={`Hapus ${chat.title}`} title="Hapus chat">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="border-line border-t p-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--accent-bright)] text-xs font-black text-[var(--accent-ink)]">{initials}</div>
            <div className="min-w-0 flex-1">
              <p className="text-main truncate text-xs font-bold">{user.name || "Hole user"}</p>
              <p className="text-muted truncate text-[10px]">{user.email}</p>
            </div>
            <ThemeToggle className="h-8 w-8" />
            <button type="button" className="btn-ghost h-8 w-8" onClick={onLogout} aria-label="Keluar" title="Keluar"><LogOut size={15} /></button>
          </div>
        </div>
      </aside>
    </>
  );
}
