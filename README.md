# REVA CLINIC

**Smart Clinic Management System** — Sistem manajemen klinik terintegrasi berbasis **Next.js (TypeScript)** dan **Supabase (PostgreSQL, Auth, Storage, Realtime, Edge Functions)**.

---

## Fitur Utama

1. **Registrasi Pasien** — Pendaftaran mandiri & lewat resepsionis dengan nomor rekam medis otomatis (`RM-YYMM-00001`).
2. **Antrean Digital Real-time** — Nomor antrean per poli (`A-001`, dst.), panggil berikutnya (`call_next_queue`), layar TV ruang tunggu (`/display`) dengan pengumuman suara, update otomatis via **Supabase Realtime**.
3. **Booking Kunjungan** — Reservasi online tervalidasi jadwal praktik & kuota dokter, serta fitur **Check-in** otomatis menjadi nomor antrean.
4. **Manajemen Dokter & Poli** — Pengelolaan data poli, dokter, spesialisasi, dan nomor STR.
5. **Jadwal Praktik** — Pengaturan jadwal mingguan dokter beserta kuota pasien per sesi.
6. **Kunjungan Pasien (EMR Ringkas)** — Pencatatan tanda vital, keluhan, diagnosa, tindakan, resep, dan lampiran file medis (disimpan privat di **Supabase Storage** bucket `medical-files`).
7. **Notifikasi** — Notifikasi real-time status booking, panggilan antrean, selesai pemeriksaan, serta broadcast pengumuman via Edge Function.
8. **Dashboard & Statistik** — Ringkasan operasional harian, tren kunjungan, distribusi status, dan perbandingan poli menggunakan **Recharts**.
9. **Laporan** — Rekap kunjungan berdasarkan tanggal/poli/dokter dengan export **CSV** dan **Cetak**.
10. **REST API (`/api/v1`)** — Endpoint terautentikasi (cookie session atau `Authorization: Bearer <token>`) untuk integrasi pihak ketiga.
11. **Multi-Role & Authentication** — 4 role (`admin`, `receptionist`, `doctor`, `patient`) dilindungi **Supabase Auth**, **Middleware**, dan **PostgreSQL Row Level Security (RLS)**.
12. **Activity Log** — Audit trail otomatis via trigger PostgreSQL untuk setiap `INSERT`, `UPDATE`, `DELETE`, serta event login/logout/export.

---

## Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| Bahasa Utama | TypeScript, SQL, HTML + CSS |
| Frontend & API | Next.js 15 (App Router), React 19, Tailwind CSS v4, shadcn/ui, Lucide Icons |
| Form & Validasi | React Hook Form, Zod |
| State & Grafik | TanStack Query v5, Recharts |
| Backend & Database | Supabase (PostgreSQL, Auth, Storage, Realtime, Edge Functions / Deno) |

---

## Struktur Folder

```text
├── src/
│   ├── app/
│   │   ├── (auth)/          # Login & registrasi pasien
│   │   ├── auth/confirm/    # Callback konfirmasi email Supabase
│   │   ├── api/v1/          # REST API endpoints
│   │   ├── dashboard/       # Halaman fitur (queues, bookings, patients, visits, dll.)
│   │   ├── display/         # Layar antrean publik (TV ruang tunggu)
│   │   └── page.tsx         # Landing page
│   ├── components/          # Komponen UI (shadcn/ui), chart, shell, guards
│   ├── hooks/               # Custom hooks (useRealtime, usePolis, useDoctors, useDebounce)
│   ├── lib/                 # Helper Supabase, Zod validations, API utils, constants
│   └── types/               # Definisi TypeScript
└── supabase/
    ├── config.toml          # Konfigurasi Supabase CLI
    ├── seed.sql             # Data awal poli, dokter, dan jadwal praktik
    ├── migrations/          # SQL schema, functions/triggers, RLS, views, storage/realtime
    └── functions/           # Edge Functions (admin-create-user, send-notification, daily-report)
```

---

## Panduan Setup

### 1. Prasyarat
- Node.js 20+ dan npm
- Akun/project [Supabase](https://supabase.com) (atau Supabase CLI)

### 2. Instalasi Dependensi & Environment
```bash
npm install
cp .env.example .env.local
```
Isi `.env.local` dengan URL dan Anon Key dari **Supabase Dashboard → Project Settings → API**:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. Setup Database Supabase
Jalankan file migrasi di `supabase/migrations/` secara berurutan (lewat Supabase CLI atau SQL Editor):
1. `20261202000001_schema.sql`
2. `20261202000002_functions_triggers.sql`
3. `20261202000003_rls_policies.sql`
4. `20261202000004_views.sql`
5. `20261202000005_storage_realtime.sql`
6. `supabase/seed.sql` (opsional, untuk data awal poli, dokter, dan jadwal)

Atau via Supabase CLI:
```bash
npx supabase link --project-ref <project-ref>
npm run db:push
```

### 4. Deploy Edge Functions
```bash
npx supabase secrets set CRON_SECRET=rahasia-cron-anda
npm run functions:deploy
```

### 5. Buat Akun Admin Pertama
1. Jalankan `npm run dev` lalu buka `http://localhost:3000/register` untuk mendaftar akun pertama.
2. Jalankan query berikut di **Supabase SQL Editor** untuk mempromosikan akun tersebut menjadi `admin`:
```sql
update public.profiles set role = 'admin' where email = 'email-anda@example.com';
delete from public.patients where profile_id = (select id from public.profiles where email = 'email-anda@example.com');
```
Setelah itu, Anda dapat membuat akun staf (`receptionist`, `doctor`, `admin`) langsung dari menu **Pengguna** di dashboard.

---

## Ringkasan Endpoint REST API (`/api/v1`)

Autentikasi menggunakan session cookie atau header `Authorization: Bearer <supabase_access_token>`.

| Endpoint | Method | Keterangan |
| :--- | :--- | :--- |
| `/api/v1/health` | `GET` | Health check API |
| `/api/v1/polis` | `GET`, `POST` | Daftar / tambah poli (`admin`) |
| `/api/v1/polis/:id` | `PATCH`, `DELETE` | Ubah / hapus poli (`admin`) |
| `/api/v1/doctors` | `GET`, `POST` | Daftar / tambah dokter (`admin`) |
| `/api/v1/doctors/:id` | `PATCH`, `DELETE` | Ubah / hapus dokter (`admin`) |
| `/api/v1/schedules` | `GET`, `POST` | Daftar / tambah jadwal (`admin`) |
| `/api/v1/schedules/:id` | `PATCH`, `DELETE` | Ubah / hapus jadwal (`admin`) |
| `/api/v1/patients` | `GET`, `POST` | Cari pasien (`staff`), registrasi pasien |
| `/api/v1/patients/:id` | `GET`, `PATCH`, `DELETE` | Detail / ubah / hapus pasien |
| `/api/v1/queues` | `GET`, `POST` | Papan antrean / ambil antrean |
| `/api/v1/queues/:id` | `PATCH` | Ubah status antrean (`staff`) |
| `/api/v1/queues/call-next` | `POST` | Panggil antrean berikutnya (`staff`) |
| `/api/v1/bookings` | `GET`, `POST` | Daftar / buat booking |
| `/api/v1/bookings/:id` | `PATCH`, `DELETE` | Ubah status / hapus booking |
| `/api/v1/bookings/:id/check-in` | `POST` | Check-in booking menjadi antrean |
| `/api/v1/visits` | `GET`, `POST` | Daftar / buat kunjungan |
| `/api/v1/visits/:id` | `GET`, `PATCH` | Detail / perbarui pemeriksaan (`admin`, `doctor`) |
| `/api/v1/notifications` | `GET`, `PATCH` | Daftar / tandai notifikasi dibaca |
| `/api/v1/stats` | `GET` | Ringkasan dashboard & statistik (`staff`) |
| `/api/v1/activity-logs` | `GET` | Riwayat aktivitas sistem (`admin`) |

---

## Push ke GitHub (`reva-clinic`)

```bash
git remote add origin https://github.com/<username>/reva-clinic.git
git branch -M main
git push -u origin main
```
