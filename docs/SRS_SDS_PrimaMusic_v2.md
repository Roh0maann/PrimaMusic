# DOKUMEN SPESIFIKASI KEBUTUHAN & PERANCANGAN PERANGKAT LUNAK (SRS / SDS)
**PrimaMusic: Campus Music Request & Playback System (Versi 2.0 — Final)**

---

- **Mata Kuliah:** IF23P1405 / Pemrograman Web Lanjutan
- **Dosen Pengampu:** I Made Winardana, S.Kom., M.Kom.
- **Program Studi / Kelas:** Teknik Informatika / PAGI3 — Universitas Primakara
- **Versi Dokumen:** Versi 2.0 Final (Desember 2026 — Selaras dengan Implementasi Kode & Ketentuan UAS)
- **Live Website (Production):** [https://prima-music.vercel.app/](https://prima-music.vercel.app/)
- **Repositori GitHub:** [https://github.com/Roh0maann/PrimaMusic](https://github.com/Roh0maann/PrimaMusic)

---

## INFORMASI TIM PROYEK

| Peran | NIM | Nama Mahasiswa | Tanggung Jawab Utama |
| :--- | :--- | :--- | :--- |
| **Project Lead, Backend & API Engineer** | 2401020100 | Ezy Fathurohman | Manajemen proyek & Git Flow (`development`/`master`), dokumen SRS/SDS, server Node.js & Express 5, integrasi `yt-dlp`, skema & indexing MongoDB Atlas, autentikasi (JWT, Bcrypt, Guest Session), fitur Rekomendasi Musik (Aggregation Pipeline), deployment Railway, dan automated testing (Jest). |
| **UI & UX Design, QA** | 2401020094 | I Kadek Ryanaldo | Desain UI/UX *mobile-first* (Geniestudio Style Reference), penyusunan design tokens (`tokens.css`, `global.css`), komponen antarmuka bersama, serta pengujian kualitas (QA) dan responsivitas lintas perangkat (360px, 768px, 1024px). |
| **Frontend Engineer, QA** | 2501020079 | Maulana Putra Dewa | Implementasi React 19 + Vite + Tailwind CSS v4, manajemen state (Context API), integrasi REST API (Axios) & Socket.IO client, Campus Player (YouTube IFrame Player API), Landing/Dashboard/Profile UI, serta deployment Vercel (`https://prima-music.vercel.app/`). |

---

## 1. PENDAHULUAN

### 1.1 Judul Proyek
**PrimaMusic: Campus Music Request & Playback System**

**Ringkasan Sistem:** Aplikasi Web (*Decoupled System* — Frontend dan Backend berjalan pada service terpisah dan berkomunikasi melalui RESTful API + WebSocket Socket.IO) | **Aktor:** Guest (Pengunjung tanpa login), Mahasiswa (`STUDENT`), dan Admin (`ADMIN`) | **Platform:** Web Desktop & *Mobile-First Responsive* (titik uji `360px`, `768px`, `1024px`).

### 1.2 Latar Belakang & Identifikasi Masalah
PrimaMusic adalah sistem berbasis web yang memungkinkan mahasiswa mencari lagu dari YouTube dan mengajukan request untuk diputar melalui speaker kampus. Mahasiswa tidak memiliki kendali langsung terhadap pemutar musik; setiap request melewati proses validasi otomatis dan moderasi (jika diperlukan) sebelum masuk ke antrean terpusat dan diputar otomatis oleh halaman Campus Player (`/player`) yang dibuka admin pada perangkat yang terhubung ke speaker kampus.

Permasalahan utama yang melatarbelakangi pengembangan sistem ini adalah pemutaran musik di area kampus umumnya dilakukan satu pihak saja sehingga mahasiswa lain tidak dapat ikut memilih. Sebaliknya, jika semua orang bebas memutar lagu secara langsung, timbul risiko spam, lagu tidak pantas, dan antrean yang tidak terkendali. Mewajibkan login sejak awal juga menurunkan minat mahasiswa untuk mencoba, sedangkan akses tanpa batas rentan disalahgunakan.

Sebagai solusi, PrimaMusic menyediakan alur request terbuka tanpa login bagi pengunjung (Guest) dengan kuota harian terbatas, serta akun Mahasiswa (`STUDENT`) dengan kuota lebih besar, dashboard pribadi, dan fitur rekomendasi lagu populer kampus.

### 1.3 Tujuan Sistem
- **Request cepat dan mudah:** Memungkinkan mahasiswa mencari dan mengirim request lagu dalam ≤ 4 langkah (buka web, cari/pilih rekomendasi, klik request).
- **Pencarian responsif tanpa API key:** Menyediakan pencarian YouTube via `yt-dlp` di server dengan target ≤ 5 detik tanpa cache dan ≤ 1 detik dengan cache TTL.
- **Pengendalian spam terukur:** Membatasi kuota harian Guest (default 2 lagu/hari per cookie) dan Mahasiswa (default 10 lagu/hari), cooldown, batas antrean, pencegahan duplikat, *recently played*, serta proteksi anti *double-submit* (frontend & backend lock).
- **Kontrol konten institusi:** Mencegah video *non-embeddable*, *live stream*, privat, berdurasi berlebih, atau 18+ masuk antrean tanpa keputusan admin melalui validasi otomatis, blacklist (`VIDEO`, `CHANNEL`, `KEYWORD`), dan mode moderasi (`STRICT`, `HYBRID`, `AUTO`).
- **Rekomendasi berbasis riwayat nyata:** Menyajikan daftar lagu yang paling sering diputar di kampus (*"Sering Diputar di Kampus"*) menggunakan agregasi riwayat pemutaran (`PLAYED`) tanpa duplikasi tabel.
- **Pemutaran berkesinambungan:** Menjaga musik kampus tetap berjalan melalui *Campus Playlist* saat antrean kosong serta *auto-next* / *auto-skip* apabila lagu selesai atau terjadi error pemutaran.

### 1.4 Batasan & Standar Arsitektur Sistem (Sesuai Ketentuan UAS)
- **Arsitektur Terpisah (*Decoupled System*):** Frontend React 19 + Vite + Tailwind CSS v4 di-deploy terpisah di Vercel ([https://prima-music.vercel.app/](https://prima-music.vercel.app/)), sedangkan Backend REST API + Socket.IO berjalan di Node.js + Express 5 dalam container Docker di Railway.
- **Database NoSQL:** Penyimpanan data permanen menggunakan MongoDB Atlas melalui Mongoose ODM, dilengkapi database indexing pada field pencarian/filter, serta `mongodb-memory-server` untuk pengujian otomatis.
- **Dua Role Resmi:** Sistem hanya memiliki 2 role resmi yaitu `STUDENT` (Mahasiswa) dan `ADMIN`. Guest bukan role, melainkan pengunjung tanpa login yang dilacak menggunakan cookie `httpOnly` bertanda tangan (`guest_id`).
- **Autentikasi & Keamanan:** Login Mahasiswa/Admin menggunakan Email + Password (disimpan dalam bentuk hash `bcrypt` cost 12) dan menerbitkan JSON Web Token (`JWT`) Bearer Token. Middleware `protect` dan `requireRole` mengembalikan HTTP `401`/`403` untuk token kedaluwarsa, tidak valid, atau akses tanpa izin.
- **Sumber Lagu & Pemutaran:** `yt-dlp` dijalankan sebagai child process di server (`execFile` tanpa shell, mode `--skip-download`) hanya untuk pencarian dan metadata. Audio diputar resmi melalui YouTube IFrame Player API di browser Campus Player.

---

## 2. SPESIFIKASI KEBUTUHAN SISTEM (SRS)

### 2.1 Kebutuhan Fungsional (Functional Requirements)

| ID | Modul / Fitur | Deskripsi Kebutuhan Fungsional |
| :--- | :--- | :--- |
| **F-01** | Register Mahasiswa | Mahasiswa dapat mendaftar menggunakan Email, NIM (`student_id`), Nama, dan Password (disimpan dalam bentuk hash `bcrypt`). |
| **F-02** | Login / Logout | Mahasiswa dan Admin dapat masuk dan keluar menggunakan JWT dengan masa berlaku (`JWT_EXPIRES_IN`). |
| **F-03** | Guest Session | Pengunjung tanpa login otomatis memperoleh cookie `guest_id` acak (`httpOnly`, bertanda tangan) untuk pelacakan kuota dan riwayat sesi. |
| **F-04** | RBAC Dua Role | Sistem membedakan hak akses `STUDENT` dan `ADMIN`; seluruh endpoint admin menolak akses dari Guest (`401`) maupun Mahasiswa (`403`). |
| **F-05** | Akun Admin via Seed | Akun `ADMIN` dibuat melalui skrip seed (`npm run seed`); tidak tersedia registrasi publik untuk role Admin. |
| **F-06** | Search Publik | Semua pengguna (termasuk Guest) dapat mencari lagu YouTube melalui kolom pencarian; server menjalankan `yt-dlp` (`--flat-playlist ytsearch10`). |
| **F-07** | Cache Hasil Search | Query pencarian yang sama dilayani dari cache memori (`TtlCache`) agar respons berulang mencapai ≤ 1 detik. |
| **F-08** | State Loading & Error | Antarmuka menampilkan loading indicator/skeleton, pesan kegagalan yang aman, serta tombol coba lagi. |
| **F-09** | Kirim Request Lagu | Guest dan Mahasiswa dapat memilih lagu dari hasil pencarian atau daftar rekomendasi dan mengirimkannya sebagai request. |
| **F-10** | Validasi Berurutan & Anti Double-Submit | Server memvalidasi secara berurutan: *in-flight lock* (`inFlightRequests`), jadwal buka, identitas, kuota harian, cooldown, metadata penuh `yt-dlp`, durasi, blacklist, duplikat, dan *recently played*. Frontend mengunci tombol selama request diproses. |
| **F-11** | Kuota Harian | Default kuota: Guest 2 request/hari, Mahasiswa 10 request/hari (reset 00:00 WITA; `CANCELLED`/`REJECTED` tidak dihitung). |
| **F-12** | Cooldown Request | Sistem menerapkan jeda antar request per pengguna: default Guest 10 menit dan Mahasiswa 2 menit. |
| **F-13** | Anti Duplikat & Recently Played | Lagu ditolak jika masih berstatus `PENDING`, `NEEDS_REVIEW`, `APPROVED`, `QUEUED`, atau `PLAYING`, atau baru diputar dalam 120 menit terakhir. |
| **F-14** | Cek Playability & 18+ | Server memeriksa `playable_in_embed`, `live_status`, durasi maksimal (default 7 menit / 420 detik), dan `age_limit` (18+ default Manual Review). |
| **F-15** | Riwayat & Status Request | Mahasiswa melihat riwayat request permanen; Guest melihat status request selama cookie `guest_id` masih sama. |
| **F-16** | Batalkan Request | Pemilik request (Guest atau Mahasiswa) dapat membatalkan request selama belum berstatus `PLAYING`. |
| **F-17** | Review & Moderasi Request | Admin dapat melihat daftar request masuk serta melakukan Approve atau Reject disertai alasan moderasi. |
| **F-18** | Mode Moderasi | Mendukung `STRICT` (semua manual), `HYBRID` (Guest manual, Mahasiswa auto-approve; default), dan `AUTO`. |
| **F-19** | Blacklist Konten | Admin dapat memblokir berdasarkan `VIDEO`, `CHANNEL`, atau `KEYWORD` lengkap dengan alasan dan pencatatan pembuat. |
| **F-20** | Antrean Publik | Seluruh pengguna dapat melihat daftar antrean aktif beserta **nama pengaju** (`Diminta oleh ...`) secara read-only (batas default antrean maksimal 50 lagu). |
| **F-21** | Kelola Antrean | Urutan default FIFO; Admin dapat memindahkan posisi naik/turun, memilih Play Next, atau menghapus lagu dari antrean. |
| **F-22** | Tambah Lagu Manual | Admin dapat mencari lagu dan memasukkannya langsung ke antrean tanpa melalui request mahasiswa. |
| **F-23** | Campus Playlist Fallback | Admin mengelola daftar lagu cadangan; jika antrean kosong, sistem otomatis mengambil lagu dari *Campus Playlist*. |
| **F-24** | Halaman Campus Player | Halaman khusus Admin (`/player`) yang memutar lagu lewat YouTube IFrame API dengan tombol Start Player untuk izin autoplay browser. |
| **F-25** | Kontrol Pemutar | Admin dapat melakukan Play, Pause, Resume, Seek, dan Skip baik dari Campus Player maupun `AdminMiniPlayer` di dashboard admin. |
| **F-26** | Auto Next | Ketika event `ENDED` diterima dari pemutar (via `onStateChange` maupun polling cadangan 500ms), server mencatat riwayat dan otomatis memilih serta memutar lagu berikutnya. |
| **F-27** | Auto Skip Saat Error | Jika video gagal diputar (kode error YouTube `2`, `5`, `100`, `101`, `150`), sistem mencatat status `FAILED`, menampilkan pesan, dan melompat ke lagu berikutnya. |
| **F-28** | Now Playing & LivePlayerBar | Menampilkan thumbnail, judul, channel, nama pengaju, dan progres lagu yang sedang aktif, dilengkapi modal **Detail** berisi antrean berikutnya di bar bawah. |
| **F-29** | Setelan Aturan Bisnis | Admin dapat mengubah kuota harian, cooldown, durasi maksimal, *recently played*, mode moderasi, dan kebijakan video 18+. |
| **F-30** | Buka / Tutup Request | Admin dapat mengatur jadwal operasional request (WITA) atau membuka/menutup secara manual. |
| **F-31** | Riwayat Pemutaran | Admin dapat melihat histori lagu yang diputar (track, waktu mulai/selesai, peminta, status `PLAYED`/`SKIPPED`/`FAILED`). |
| **F-32** | Riwayat Moderasi & Audit Log | Sistem mencatat setiap keputusan moderasi (`approve`/`reject`) serta log audit aksi penting (`LOGIN`, `REGISTER`, `UPDATE_PROFILE`, `CHANGE_PASSWORD`, `PLAY`, `SKIP`, dll.). |
| **F-33** | Update Real-Time | Perubahan antrean, status pemutar (Now Playing), status request, dan request masuk diperbarui tanpa refresh via Socket.IO. |
| **F-34** | UI Mobile-First & Geniestudio | Menggunakan design tokens (`tokens.css`, `global.css`) bergaya Geniestudio (*Soft Daylight Notebook* + *Midnight Studio* dark mode), responsif pada `360px`, `768px`, dan `1024px`. |
| **F-35** | Notifikasi In-App | Toast notifikasi muncul bagi Guest/Mahasiswa saat request disetujui, ditolak, atau mulai diputar. |
| **F-36** | Landing Page & Dashboard Terpisah | Halaman `/` menampilkan **Landing Page** persuasif saat pengguna belum login, berubah menjadi **Dashboard Mahasiswa** saat login sebagai `STUDENT`, dan langsung mengarah ke `/admin` saat login sebagai `ADMIN`. |
| **F-37** | Manajemen Profil & Ubah Kata Sandi | Menu dropdown profil di navbar (Profil Saya, Pengaturan & Sandi, Keluar) serta halaman `/profile` untuk mengubah nama/NIM (`PATCH /api/auth/me`) dan kata sandi (`PUT /api/auth/password`). |
| **F-38** | Rekomendasi Musik Sering Diputar | Endpoint `GET /api/music/recommendations` menghitung lagu terpopuler dari `playback_history` (`status: PLAYED`) menggunakan MongoDB Aggregation Pipeline, ditampilkan di halaman `/request` dan Dashboard (`/`). |

### 2.2 Kebutuhan Non-Fungsional (Non-Functional Requirements)

| Kategori | Deskripsi Spesifikasi |
| :--- | :--- |
| **NFR-01 Performance** | Rata-rata response time endpoint internal API (Auth, CRUD, Quota, Queue, Recommendations) ditargetkan **< 500ms** (selaras dengan standar pengujian performa NFR UAS). Pencarian eksternal YouTube via `yt-dlp` ditargetkan ≤ 5 detik tanpa cache dan ≤ 1 detik apabila tersedia di cache TTL. |
| **NFR-02 Real-Time Latency** | Pembaruan event Socket.IO (`queue:updated`, `player:state`, `request:status`, `admin:requests`) diterima browser dalam waktu ≤ 2 detik. |
| **NFR-03 Responsive Design** | Antarmuka dirancang *mobile-first* dan diuji pada viewport `360px`, `768px`, dan `1024px` tanpa *horizontal overflow* dan dengan area sentuh nyaman (≥ 40–44px). |
| **NFR-04 Browser Support** | Kompatibel dengan versi modern Google Chrome, Microsoft Edge, Safari, dan Mozilla Firefox. |
| **NFR-05 Transport & Auth Security** | Seluruh komunikasi produksi memakai HTTPS (Vercel & Railway). Password di-hash dengan `bcrypt`, JWT memiliki expiration, dan cookie `guest_id` bersifat `httpOnly`, `Secure`, `SameSite=None`, serta bertanda tangan. |
| **NFR-06 RBAC & Secret Protection** | Seluruh endpoint admin dilindungi middleware autentikasi `protect` dan `requireRole('ADMIN')`. Frontend tidak memegang kredensial server atau menjalankan `yt-dlp`. |
| **NFR-07 Input & Command Injection Safety** | `yt-dlp` dipanggil menggunakan `execFile` dengan argumen array tanpa shell (`shell: false`). Parameter `video_id` divalidasi ketat dengan pola 11 karakter alfanumerik/`-`/`_`, panjang query/judul/channel dibatasi, dan URL thumbnail dibangun di server. |
| **NFR-08 Rate Limiting** | Pembatasan laju diterapkan per `guest_id`/user dan per IP (lebih longgar untuk mengakomodasi NAT WiFi kampus), dengan batas lebih ketat pada endpoint autentikasi dan pencarian. |
| **NFR-09 Resilience & Concurrency** | Eksekusi `yt-dlp` dibatasi oleh timeout (±15 detik) dan batas proses bersamaan (`YTDLP_MAX_CONCURRENT`). Request ganda paralel dari aktor yang sama dicegah dengan *in-flight lock* (`429 REQUEST_IN_FLIGHT`). |
| **NFR-10 Legal & Platform Compliance** | Sistem hanya memanfaatkan YouTube IFrame Player API resmi pada Campus Player dan tidak pernah mengunduh, menyimpan, atau menyalurkan ulang berkas audio. |
| **NFR-11 Maintainability & Backup** | Struktur kode modular (`routes`, `controllers`, `services`, `models`, `sockets`, `utils`). Data produksi didukung backup MongoDB Atlas. |

---

## 3. DESAIN DAN ARSITEKTUR SISTEM (SDS)

### 3.1 Diagram Arsitektur Multi-Platform (Decoupled System)

```text
+--------------------+     +--------------------+     +---------------------+
|  Student / Guest   |     |  Admin Dashboard   |     | Campus Player (Admin)|
|  React+Vite/Vercel |     |  React+Vite/Vercel |     | YouTube IFrame API  |
+---------+----------+     +---------+----------+     +----------+----------+
          |                          |                           |
          +---------- HTTPS REST + Socket.IO (JWT / guest_id) ---+
                                     |
                   +-----------------+-----------------+
                   | Node.js + Express 5 (Railway)     |
                   | auth | guest | search | request   |
                   | recommendations | queue | player  |
                   +--------+-----------------+--------+
                            |                 |
                   +--------+-------+ +-------+--------+
                   | MongoDB Atlas  | | yt-dlp         |
                   | (Mongoose 9)   | | (execFile)     |
                   +----------------+ +-------+--------+
                                              |
                                         [ YouTube ]

Campus Player (laptop admin) --> Audio Out --> SPEAKER KAMPUS
(Audio diputar langsung dari YouTube embed, bukan dari server)
```

**Kanal Real-Time (Socket.IO):**
- `queue:updated` — dikirim ke semua klien saat antrean berubah.
- `player:state` — dikirim ke semua klien untuk Now Playing, progres, dan status play/pause.
- `request:status` — dikirim **hanya ke pemilik request** saat disetujui, ditolak, atau mulai diputar.
- `admin:requests` — dikirim **khusus ke room ADMIN** ber-JWT saat request baru masuk atau dibatalkan.

**Peta Rute UI (Frontend — [https://prima-music.vercel.app/](https://prima-music.vercel.app/)):**

| Rute UI | Akses | Fungsi Utama |
| :--- | :--- | :--- |
| `/` | Publik / Login | **Landing Page** saat belum login; **Dashboard Mahasiswa** (kuota, pencarian cepat, antrean, request terakhir, rekomendasi) saat login sebagai `STUDENT`; redirect otomatis ke `/admin` untuk `ADMIN`. |
| `/request` | Publik (Guest & Mahasiswa) | Kolom pencarian YouTube, quick mood, badge kuota, Now Playing, Antrean Lagu (dengan nama pengaju), serta daftar **"Sering Diputar di Kampus"**. |
| `/my-requests` | Guest, Mahasiswa | Daftar riwayat serta status request pengguna (beserta tombol batalkan sebelum diputar). |
| `/profile` | Login | Edit informasi profil (Nama & NIM), ubah kata sandi (`#pengaturan`), statistik request, serta pengaturan mode tema (Terang/Gelap). |
| `/login`, `/register` | Publik (redirect jika sudah login) | Form autentikasi Mahasiswa dengan validasi form sisi klien. |
| `/admin` | Admin | Dashboard ringkasan: jumlah request menunggu, antrean aktif, kontrol pemutar cepat (`AdminMiniPlayer`). |
| `/admin/moderation`, `/admin/queue`, `/admin/playlist` | Admin | Halaman moderasi request (Approve/Reject), manajemen antrean & tambah manual, serta Campus Playlist fallback. |
| `/admin/blacklist`, `/admin/settings`, `/admin/history` | Admin | Pengelolaan blacklist (`VIDEO`/`CHANNEL`/`KEYWORD`), setelan kuota/cooldown/jadwal WITA, serta riwayat pemutaran & audit log. |
| `/player` | Admin | Campus Player (YouTube IFrame API) dengan tombol Start Player dan *auto-next* otomatis. |

### 3.2 Perancangan Database NoSQL (11 Collection Schema & Indexing)

Penyimpanan data menggunakan MongoDB Atlas melalui Mongoose ODM (`server/src/models/`):

1. **`users`**: `_id`, `name`, `email` (Unique), `student_id` (Unique partial index untuk `STUDENT`), `password` (Hash `bcrypt`), `role` (`STUDENT | ADMIN`), `status` (`ACTIVE | SUSPENDED`), `created_at`, `updated_at`.
2. **`guest_sessions`**: `_id`, `guest_id` (Unique, signed `httpOnly` cookie), `ip_hash`, `quota_date` (`YYYY-MM-DD`, WITA), `request_count`, `last_request_at`, `expires_at` (TTL Index).
3. **`tracks`**: `_id`, `video_id` (Unique, 11-char YouTube ID), `title` (max 160), `channel` (max 80), `thumbnail`, `duration` (detik), `embeddable` (Boolean), `age_limit` (0 / 18), `provider` (`youtube`), `fetched_at`.
4. **`song_requests`**: `_id`, `user_id` (`ObjectId -> users | null`), `guest_id` (`String | null`), `track_id` (`ObjectId -> tracks`), `status` (`PENDING | NEEDS_REVIEW | APPROVED | QUEUED | PLAYING | PLAYED | REJECTED | CANCELLED | SKIPPED`), `moderation_reason`, `created_at`, `updated_at`.
5. **`queue_items`**: `_id`, `request_id` (`ObjectId -> song_requests | null`), `track_id` (`ObjectId -> tracks`), `position` (Number), `priority` (Number), `status` (`WAITING | PLAYING | PLAYED | SKIPPED | FAILED`), `created_at`.
6. **`playback_history`**: `_id`, `track_id` (`ObjectId -> tracks`), `requested_by_user` (`ObjectId -> users | null`), `requested_by_guest` (`String | null`), `started_at`, `finished_at`, `status` (`PLAYED | SKIPPED | FAILED`). **Index:** `{ track_id: 1, finished_at: -1 }` dan `{ started_at: -1 }` untuk mempercepat query riwayat & agregasi rekomendasi.
7. **`blacklists`**: `_id`, `type` (`VIDEO | CHANNEL | KEYWORD`), `reference_id` (`String | null`), `name` (`String`), `reason` (`String`), `created_by` (`ObjectId -> users`), `created_at`. **Index:** `{ type: 1, reference_id: 1 }`.
8. **`playlist_items`**: `_id`, `track_id` (`ObjectId -> tracks`), `active` (Boolean), `added_by` (`ObjectId -> users`), `created_at`.
9. **`moderation_logs`**: `_id`, `request_id` (`ObjectId -> song_requests`), `moderator_id` (`ObjectId -> users`), `action` (`APPROVE | REJECT`), `reason`, `created_at`.
10. **`audit_logs`**: `_id`, `actor_id` (`ObjectId -> users | null`), `actor_type` (`STUDENT | ADMIN | GUEST | SYSTEM`), `action`, `target`, `detail`, `created_at`.
11. **`settings`**: `guest_daily_quota`, `student_daily_quota`, `guest_cooldown_minutes`, `student_cooldown_minutes`, `max_track_duration_seconds`, `recently_played_minutes`, `max_queue_length`, `moderation_mode` (`STRICT | HYBRID | AUTO`), `age_restricted_policy` (`ALLOW | MANUAL_REVIEW | AUTO_REJECT`), `request_status` (`OPEN | CLOSED | SCHEDULED`), `schedule`.

### 3.3 Spesifikasi Endpoint RESTful API

| Method | Endpoint | Akses | Fungsi / Deskripsi | HTTP Code |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Publik | Memeriksa status kesehatan server dan versi API (`2.0.0`). | `200` |
| `POST` | `/api/auth/register` | Publik | Registrasi akun Mahasiswa (Email, NIM, Nama, Password). | `201 / 400 / 409` |
| `POST` | `/api/auth/login` | Publik | Login Mahasiswa/Admin dan menerbitkan token JWT. | `200 / 401 / 403` |
| `POST` | `/api/auth/logout` | Login | Logout pengguna dan mencatat audit log. | `200` |
| `GET` | `/api/auth/me` | Login | Mengambil profil pengguna yang sedang aktif. | `200 / 401` |
| `PATCH` | `/api/auth/me` | Login | Memperbarui Nama Lengkap dan NIM (`STUDENT`) pengguna aktif. | `200 / 400 / 409` |
| `PUT` | `/api/auth/password` | Login | Mengubah kata sandi dengan verifikasi kata sandi saat ini. | `200 / 400 / 401` |
| `POST` | `/api/guest/session` | Publik | Membuat atau memvalidasi cookie sesi Guest (`guest_id`). | `200 / 201` |
| `GET` | `/api/quota` | Guest / Login | Mengambil sisa kuota harian dan status cooldown pengguna. | `200` |
| `GET` | `/api/music/search?q=` | Publik | Mencari lagu YouTube via `yt-dlp` (`ytsearch10` + `TtlCache`). | `200 / 400 / 429 / 502` |
| `GET` | `/api/music/recommendations` | Publik | Mengambil daftar lagu paling sering diputar (`PLAYED`) via MongoDB Aggregation Pipeline. | `200` |
| `GET` | `/api/music/:videoId` | Publik | Mengambil detail metadata satu video YouTube. | `200 / 404 / 502` |
| `POST` | `/api/requests` | Guest / Login | Mengirim request lagu melewati mesin validasi berurutan & *in-flight lock*. | `201 / 400 / 403 / 409 / 429` |
| `GET` | `/api/requests/my` | Guest / Login | Melihat riwayat dan status request milik pengguna/sesi. | `200` |
| `GET` | `/api/requests/:id` | Pemilik / Admin | Melihat detail satu request milik sendiri (atau Admin). | `200 / 403 / 404` |
| `DELETE` | `/api/requests/:id` | Pemilik | Membatalkan request selama belum berstatus `PLAYING`. | `200 / 403 / 404 / 409` |
| `GET` | `/api/queue` | Publik | Mengambil daftar antrean lagu aktif (`WAITING`) beserta nama pengaju. | `200` |
| `GET` | `/api/player/current` | Publik | Mengambil informasi lagu Now Playing dan status pemutar. | `200` |
| `POST` | `/api/queue` | Admin | Menambahkan lagu langsung ke antrean secara manual. | `201 / 400 / 403` |
| `PATCH` | `/api/queue/:id` | Admin | Mengubah urutan antrean (naik/turun/Play Next/prioritas). | `200 / 403 / 404` |
| `DELETE` | `/api/queue/:id` | Admin | Menghapus item lagu dari antrean aktif. | `200 / 403 / 404` |
| `GET` | `/api/admin/requests` | Admin | Mengambil daftar request menunggu untuk moderasi. | `200 / 403` |
| `POST` | `/api/admin/requests/:id/approve` | Admin | Menyetujui request dan memasukkannya ke antrean. | `200 / 403 / 404` |
| `POST` | `/api/admin/requests/:id/reject` | Admin | Menolak request dan menyimpan alasan moderasi. | `200 / 403 / 404` |
| `POST` | `/api/player/play \| pause \| resume \| seek` | Admin | Mengontrol status & posisi pemutaran Campus Player. | `200 / 403 / 409` |
| `POST` | `/api/player/skip \| ended \| error` | Admin | Melewati lagu, menandai selesai (*auto-next*), atau *auto-skip* saat error. | `200 / 403 / 409` |
| `GET / PATCH` | `/api/admin/settings` | Admin | Membaca atau memperbarui aturan bisnis & jadwal request. | `200 / 400 / 403` |
| `GET / POST / DELETE` | `/api/admin/blacklists` | Admin | Mengelola daftar blacklist `VIDEO`, `CHANNEL`, dan `KEYWORD`. | `200 / 201 / 403 / 404` |
| `GET / POST / DELETE` | `/api/admin/playlist` | Admin | Mengelola daftar lagu cadangan *Campus Playlist*. | `200 / 201 / 403 / 404` |
| `GET` | `/api/admin/history/playback` | Admin | Mengambil riwayat pemutaran lagu kampus. | `200 / 403` |
| `GET` | `/api/admin/history/moderation` | Admin | Mengambil riwayat keputusan moderasi Admin. | `200 / 403` |
| `GET` | `/api/admin/audit-logs` | Admin | Mengambil catatan audit aktivitas penting sistem. | `200 / 403` |

---

## 4. PENJELASAN FITUR REKOMENDASI MUSIK (SOAL TAMBAHAN DOSEN)

Pada saat sesi evaluasi/presentasi, dosen pengampu memberikan studi kasus tambahan untuk membuat **data rekomendasi musik yang paling sering diputar** dari riwayat pemutaran.

### 4.1 Pendekatan Teknis & Alasan Desain Backend
1. **Single Source of Truth (Tanpa Duplikasi Tabel):**
   Sebelumnya sempat dibuat model terpisah (`RecomendationMusic.js`), namun secara arsitektur hal tersebut menduplikasi data `playback_history`. Karena rekomendasi berbasis frekuensi adalah *derived data* (data turunan), perhitungan langsung mengambil sumber dari collection `playback_history` (`PlaybackHistory`).
2. **MongoDB Aggregation Pipeline (Bukan Loop di Memori Node.js):**
   Menarik seluruh dokumen history dengan `.find()` ke memori Node.js lalu menghitung di JavaScript akan membebani RAM dan lambat saat data membesar. Oleh karena itu, seluruh proses pengelompokan dan perhitungan dijalankan langsung di engine MongoDB melalui `server/src/services/recommendation.service.js`:
   - **`$match`:** Hanya menghitung lagu yang benar-benar selesai diputar (`status: 'PLAYED'`) dalam rentang waktu default 30 hari terakhir (lagu `SKIPPED` dan `FAILED` diabaikan).
   - **`$group`:** Mengelompokkan berdasarkan `track_id`, menghitung `play_count` (`{ $sum: 1 }`), dan mengambil waktu putar terakhir `last_played_at` (`{ $max: '$started_at' }`).
   - **`$sort`:** Mengurutkan `play_count: -1`, dan jika seri dipecahkan dengan `last_played_at: -1` (yang lebih baru diputar berada di atas).
   - **`$lookup` & `$unwind`:** Menggabungkan dengan collection `tracks` untuk mendapatkan metadata lagu (`video_id`, `title`, `channel`, `thumbnail`, `duration`).
   - **`$match` (Filter Keamanan):** Mengecualikan lagu dengan `embeddable: false` serta video atau channel yang tercatat di collection `blacklists`.
   - **`$limit` & `$project`:** Membatasi hasil (`limit` 1–50, default 10) dan membentuk respons JSON yang ringkas.
3. **Urutan Route Express:**
   Pada `server/src/routes/music.routes.js`, `GET /api/music/recommendations` ditempatkan **di atas** `GET /api/music/:videoId` agar kata `"recommendations"` tidak tertangkap sebagai parameter `:videoId`.
4. **Integrasi Frontend:**
   - **Halaman `/request` (`Request.jsx`):** Menampilkan section **"Sering Diputar di Kampus"** (Top 6) beserta badge `Diputar N×` dan tombol **Request** 1-klik.
   - **Halaman Dashboard Mahasiswa (`/`, `Dashboard.jsx`):** Menampilkan grid 4 lagu terpopuler lengkap dengan `Diputar N×` yang mengarah ke `/request?q=<judul lagu>`.

### 4.2 Contoh Respons Endpoint `GET /api/music/recommendations?limit=5`

```json
{
  "success": true,
  "count": 2,
  "data": [
    {
      "track_id": "6767a1b2c3d4e5f607080901",
      "video_id": "recvid00001",
      "title": "Most Played Song",
      "channel": "Artist A",
      "thumbnail": "https://i.ytimg.com/vi/recvid00001/hqdefault.jpg",
      "duration": 210,
      "play_count": 3,
      "last_played_at": "2026-12-22T13:40:00.000Z"
    }
  ]
}
```

---

## 5. RENCANA & HASIL PENGUJIAN SISTEM (TESTING PLAN)

### 5.1 Pengujian Otomatis Backend (Jest + Supertest + MongoDB Memory Server)
Seluruh 7 suite pengujian backend dijalankan secara otomatis (`npm test --prefix server`):
1. **`phase1.models.test.js`:** Skema DB v2.0, validasi `video_id`, helper waktu WITA (`UTC+8`), dan migrasi v2.
2. **`phase2.auth_guest.test.js`:** Register, login, hash `bcrypt`, proteksi RBAC (`401`/`403`), signed cookie Guest, dan rate limiter (`429`).
3. **`phase3.youtube_provider.test.js`:** Pencarian `yt-dlp`, sanitasi anti *shell-injection*, clamping teks, dan `TtlCache`.
4. **`phase4.requests_admin.test.js`:** Kuota harian (2 Guest / 10 Mahasiswa), reset tengah malam WITA, `max_queue_length`, mode moderasi `HYBRID`, serta CRUD admin.
5. **`phase5.queue_playback_socket.test.js`:** Antrean FIFO/reorder, kontrol pemutar, fallback *Campus Playlist*, dan isolasi event Socket.IO.
6. **`phase6.e2e_security.test.js`:** Jadwal operasional WITA, blacklist, kebijakan `age_limit`, dan isolasi sesi Guest vs Student.
7. **`recommendations.test.js`:** Pengujian endpoint `GET /api/music/recommendations` (verifikasi agregasi `PLAYED`, pengabaian `SKIPPED`/`FAILED` & `Blacklist`, serta parameter `limit`).

### 5.2 Verifikasi Frontend & Integrasi
- **Linter (`oxlint`):** `npm run lint` lulus dengan **0 error**.
- **Production Build (`vite build`):** `npm run build` berhasil membangun bundle produksi tanpa error.
- **Responsivitas & Live Demo:** Diuji pada viewport `360px` (mobile), `768px` (tablet), dan `1024px+` (desktop) pada deployment live [https://prima-music.vercel.app/](https://prima-music.vercel.app/).

---

## 6. LINK APLIKASI LIVE, REPOSITORI, DAN KOLABORASI

| Nama Tool / Layanan | Tautan / Link URL | Keterangan |
| :--- | :--- | :--- |
| **Live Web App (Vercel)** | [https://prima-music.vercel.app/](https://prima-music.vercel.app/) | Aplikasi Web Full-Stack aktif untuk pengujian dan demonstrasi live (Desktop & Mobile). |
| **GitHub Repository** | [https://github.com/Roh0maann/PrimaMusic](https://github.com/Roh0maann/PrimaMusic) | Repositori source code lengkap (`client`, `server`, `docs`) dengan alur branch `development` dan `master`. |
| **Notion Project Board** | [https://app.notion.com/p/primamusic-406587272c3680ebbdb7e6def3643f6c?source=copy_link](https://app.notion.com/p/primamusic-406587272c3680ebbdb7e6def3643f6c?source=copy_link) | Papan manajemen tugas proyek tim. |
| **Dokumentasi API (Drive)** | [https://drive.google.com/folders/16dsSINsrqThHJu_fHuHi0nurkrQIA9og?usp=sharing](https://drive.google.com/folders/16dsSINsrqThHJu_fHuHi0nurkrQIA9og?usp=sharing) | Koleksi Postman, spesifikasi OpenAPI (`docs/openapi.yaml`), dan `docs/API.md`. |
