# Konserku

Platform pemesanan tiket konser berbasis Next.js App Router, Express/TypeScript, MySQL, dan Midtrans. Frontend dan backend berada di workspace berbeda; backend tetap satu aplikasi **Modular Monolith**, dengan modul domain Auth, Events, Orders, Tickets, dan Admin. Implementasi mencakup katalog konser, login/refresh session, pemesanan dan pembayaran, webhook Midtrans, e-ticket QR, check-in petugas, serta dashboard per peran.

## Stack

- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS 4, komponen bergaya shadcn/ui, Motion, Lucide React.
- **Backend:** Node.js, Express 5, TypeScript, REST API, Modular Monolith.
- **Data:** MySQL 8 dengan migration SQL berversi dan transaksi untuk reservasi tiket. Redis belum diperlukan: MySQL menjadi sumber kebenaran untuk stok dan transaksi.
- **Security:** JWT access token berumur pendek, refresh token acak yang disimpan dalam bentuk hash dan dirotasi, bcrypt, RBAC berbasis permission, cookie httpOnly, origin checks, dan verifikasi signature Midtrans.
- **Tooling:** ESLint, Prettier, Postman collection.

## Persyaratan

- Node.js 20.9+
- MySQL 8+
- Akun Midtrans (Sandbox untuk pengembangan)

## Menjalankan secara lokal

1. Salin `.env.example` menjadi `.env`, lalu isi kredensial MySQL, rahasia JWT acak minimal 32 karakter, URL web/API, dan Midtrans Sandbox keys.
2. Buat database MySQL `konserku` (misalnya lewat phpMyAdmin atau `CREATE DATABASE konserku CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`).
3. Instal dependency dari root proyek: `npm.cmd install`.
4. Jalankan migration: `npm.cmd run migrate -w @konserku/backend`.
5. Buat akun Super Admin satu kali. Di PowerShell, isi dengan data Anda sendiri:

   ```powershell
   $env:BOOTSTRAP_ADMIN_NAME = "Admin Konserku"
   $env:BOOTSTRAP_ADMIN_EMAIL = "admin@example.com"
   $env:BOOTSTRAP_ADMIN_PASSWORD = "gunakan-password-acak-minimal-12-karakter"
   npm.cmd run create-super-admin -w @konserku/backend
   Remove-Item Env:BOOTSTRAP_ADMIN_NAME
   Remove-Item Env:BOOTSTRAP_ADMIN_EMAIL
   Remove-Item Env:BOOTSTRAP_ADMIN_PASSWORD
   ```

6. Jalankan frontend dan API: `npm.cmd run dev`.
7. Buka `http://localhost:3000`. API tersedia di `http://localhost:4000`; pemeriksaan koneksi database ada di `/api/health`.

Perintah `npm.cmd` digunakan agar PowerShell Windows tidak mencoba menjalankan `npm.ps1` yang mungkin diblokir oleh execution policy.

Untuk checkout dengan jendela pembayaran Midtrans Snap, isi `MIDTRANS_CLIENT_KEY`, `MIDTRANS_SERVER_KEY`, dan `MIDTRANS_IS_PRODUCTION` pada `.env`, lalu mulai ulang frontend dan API. Snap.js memakai Client Key di browser; Server Key hanya digunakan backend. Jika Snap.js tidak tersedia, checkout beralih ke redirect URL dari Midtrans. Set URL notifikasi Midtrans ke `https://<domain-api>/api/orders/webhook`; signature notifikasi diverifikasi di server. Gunakan HTTPS dan `NODE_ENV=production` saat deployment.

## Peran dan akses

- **Super Admin:** mengelola akun dan permission, organisasi, semua konser, persetujuan publikasi, transaksi, konfigurasi pembayaran, dan audit log.
- **Admin Event:** mengelola konser dan kategori tiket yang ditugaskan; konser yang dibuat otomatis ditugaskan kepada pembuat dan perlu persetujuan Super Admin untuk dipublikasikan.
- **Finance:** melihat transaksi dan pendapatan, mencatat rekonsiliasi, serta memproses pengajuan refund sesuai permission.
- **Ticketing Staff:** memeriksa tiket dan menangani penggantian tiket pada konser yang ditugaskan.
- **Marketing / Content Manager:** mengelola banner homepage dan kode promo.
- **Customer Service:** memeriksa pesanan, menangani tiket bantuan, serta mengajukan refund untuk ditinjau Finance.
- **Gate Staff:** memindai QR dan melihat riwayat scan hanya untuk konser yang ditugaskan.
- **Pengunjung:** mendaftar, memesan tiket, dan melihat e-ticket.

Registrasi publik hanya dapat membuat akun pengunjung. Super Admin membuat/menonaktifkan akun pengelola dan menetapkan permission. Pemeriksaan permission dilakukan di backend pada setiap request; akses event untuk Admin Event, Ticketing Staff, dan Gate Staff dibatasi oleh assignment, bukan hanya menu dashboard.

Migration `003_role_access.sql` menyiapkan role, permission, assignment, audit log, dan modul operasional. Migration `004_query_indexes.sql` menambahkan index untuk query transaksi, tiket, support, dan banner. Jalankan `npm.cmd run migrate -w @konserku/backend` setelah mengatur `.env`; migrator menerapkan file SQL berdasarkan urutan nama, jadi kedua migration akan dijalankan secara berurutan.

Dokumentasi OpenAPI tersedia di `http://localhost:4000/api/docs` atau `http://localhost:4000/api/openapi.json`. Pemulihan password/email verification belum diaktifkan karena provider email belum dikonfigurasi; endpoint mengembalikan status `503`, bukan respons sukses palsu.

Sebagian besar domain operasional telah dipisahkan ke layer controller/service/repository/validation. Route katalog dan CRUD event utama masih berada di `backend/src/modules/events/routes.ts` dan belum sepenuhnya dipindahkan ke layer tersebut. Modul notifikasi juga belum diaktifkan sampai provider pengiriman dipilih.

## Developer tools

- `npm.cmd run typecheck` — type-check API dan frontend.
- `npm.cmd run build` — production build kedua aplikasi.
- `npm.cmd run lint` — jalankan ESLint untuk kedua workspace.
- `npm.cmd run format:check` — cek format Prettier.
- Import `backend/postman/Konserku.postman_collection.json` ke Postman untuk mencoba REST API. Endpoint terlindungi memakai cookie session; login dulu melalui collection/Postman cookie jar.

Migration SQL berada di `backend/migrations`. Tambahkan migration baru dengan nomor urut berikutnya; jangan mengedit migration yang sudah diterapkan di lingkungan bersama/produksi.

## Struktur folder

```text
frontend/                 Aplikasi Next.js (App Router)
  src/app/                Halaman dan route UI
  src/components/         Komponen UI
  src/lib/                API client dan helper
backend/                  Satu aplikasi Express Modular Monolith
  src/modules/            Modul domain Auth, Users, Roles, Events, Orders,
                          Payments, Tickets, Finance, Reports, Support,
                          Promotions, Content, Audit Logs
    <module>/             Pemisahan Routes, Controller, Service, Validation,
                          Repository pada modul yang sudah dimigrasikan
  src/core/http/          Error handling dan request logging bersama
  src/scripts/            Database migration dan bootstrap admin
  migrations/             File migration SQL berurutan
  postman/                Koleksi pengujian REST API
```
