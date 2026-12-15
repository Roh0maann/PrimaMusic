# PrimaMusic — Campus Music Request & Playback System

PrimaMusic adalah aplikasi web berbasis **React + Vite** (`client/`), **Node.js + Express + MongoDB + Socket.IO** (`server/`), dan **yt-dlp** untuk pencarian & pemutaran musik kampus secara terkontrol.

---

## Struktur Proyek

```text
primamusic/
├── client/                         # Frontend (React + Vite)
│   ├── src/
│   │   ├── pages/                  # Home, Login, Register, MyRequests, Player, admin/*
│   │   ├── components/             # Button, Card, EmptyState, Layout, NowPlaying, Player, QueueList, QuotaBadge, SearchBar, Toast, TrackItem
│   │   ├── context/                # AuthContext, SocketContext
│   │   ├── hooks/                  # useSocket, useQuota, useYouTubePlayer
│   │   ├── lib/                    # api.js, socket.js
│   │   └── styles/                 # tokens.css, global.css
│   └── vite.config.js              # Proxy /api dan /socket.io ke server Express
├── server/                         # Backend (Node.js + Express)
│   ├── src/
│   │   ├── config/                 # env.js, database.js
│   │   ├── models/                 # User, GuestSession, Track, SongRequest, QueueItem, PlaybackHistory, Blacklist, PlaylistItem, ModerationLog, AuditLog, Setting
│   │   ├── routes/                 # auth, guest, quota, music, requests, queue, player, admin
│   │   ├── controllers/            # Handler HTTP tipis
│   │   ├── services/               # ytdlp.service, request.service, queue.service, player.service, admin.service
│   │   ├── middleware/             # auth, requireRole, guestSession, rateLimit, errorHandler
│   │   ├── sockets/                # Event Socket.IO (queue:updated, player:state, request:status, admin:requests)
│   │   └── seed/                   # Seed akun ADMIN dan setelan awal
│   ├── scripts/                    # migrate-v2.js
│   └── tests/                      # Jest + Supertest + MongoMemoryServer
├── docs/                           # OpenAPI 3.0 & Postman collection
├── .env.example
└── README.md
```

---

## Prasyarat

1. **Node.js** (LTS v20/v22/v24)
2. **MongoDB** (lokal/Atlas, atau `USE_MEMORY_DB=true` untuk in-memory development)
3. **`yt-dlp`** terpasang di `PATH` (atau atur path pada `YTDLP_PATH` di `.env`)

### Instalasi `yt-dlp`
- **Windows**: `winget install yt-dlp.yt-dlp` atau `pip install -U yt-dlp`
- **Linux (Debian/Ubuntu)**: `sudo apt install -y yt-dlp`
- **macOS**: `brew install yt-dlp`

---

## Konfigurasi & Menjalankan Aplikasi

1. Salin `.env.example` menjadi `.env` di root (atau `server/.env`) dan isi `JWT_SECRET` serta `COOKIE_SECRET`.
2. Install dependensi:
   ```bash
   npm install
   npm install --prefix server
   npm install --prefix client
   ```
3. *(Opsional, jika memakai MongoDB persisten)* Seed akun Admin & setelan awal:
   ```bash
   npm run seed
   ```
4. Jalankan server + client secara bersamaan:
   ```bash
   npm run dev
   ```
   - Client berjalan di `http://localhost:5173` dengan proxy `/api` dan `/socket.io` menuju `http://localhost:5000` (single-origin untuk cookie `guest_id`).

---

## Akun Demo Default

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@campus.ac.id` | `password123` |
| **Student** | `student@campus.ac.id` | `password123` |

---

## Pengujian & Build

```bash
npm test          # Menjalankan Jest + Supertest di server/
npm run lint      # Menjalankan oxlint di client/
npm run build     # Build produksi Vite di client/
```
