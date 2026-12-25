"use client";

import { ArrowUp, Loader2, Sparkles } from "lucide-react";
import { KeyboardEvent, useEffect, useRef } from "react";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  disabled?: boolean;
  streaming?: boolean;
};

export function Composer({ value, onChange, onSend, disabled, streaming }: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 220)}px`;
  }, [value]);

  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (value.trim() && !disabled && !streaming) onSend();
    }
  }

  return (
    <div className="composer-wrap px-3 pb-3 pt-2 sm:px-6 sm:pb-5">
      <div className="mx-auto max-w-3xl">
        <div className="composer p-2.5 sm:p-3">
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={keyDown}
            disabled={disabled}
            placeholder="Tanyakan sesuatu kepada HoleGPT..."
            aria-label="Tulis pesan"
            className="block max-h-[220px] min-h-[44px] w-full px-2 py-2 text-sm leading-6"
          />
          <div className="flex items-center justify-between gap-3 px-1 pb-0.5 pt-1">
            <span className="text-muted hidden items-center gap-1.5 text-[10px] sm:flex"><Sparkles size={12} className="text-[var(--accent)]" /> Markdown & code didukung</span>
            <span className="text-muted text-[10px] sm:hidden">Enter untuk kirim</span>
            <button
              type="button"
              className="btn-primary h-9 w-9 shrink-0 rounded-xl"
              onClick={onSend}
              disabled={disabled || streaming || !value.trim()}
              aria-label={streaming ? "Sedang mengirim" : "Kirim pesan"}
              title={streaming ? "Sedang mengirim" : "Kirim pesan"}
            >
              {streaming ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={18} strokeWidth={2.5} />}
            </button>
          </div>
        </div>
        <p className="text-muted mt-2 text-center text-[10px]">Enter untuk kirim · Shift + Enter untuk baris baru · Provider publik dapat berubah</p>
      </div>
    </div>
  );
}
