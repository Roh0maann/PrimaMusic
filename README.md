# 🎵 PrimaMusic — Campus Music Request & Playback System

**PrimaMusic** adalah aplikasi web modern berbasis **MERN Stack** (**MongoDB, Express, React, Node.js**) dengan arsitektur **Decoupled System** yang dirancang khusus untuk radio kampus atau studio musik kampus. Aplikasi ini memungkinkan mahasiswa (maupun tamu) untuk mencari dan me-request lagu yang ingin didengarkan, sementara Admin/Operator di studio memegang kendali penuh atas moderasi, antrean (*live queue*), dan pemutaran lagu secara real-time.

---

## ✨ Fitur Utama

### 🧑‍🎓 Mahasiswa & Tamu (Student / Guest)
- **Registrasi & Login (JWT):** Mahasiswa dapat membuat akun sendiri menggunakan Nama, NIM (`student_id`), Email, dan Password, atau langsung mencoba sebagai *Guest* (via cookie `httpOnly`).
- **Pencarian Lagu YouTube:** Terintegrasi dengan `yt-dlp` untuk mencari lagu berdasarkan judul atau nama artis lengkap dengan thumbnail dan durasi.
- **Request Lagu & Kuota Harian:** Mengirimkan lagu ke antrean studio dengan batas kuota harian (zona waktu WITA) serta perlindungan *rate limiting* & *blacklist*.
- **Live Status:** Memantau status request (*Pending*, *Approved*, *Rejected*, *In Queue*, *Playing*) secara real-time via WebSockets (**Socket.IO**).

### 🎛️ Studio Control (Admin / Operator)
- **Live Now Playing Player:** Menampilkan lagu yang sedang mengudara lengkap dengan progress durasi dan kontrol **Play / Pause / Skip** langsung dari dashboard maupun halaman Player.
- **Moderation Panel:** Meninjau (*Approve / Reject*) semua request lagu yang masuk dari mahasiswa secara real-time.
- **Live Queue Management:** Mengatur urutan antrean lagu berikutnya dan menghapus lagu dari antrean jika diperlukan.
- **Built-in YouTube Player:** Pemutar audio/video terintegrasi langsung di browser Operator untuk memutar antrean studio secara otomatis (lengkap dengan *Playlist Fallback* saat antrean kosong).
- **Blacklist & History:** Memblokir lagu/channel tertentu serta mencatat riwayat pemutaran dan *audit log*.

---

## 🏗️ Arsitektur & Teknologi

| Komponen | Teknologi | Keterangan |
| :--- | :--- | :--- |
| **Frontend** | React.js 19, Vite, Tailwind CSS | SPA terpisah di folder `client/` (deploy di **Vercel**) |
| **Backend API** | Node.js, Express 5, Socket.IO, `yt-dlp` | REST API & WebSocket server di folder `server/` (deploy via Docker di **Railway**) |
| **Database** | MongoDB (Mongoose ODM) | Database NoSQL (**MongoDB Atlas** & `mongodb-memory-server` untuk dev/test) |
| **Autentikasi** | JWT (`jsonwebtoken`), `bcrypt`, Cookie `httpOnly` | Mendukung peran **Guest**, **Student**, dan **Admin** |

---

## 📁 Struktur Proyek

```text
PrimaMusic/
├── client/                                   # Frontend (React + Vite)
│   ├── src/
│   │   ├── pages/                            # Home, Login, Register, MyRequests, Player, admin/*
│   │   ├── components/                       # Komponen UI reusable & pemutar musik
│   │   ├── context/                          # AuthContext, SocketContext
│   │   ├── hooks/                            # useSocket, useQuota, useYouTubePlayer
│   │   └── lib/                              # api.js (Axios), socket.js, format.js
│   ├── vercel.json                           # Konfigurasi SPA rewrite untuk Vercel
│   └── vite.config.js                        # Proxy /api dan /socket.io saat development
├── server/                                   # Backend (Node.js + Express + Socket.IO)
│   ├── src/
│   │   ├── config/                           # env.js, database.js
│   │   ├── models/                           # Skema Mongoose + indexing (User, SongRequest, QueueItem, dll.)
│   │   ├── routes/                           # Endpoint auth, guest, quota, music, requests, queue, player, admin
│   │   ├── controllers/                      # Handler HTTP request/response
│   │   ├── services/                         # Logika bisnis (ytdlp, request, queue, player, admin, moderation)
│   │   ├── middleware/                       # JWT auth, role guard, guestSession, rateLimit, errorHandler
│   │   ├── sockets/                          # Event Socket.IO real-time
│   │   └── seed/                             # Seed akun Admin, Student demo, & pengaturan awal
│   ├── tests/                                # Integration & security tests (Jest + Supertest)
│   └── Dockerfile                            # Image produksi Node.js + python3 + yt-dlp (Railway)
├── docs/                                     # Pusat Dokumentasi & Konfigurasi Referensi
│   ├── .env.example                          # Template environment variables
│   ├── API.md                                # Dokumentasi lengkap REST API & event Socket.IO
│   ├── openapi.yaml                          # Spesifikasi OpenAPI 3.0 (Swagger)
│   └── PrimaMusic-v2.postman_collection.json # Koleksi endpoint siap import ke Postman
└── README.md
```

---

## 📚 Dokumentasi & Referensi (`docs/`)

Seluruh dokumentasi dan template konfigurasi tersimpan rapi di folder [`docs/`](./docs):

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
npm test          # Menjalankan unit & integration test (Jest + Supertest) di server/
npm run lint      # Menjalankan linter (oxlint) di client/
npm run build     # Build produksi Vite di client/
```

---

## 🌐 Ringkasan Deployment (Production)

- **Database:** **MongoDB Atlas** (izinkan akses jaringan `0.0.0.0/0` dan gunakan connection string pada `MONGO_URI`).
- **Backend (`server/`):** **Railway** menggunakan [`server/Dockerfile`](./server/Dockerfile) (set *Root Directory* = `server`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`, dan `CLIENT_URL` ke domain Vercel).
- **Frontend (`client/`):** **Vercel** menggunakan [`client/vercel.json`](./client/vercel.json) (set *Root Directory* = `client` dan `VITE_API_URL` ke domain Railway).
