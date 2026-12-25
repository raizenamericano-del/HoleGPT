"use client";

import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  Zap,
} from "lucide-react";
import { FormEvent, useState } from "react";

import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { apiRequest } from "@/lib/client-api";
import type { SessionUser } from "@/types";

const features = [
  { icon: Zap, title: "Streaming respons", text: "Jawaban muncul token demi token." },
  { icon: ShieldCheck, title: "Privasi & kontrol", text: "Auth sendiri, history tersimpan aman." },
  { icon: Sparkles, title: "Failover otomatis", text: "Provider cadangan jika satu offline." },
];

export function AuthScreen() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function switchMode(next: "login" | "register") {
    setMode(next);
    setError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiRequest<{ user: SessionUser }>(`/api/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify({ email, password, ...(mode === "register" ? { name } : {}) }),
      });
      window.location.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Tidak dapat terhubung ke server.");
      setLoading(false);
    }
  }

  return (
    <main className="auth-shell relative overflow-hidden">
      <div className="auth-grid pointer-events-none absolute inset-0" />
      <div className="absolute right-5 top-5 z-20"><ThemeToggle /></div>
      <div className="relative z-10 mx-auto grid min-h-screen max-w-7xl lg:grid-cols-[1.08fr_.92fr]">
        <section className="flex flex-col justify-between px-6 py-8 sm:px-10 lg:px-16 lg:py-12">
          <Logo />
          <div className="my-12 max-w-xl lg:my-0">
            <div className="mb-7 hidden justify-center lg:flex">
              <div className="hole-orbit"><div className="hole-core" /></div>
            </div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">Open by design</p>
            <h1 className="text-main text-4xl font-black leading-[1.08] tracking-[-0.055em] sm:text-5xl lg:text-6xl">
              AI yang terbuka.<br /><span className="text-[var(--accent)]">Tanpa kunci.</span>
            </h1>
            <p className="text-muted mt-5 max-w-md text-base leading-7">
              HoleGPT menghubungkan Anda dengan model publik melalui satu antarmuka yang rapi, cepat, dan penuh kontrol.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-3 lg:max-w-2xl">
              {features.map((feature) => (
                <div key={feature.title} className="surface rounded-xl p-3.5">
                  <feature.icon size={17} className="text-[var(--accent)]" />
                  <p className="text-main mt-3 text-xs font-bold">{feature.title}</p>
                  <p className="text-muted mt-1 text-[11px] leading-5">{feature.text}</p>
                </div>
              ))}
            </div>
          </div>
          <p className="text-muted mt-10 text-[11px] tracking-wide lg:mt-0">PUBLIC ENDPOINTS · NO AI API KEY · BUILT FOR RAILWAY</p>
        </section>

        <section className="flex items-center justify-center px-5 pb-10 pt-2 sm:px-10 lg:px-12 lg:py-12">
          <div className="surface w-full max-w-md rounded-3xl p-6 shadow-card sm:p-8">
            <div className="mb-7 flex rounded-xl bg-[var(--soft)] p-1">
              {(["login", "register"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => switchMode(item)}
                  className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-bold transition ${mode === item ? "bg-[var(--panel)] text-main shadow-sm" : "text-muted"}`}
                >
                  {item === "login" ? "Masuk" : "Daftar"}
                </button>
              ))}
            </div>
            <div>
              <h2 className="text-main text-2xl font-extrabold tracking-[-0.04em]">
                {mode === "login" ? "Selamat datang kembali" : "Buat ruang HoleGPT Anda"}
              </h2>
              <p className="text-muted mt-2 text-sm">
                {mode === "login" ? "Lanjutkan percakapan Anda dari mana saja." : "Satu akun untuk semua chat dan share link."}
              </p>
            </div>

            <form className="mt-7 space-y-4" onSubmit={submit}>
              {mode === "register" && (
                <label className="block">
                  <span className="text-main mb-1.5 block text-xs font-bold">Nama</span>
                  <span className="relative block">
                    <User size={16} className="text-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input className="input-field pl-10" value={name} onChange={(event) => setName(event.target.value)} placeholder="Nama Anda" autoComplete="name" maxLength={80} required />
                  </span>
                </label>
              )}
              <label className="block">
                <span className="text-main mb-1.5 block text-xs font-bold">Email</span>
                <span className="relative block">
                  <Mail size={16} className="text-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input className="input-field pl-10" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@email.com" autoComplete="email" required />
                </span>
              </label>
              <label className="block">
                <span className="text-main mb-1.5 block text-xs font-bold">Password</span>
                <span className="relative block">
                  <LockKeyhole size={16} className="text-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input className="input-field px-10" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "register" ? "Minimal 8 karakter" : "Password Anda"} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 8 : 1} maxLength={128} required />
                  <button type="button" className="btn-ghost absolute right-1.5 top-1/2 h-8 w-8 -translate-y-1/2" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}>
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>
              {error && <div role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 px-3.5 py-3 text-sm text-red-500 dark:text-red-300">{error}</div>}
              <button type="submit" className="btn-primary h-12 w-full" disabled={loading}>
                {loading ? <Loader2 size={18} className="animate-spin" /> : <ArrowRight size={18} />}
                {loading ? "Memproses..." : mode === "login" ? "Masuk ke HoleGPT" : "Buat akun gratis"}
              </button>
            </form>
            <div className="mt-6 flex items-start gap-2.5 rounded-xl bg-[var(--soft)] p-3.5">
              <Check size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" />
              <p className="text-muted text-[11px] leading-5">Tidak ada AI API key yang perlu disiapkan. Provider publik tetap memiliki fair-use limit dan ketersediaan yang dapat berubah.</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
