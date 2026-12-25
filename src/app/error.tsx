"use client";

import { Logo } from "@/components/Logo";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="auth-shell grid min-h-screen place-items-center p-6">
      <div className="surface max-w-md rounded-2xl p-8 text-center shadow-card">
        <Logo className="justify-center" />
        <h1 className="text-main mt-6 text-xl font-bold">Ada yang perlu di-refresh</h1>
        <p className="text-muted mt-2 text-sm">Halaman mengalami error. Coba muat ulang komponen ini.</p>
        <button type="button" className="btn-primary mt-6 h-11 w-full" onClick={reset}>Coba lagi</button>
      </div>
    </main>
  );
}
