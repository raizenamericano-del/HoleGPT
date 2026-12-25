import Link from "next/link";

import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="auth-shell grid min-h-screen place-items-center p-6">
      <div className="surface max-w-md rounded-2xl p-8 text-center shadow-card">
        <Logo className="justify-center" />
        <p className="mt-8 text-5xl font-black text-[var(--accent)]">404</p>
        <h1 className="text-main mt-2 text-xl font-bold">Halaman tidak ditemukan</h1>
        <p className="text-muted mt-2 text-sm">Link mungkin sudah kedaluwarsa atau chat tidak tersedia.</p>
        <Link href="/" className="btn-primary mt-6 h-11 px-5">Kembali ke HoleGPT</Link>
      </div>
    </main>
  );
}
