# HoleGPT

HoleGPT adalah aplikasi AI chat full-stack yang dapat dijalankan tanpa AI API key. Aplikasi ini menggunakan endpoint publik yang memang menyediakan akses anonymous, adapter multi-provider dengan failover otomatis, streaming SSE, autentikasi user, PostgreSQL, dan share link read-only.

> **Catatan provider:** endpoint publik bukan layanan dengan SLA. Kuota per IP, model, dan ketersediaannya dapat berubah sewaktu-waktu. HoleGPT tidak melewati autentikasi, CAPTCHA, rate limit, atau safety filter provider. Jangan kirim password, API key, data pribadi orang lain, atau materi rahasia ke provider publik. Untuk deployment komersial dengan kebutuhan uptime tinggi, gunakan provider resmi dengan kredensial sendiri.

## Fitur

- Next.js App Router + TypeScript + Tailwind CSS.
- Register/login/logout dengan password hash bcrypt dan session JWT di HTTP-only cookie.
- Prisma + PostgreSQL untuk user, chat, dan message.
- Streaming response dari provider ke browser melalui SSE.
- Failover otomatis ke provider berikutnya, termasuk reset stream jika provider terputus setelah mengirim sebagian teks.
- Tiga profil generation: Auto, Fast, dan Creative. Model aktual ditentukan oleh provider yang menjawab.
- Sidebar history, pencarian chat, hapus chat, model selector, regenerate, copy message/code, dan share chat.
- Markdown + GFM + syntax highlighting.
- Dark/light mode dan layout mobile responsive.
- Validasi zod, ownership check, rate limiting, timeout provider, dan error handling.
- `railway.json`, `Procfile`, `.env.example`, dan panduan deploy lengkap.

## Stack

| Bagian | Teknologi |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Backend | Next.js Route Handlers |
| Database | PostgreSQL + Prisma ORM |
| Auth | bcryptjs + jose JWT + HTTP-only cookie |
| Streaming | Fetch API, Web ReadableStream, SSE |
| Deployment | Railway (Nixpacks), GitHub |

## Provider publik yang digunakan

Provider diurutkan berdasarkan profil. Auto memakai Vireonix terlebih dahulu, Fast memakai APIAIFree, dan Creative memakai Pollinations Classic. Jika provider gagal atau mengembalikan stream kosong, aplikasi mencoba provider berikutnya.

| Provider | Endpoint | Model yang dikirim |
| --- | --- | --- |
| Vireonix | `https://vireonix.ai/v1/chat/completions` | `auto` |
| APIAIFree | `https://api.apiaifree.com/v1/chat/completions` | `free-ai` |
| Pollinations Classic | `https://text.pollinations.ai/v1/chat/completions` | `openai-fast` |

Tidak ada header `Authorization` atau AI API key yang dikirim. Endpoint dan model dapat berubah mengikuti dokumentasi provider; lihat [Vireonix](https://vireonix.ai/), [APIAIFree](https://apiaifree.com/), dan [Pollinations Classic API](https://github.com/pollinations/pollinations/blob/master/APIDOCS.md).

## Menjalankan secara lokal

### 1. Siapkan PostgreSQL

Buat database kosong bernama `holegpt`. Contoh connection string lokal:

```text
postgresql://postgres:postgres@localhost:5432/holegpt?schema=public
```

### 2. Siapkan environment

```bash
cd holegpt
cp .env.example .env
```

Isi `DATABASE_URL`. Ganti juga `SESSION_SECRET` dengan nilai acak baru:

```bash
openssl rand -hex 32
```

`SESSION_SECRET` adalah secret aplikasi sendiri, bukan AI API key. Minimal 32 karakter dan jangan pernah commit secret production.

### 3. Install dan migrasi schema

```bash
npm install
npx prisma db push
```

### 4. Jalankan development server

```bash
npm run dev
```

Buka `http://localhost:3000`, buat akun, lalu kirim pesan pertama. Server development sudah bind ke `0.0.0.0`.

### Scripts yang tersedia

```bash
npm run dev         # development server
npm run build       # Prisma generate + production build
npm start           # production server di 0.0.0.0
npm run typecheck   # TypeScript strict check
npm run db:push     # sinkronkan schema Prisma ke PostgreSQL
npm run db:studio   # Prisma Studio
```

## Environment variables

| Variable | Wajib | Keterangan |
| --- | --- | --- |
| `DATABASE_URL` | Ya | Connection string PostgreSQL Railway/lokal |
| `SESSION_SECRET` | Ya | Secret JWT aplikasi, minimal 32 karakter |
| `NODE_ENV` | Ya di production | Gunakan `production` di Railway |
| `PORT` | Opsional | Railway biasanya menyediakannya secara otomatis |

Tidak ada environment variable untuk AI provider.

## API

| Method | Route | Fungsi |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Register dan membuat session |
| `POST` | `/api/auth/login` | Login dan membuat session |
| `POST` | `/api/auth/logout` | Menghapus session cookie |
| `GET` | `/api/auth/me` | Membaca user session |
| `GET` | `/api/chats` | List chat milik user |
| `POST` | `/api/chats` | Membuat chat |
| `GET` | `/api/chats/:id` | Detail chat dan messages |
| `PATCH` | `/api/chats/:id` | Ubah title/model |
| `DELETE` | `/api/chats/:id` | Hapus chat |
| `POST` | `/api/chats/:id/share` | Buat/mengembalikan share token |
| `DELETE` | `/api/chats/:id/share` | Revoke share link |
| `POST` | `/api/chat` | Generate dan stream response |
| `GET` | `/api/health` | Health database dan katalog provider |
| `GET` | `/share/:token` | Halaman chat publik read-only |

Body `/api/chat` untuk pesan baru:

```json
{
  "chatId": "chat_id",
  "message": "Halo HoleGPT",
  "model": "auto"
}
```

Body untuk regenerate:

```json
{
  "chatId": "chat_id",
  "regenerateMessageId": "assistant_message_id",
  "model": "auto"
}
```

Stream dari server menggunakan event `meta`, `delta`, `reset`, `done`, dan `error`. Event `reset` memberi tahu browser untuk membersihkan attempt provider yang gagal sebelum provider cadangan mulai menulis.

## Push ke GitHub

Buat repository kosong di GitHub tanpa README/`.gitignore`/license agar tidak konflik, lalu jalankan dari folder project:

```bash
git init -b main
git add .
git commit -m "Build HoleGPT full-stack app"
git remote add origin https://github.com/USERNAME/holegpt.git
git push -u origin main
```

Ganti `USERNAME` dengan username GitHub Anda. `.env` dan secret lokal sudah di-ignore oleh `.gitignore`.

## Deploy ke Railway

### 1. Buat PostgreSQL

1. Buka Railway dashboard dan buat project.
2. Tambahkan service **PostgreSQL**.
3. Buka service PostgreSQL, pilih tab **Connect/Variables**, lalu salin connection string internal Railway ke `DATABASE_URL` aplikasi.

### 2. Deploy repository

1. Pilih **New → GitHub Repo** dan pilih repository `holegpt`.
2. Pada service aplikasi, buka **Variables**.
3. Tambahkan:

```text
DATABASE_URL=<connection-string-dari-service-postgresql>
SESSION_SECRET=<hasil-openssl-rand-hex-32>
NODE_ENV=production
```

4. Deploy. `railway.json` menjalankan `npm run build` saat build dan `npx prisma db push && npm start` saat start. Karena Prisma CLI ada di `dependencies`, perintah runtime tetap tersedia.

### 3. Verifikasi

Buka `/api/health`. Response yang sehat memiliki `ok: true` dan `database: "connected"`. Kemudian buat akun, kirim pesan, reload halaman untuk memeriksa history, dan buat share link.

Railway free tier memiliki batasan usage dan dapat tidur saat tidak aktif. Provider publik juga menerapkan fair-use limit; failover membantu availability tetapi tidak menjamin setiap request berhasil.

## Struktur project

```text
holegpt/
├── prisma/schema.prisma
├── public/favicon.svg
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   ├── chat/route.ts
│   │   │   ├── chats/
│   │   │   └── health/route.ts
│   │   ├── share/[token]/page.tsx
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   ├── lib/
│   └── types/
├── .env.example
├── .gitignore
├── Procfile
├── package.json
├── railway.json
├── next.config.mjs
├── tailwind.config.ts
└── README.md
```

## Troubleshooting

- **401 pada API:** pastikan register/login berhasil dan cookie tidak diblokir browser.
- **Database unavailable:** periksa `DATABASE_URL`, jaringan PostgreSQL Railway, dan jalankan `npx prisma db push`.
- **429 dari provider:** tunggu sesuai `Retry-After`; aplikasi akan mencoba provider lain. Jangan bypass limit.
- **Semua provider gagal:** periksa `/api/health`, log deploy, dan status masing-masing provider.
- **Cookie tidak tersimpan di production lokal:** gunakan HTTPS atau jalankan dengan `NODE_ENV=development` untuk testing lokal HTTP.
