import { cn } from "@/lib/cn";

export function Logo({
  className,
  showText = true,
  compact = false,
}: {
  className?: string;
  showText?: boolean;
  compact?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "relative grid shrink-0 place-items-center rounded-xl bg-[#0b0e13] shadow-glow",
          compact ? "h-8 w-8" : "h-10 w-10",
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 40 40" className={compact ? "h-6 w-6" : "h-7 w-7"} fill="none">
          <circle cx="20" cy="20" r="12" stroke="#c8f56a" strokeWidth="4" />
          <circle cx="20" cy="20" r="4" fill="#c8f56a" />
          <path d="M20 3v5M20 32v5M3 20h5M32 20h5" stroke="#c8f56a" strokeWidth="2" strokeLinecap="round" opacity=".65" />
        </svg>
      </span>
      {showText && (
        <span className="text-main text-lg font-extrabold tracking-[-0.04em]">
          Hole<span className="text-[var(--accent)]">GPT</span>
        </span>
      )}
    </span>
  );
}
