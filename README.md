# 🎵 PrimaMusic — Campus Music Request & Playback System

**PrimaMusic** adalah aplikasi web berbasis **MERN Stack** (**MongoDB, Express, React, Node.js**) dengan arsitektur **Decoupled System** untuk sistem request dan pemutaran musik di ruang bersama kampus. Aplikasi ini memisahkan tampilan **Landing Page** (pengunjung), **Dashboard Mahasiswa** (setelah login), dan **Panel Kontrol Admin** (`/admin` & `/player`), lengkap dengan sinkronisasi antrean real-time via **Socket.IO**.

🌐 **Live Website:** https://prima-music.vercel.app/

---

## ✨ Fitur Utama

### 🧑‍🎓 Mahasiswa & Tamu (Student / Guest)
- **Landing Page & Dashboard Terpisah:** Pengunjung yang belum login melihat Landing Page promosi PrimaMusic, sedangkan Mahasiswa yang sudah login langsung masuk ke Dashboard pribadi (kuota, statistik request, pencarian cepat, antrean, dan rekomendasi).
- **Registrasi, Login & Manajemen Profil (JWT):** Mahasiswa dapat mendaftar dengan Nama, NIM (`student_id`), Email, dan Password, mengelola profil & ubah kata sandi di `/profile`, atau mencoba langsung sebagai *Guest* (cookie `httpOnly`).
- **Pencarian Lagu YouTube & Anti Double-Click:** Terintegrasi dengan `yt-dlp` (`TtlCache`) dan dilindungi lock sinkron di UI serta *in-flight lock* di backend agar klik ganda saat lag tidak mengirim request berulang.
- **Rekomendasi "Sering Diputar di Kampus":** Menampilkan daftar lagu terpopuler yang paling sering diputar (`status: 'PLAYED'`) menggunakan **MongoDB Aggregation Pipeline** (`GET /api/music/recommendations`).
- **Live Status, Nama Pengaju & Detail Player:** Memantau status request dan daftar antrean lengkap dengan nama pengaju (`Diminta oleh ...`), toast notifikasi real-time via **Socket.IO**, serta `LivePlayerBar` di bagian bawah dengan modal **Detail**.

### 🎛️ Studio Control (Admin / Operator)
- **Navigasi Khusus Admin:** Akun `ADMIN` langsung diarahkan ke `/admin` dengan menu ringkas (`Admin`, `Player`, dan dropdown `Profil`).
- **Built-in YouTube Campus Player (`/player`):** Memutar antrean secara otomatis dengan tombol *Start Player*, kontrol **Play / Pause / Resume / Seek / Skip**, **Auto-Next** saat lagu selesai, serta **Campus Playlist Fallback** saat antrean kosong.
- **Moderation, Queue, Blacklist & Audit Log:** Meninjau request (`STRICT` / `HYBRID` / `AUTO`), mengatur posisi antrean, memblokir video/channel/keyword, mengatur kuota & jadwal operasional (WITA), serta memantau riwayat & audit log.

---

## 🏗️ Arsitektur & Teknologi

| Komponen | Teknologi | Keterangan |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4 | SPA terpisah di `client/` (deploy di **Vercel**) |
| **Backend API** | Node.js, Express 5, Socket.IO, `yt-dlp` | REST API & WebSocket server di `server/` (deploy via Docker di **Railway**) |
| **Database** | MongoDB (Mongoose 9 ODM) | Database NoSQL (**MongoDB Atlas** & `mongodb-memory-server` untuk testing) |
| **Autentikasi** | JWT (`jsonwebtoken`), `bcrypt`, Cookie `httpOnly` | Mendukung peran **Guest**, **Student**, dan **Admin** |

---

## 📁 Struktur Proyek

```text
PrimaMusic/
├── client/                                   # Frontend (React 19 + Vite 8 + Tailwind v4)
│   ├── public/favicon.svg                    # Favicon brand PrimaMusic
│   └── src/
│       ├── pages/                            # Landing, Dashboard, Request, MyRequests, Profile, Login, Register, Player, admin/*
│       ├── components/                       # Layout, LivePlayerBar, NowPlaying, QueueList, TrackItem, ClayMusicIllustrations, dll.
│       ├── context/                          # AuthContext, SocketContext, ThemeContext
│       ├── hooks/                            # useSocket, useQuota, useYouTubePlayer
│       ├── styles/                           # tokens.css & global.css (Geniestudio light/dark tokens)
│       └── lib/                              # api.js (Axios), socket.js, format.js
├── server/                                   # Backend (Node.js + Express 5 + Socket.IO)
│   ├── src/
│   │   ├── config/                           # env.js, database.js
│   │   ├── models/                           # 11 Skema Mongoose + indexing (User, PlaybackHistory, SongRequest, dll.)
│   │   ├── routes/                           # Endpoint auth, guest, quota, music, requests, queue, player, admin
│   │   ├── controllers/                      # Handler HTTP request/response
│   │   ├── services/                         # ytdlp, recommendation, request, queue, player, quota, admin, moderation, setting
│   │   ├── middleware/                       # JWT auth, requireRole, guestSession, rateLimit, errorHandler
│   │   ├── sockets/                          # Event Socket.IO real-time
│   │   └── seed/                             # Seed akun Admin, Student demo, & pengaturan awal
│   ├── tests/                                # 7 suite integration & security tests (Jest + Supertest)
│   └── Dockerfile                            # Image produksi Node.js + python3 + yt-dlp (Railway)
├── docs/                                     # Pusat Dokumentasi & Konfigurasi Referensi
│   ├── .env.example                          # Template environment variables
│   ├── SRS_SDS.md                            # Dokumen SRS / SDS v2.1 Final
│   ├── API.md                                # Dokumentasi lengkap REST API & event Socket.IO
│   ├── openapi.yaml                          # Spesifikasi OpenAPI 3.0 (Swagger)
│   └── PrimaMusic-v2.postman_collection.json # Koleksi endpoint siap import ke Postman
└── README.md
```

---

## 📚 Dokumentasi & Referensi (`docs/`)

Seluruh dokumentasi dan template konfigurasi tersimpan rapi di folder [`docs/`](./docs):

- **[`docs/SRS_SDS.md`](./docs/SRS_SDS.md)** — Dokumen Spesifikasi Kebutuhan & Perancangan Perangkat Lunak (SRS/SDS v2.1 Final).
- **[`docs/.env.example`](./docs/.env.example)** — Template variabel lingkungan (*environment variables*) untuk server dan client.
- **[`docs/API.md`](./docs/API.md)** — Panduan lengkap seluruh endpoint REST API, format respons, autentikasi, dan event Socket.IO.
- **[`docs/openapi.yaml`](./docs/openapi.yaml)** — Spesifikasi standar **OpenAPI 3.0 (Swagger)** (bisa dibuka langsung di [editor.swagger.io](https://editor.swagger.io)).
- **[`docs/PrimaMusic-v2.postman_collection.json`](./docs/PrimaMusic-v2.postman_collection.json)** — Koleksi Postman untuk menguji seluruh endpoint API.

---

## 🚀 Menjalankan Secara Lokal (Development)

### Prasyarat
1. **Node.js** (v20 atau lebih baru)
2. **MongoDB** (MongoDB Atlas / lokal, atau set `USE_MEMORY_DB=true` di `.env`)
3. **`yt-dlp`** terpasang di `PATH` sistem:
   - **Windows:** `winget install yt-dlp.yt-dlp` atau `pip install -U yt-dlp`
   - **Linux (Debian/Ubuntu):** `sudo apt install -y yt-dlp`
   - **macOS:** `brew install yt-dlp`

### Langkah Instalasi
1. Salin template environment variables dari `docs/.env.example` ke root proyek sebagai `.env` (atau ke `server/.env`), lalu isi `JWT_SECRET` dan `COOKIE_SECRET`:
   ```bash
   cp docs/.env.example .env
   ```
2. Install seluruh dependensi:
   ```bash
   npm install
   npm install --prefix server
   npm install --prefix client
   ```
3. *(Opsional, jika memakai MongoDB persisten)* Jalankan seed untuk membuat akun awal & pengaturan default:
   ```bash
   npm run seed
   ```
4. Jalankan server dan client secara bersamaan:
   ```bash
   npm run dev
   ```
   - Frontend berjalan di `http://localhost:5173` (dengan proxy `/api` dan `/socket.io` otomatis ke `http://localhost:5000`).

---

## 🔑 Akun Demo Default

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@campus.ac.id` | `password123` |
| **Student** | `student@campus.ac.id` | `password123` |

---

## 🧪 Pengujian & Build

```bash
npm test          # Menjalankan 7 suite unit & integration test (Jest + Supertest) di server/
npm run lint      # Menjalankan linter (oxlint) di client/
npm run build     # Build produksi Vite di client/
```

---

## 🌐 Ringkasan Deployment (Production)

- **Database:** **MongoDB Atlas** (izinkan akses jaringan `0.0.0.0/0` dan gunakan connection string pada `MONGO_URI`).
- **Backend (`server/`):** **Railway** menggunakan [`server/Dockerfile`](./server/Dockerfile) (set *Root Directory* = `server`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`, dan `CLIENT_URL` ke `https://prima-music.vercel.app`).
- **Frontend (`client/`):** **Vercel** menggunakan [`client/vercel.json`](./client/vercel.json) (set *Root Directory* = `client` dan `VITE_API_URL` ke domain Railway).
