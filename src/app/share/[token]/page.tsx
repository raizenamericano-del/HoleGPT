import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, CalendarDays, MessageSquareText } from "lucide-react";

import { Logo } from "@/components/Logo";
import { Markdown } from "@/components/Markdown";
import { ThemeToggle } from "@/components/ThemeToggle";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export default async function SharedChatPage({ params }: Props) {
  const { token } = await params;
  const chat = await prisma.chat.findUnique({
    where: { shareToken: token },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      user: { select: { name: true } },
    },
  });
  if (!chat) notFound();

  return (
    <main className="chat-shell min-h-screen">
      <header className="chat-header sticky top-0 z-20 flex h-[72px] items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="HoleGPT home"><Logo /></Link>
        <div className="flex items-center gap-2">
          <span className="text-muted hidden text-xs sm:inline">Shared conversation</span>
          <ThemeToggle />
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="surface rounded-3xl p-6 shadow-card sm:p-8">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--accent)]"><MessageSquareText size={14} /> HoleGPT shared chat</div>
          <h1 className="text-main mt-4 text-2xl font-black tracking-[-0.045em] sm:text-3xl">{chat.title}</h1>
          <div className="text-muted mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <span>oleh {chat.user.name || "Hole user"}</span>
            <span className="flex items-center gap-1.5"><CalendarDays size={13} />{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(chat.createdAt)}</span>
            <span>{chat.messages.length} pesan</span>
          </div>
        </div>

        <div className="mt-8 space-y-5">
          {chat.messages.map((message) => {
            const isUser = message.role === "user";
            return (
              <article key={message.id} className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
                <div className={`mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[var(--line)] bg-[var(--panel)] ${isUser ? "bg-[var(--accent-bright)] text-[var(--accent-ink)]" : ""}`}>
                  {isUser ? <span className="text-[10px] font-black">YOU</span> : <Logo showText={false} compact className="scale-90" />}
                </div>
                <div className={`min-w-0 max-w-[88%] flex-1 ${isUser ? "flex-none" : ""}`}>
                  <p className="text-main text-xs font-bold">{isUser ? "Anda" : "HoleGPT"}</p>
                  <div className={`mt-2 rounded-2xl px-4 py-3 ${isUser ? "user-bubble" : "border border-[var(--line)] bg-[var(--panel)]"}`}>
                    {isUser ? <p className="text-main whitespace-pre-wrap text-left text-sm leading-6">{message.content}</p> : <Markdown content={message.content} />}
                  </div>
                  {message.provider && <p className="text-muted mt-1.5 text-[10px]">via {message.provider}</p>}
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5 sm:flex-row">
          <div>
            <p className="text-main text-sm font-bold">Punya pertanyaan serupa?</p>
            <p className="text-muted mt-1 text-xs">Mulai percakapan baru di HoleGPT.</p>
          </div>
          <Link href="/" className="btn-primary h-10 px-4 text-xs">Buka HoleGPT <ArrowUpRight size={15} /></Link>
        </div>
      </div>
    </main>
  );
}
