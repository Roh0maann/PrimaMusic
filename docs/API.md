# Dokumentasi API PrimaMusic (v2.0)

PrimaMusic adalah sistem *Campus Music Request & Playback* berbasis **Node.js + Express + MongoDB + Socket.IO** dengan integrasi **yt-dlp** untuk pencarian dan pengambilan metadata YouTube.

- **Base URL (Development):** `http://localhost:5000/api`
- **Proxy Frontend (Vite):** `/api` dan `/socket.io` diteruskan ke `http://localhost:5000`
- **Spesifikasi OpenAPI 3.0:** [`docs/openapi.yaml`](./openapi.yaml)
- **Koleksi Postman:** [`docs/PrimaMusic-v2.postman_collection.json`](./PrimaMusic-v2.postman_collection.json)

---

## Daftar Isi

1. [Autentikasi & Identitas](#autentikasi--identitas)
2. [Format Response & Error](#format-response--error)
3. [Rate Limiting](#rate-limiting)
4. [Endpoint API](#endpoint-api)
   - [Health Check](#health-check)
   - [Authentication (`/api/auth`)](#authentication-apiauth)
   - [Guest Session (`/api/guest`)](#guest-session-apiguest)
   - [Quota (`/api/quota`)](#quota-apiquota)
   - [Music (`/api/music`)](#music-apimusic)
   - [Song Requests (`/api/requests`)](#song-requests-apirequests)
   - [Queue (`/api/queue`)](#queue-apiqueue)
   - [Player (`/api/player`)](#player-applayer)
   - [Admin (`/api/admin`)](#admin-apiadmin)
5. [Real-Time Events (Socket.IO)](#real-time-events-socketio)

---

## Autentikasi & Identitas

PrimaMusic mendukung 3 jenis aktor:

| Aktor | Mekanisme Autentikasi | Keterangan |
| :--- | :--- | :--- |
| **Guest** | Cookie `guest_id` (signed `httpOnly`) | Dibuat otomatis saat `POST /api/guest/session` atau `POST /api/requests` jika belum ada JWT. |
| **Student** | Header `Authorization: Bearer <token>` | Token JWT didapatkan dari `POST /api/auth/register` atau `POST /api/auth/login`. |
| **Admin** | Header `Authorization: Bearer <token>` | Token JWT milik akun dengan `role: "ADMIN"`. |

> **Catatan Cookie Guest:** Pastikan client mengirimkan kredensial (`credentials: 'include'` / `withCredentials: true`) agar cookie `guest_id` tersimpan dan terkirim otomatis.

---

## Format Response & Error

### Response Sukses
```json
{
  "success": true,
  "data": { ... }
}
```
Beberapa endpoint juga mengembalikan field tambahan seperti `message`, `cached`, `count`, atau `created`.

### Response Error
```json
{
  "success": false,
  "message": "Pesan error yang deskriptif.",
  "code": "ERROR_CODE"
}
```
*(Field `code` bersifat opsional tergantung jenis error.)*

### Kode Status HTTP Umum
- `200 OK` — Permintaan berhasil.
- `201 Created` — Resource baru berhasil dibuat.
- `400 Bad Request` — Validasi input gagal / parameter tidak valid.
- `401 Unauthorized` — Token tidak ada/tidak valid, kredensial salah, atau cookie `guest_id` rusak.
- `403 Forbidden` — Role tidak mencukupi (bukan `ADMIN`), akun disuspend, request ditutup, atau lagu masuk blacklist.
- `404 Not Found` — Route atau resource tidak ditemukan.
- `409 Conflict` — Konflik state/data (email/NIM sudah terdaftar, duplikat di antrean/playlist, antrean penuh, lagu baru saja diputar).
- `429 Too Many Requests` — Kuota harian habis, cooldown aktif, atau terkena rate limit.
- `502 Bad Gateway` / `504 Gateway Timeout` — Kegagalan atau timeout dari `yt-dlp`.

---

## Rate Limiting

Rate limiter diterapkan per identitas (User ID / Guest ID) dan per IP dalam jendela waktu 1 menit (`windowMs = 60000` ms, dapat dikonfigurasi via `.env`). Jika terlampaui, server mengembalikan `429` dengan header `Retry-After` dan `code: "RATE_LIMITED"`.

| Limiter | Endpoint | Default / Identitas | Default / IP |
| :--- | :--- | :--- | :--- |
| `authRateLimiter` | `POST /api/auth/register`, `POST /api/auth/login` | 30 req/menit | 100 req/menit |
| `searchRateLimiter` | `GET /api/music/search` | 20 req/menit | 120 req/menit |
| `requestRateLimiter` | `POST /api/requests` | 15 req/menit | 150 req/menit |

---

## Endpoint API

### Health Check

#### `GET /api/health`
Mengecek status kesehatan server.
- **Akses:** Public
- **Response `200`:**
  ```json
  {
    "status": "ok",
    "uptime": 123.45,
    "version": "2.0.0"
  }
  ```

---

### Authentication (`/api/auth`)

#### `POST /api/auth/register`
Mendaftarkan akun Mahasiswa baru (`role: "STUDENT"`).
- **Akses:** Public (Rate limited: `authRateLimiter`)
- **Request Body:**
  ```json
  {
    "name": "Budi Santoso",
    "email": "budi@campus.ac.id",
    "student_id": "202301001",
    "password": "password123"
  }
  ```
  - `password` minimal 6 karakter, `student_id` minimal 3 karakter.
- **Response `201`:**
  ```json
  {
    "success": true,
    "data": {
      "_id": "65f...",
      "name": "Budi Santoso",
      "email": "budi@campus.ac.id",
      "student_id": "202301001",
      "role": "STUDENT",
      "token": "eyJhbGciOiJIUzI1NiIs..."
    }
  }
  ```
- **Error:** `400` (validasi gagal), `409` (email atau NIM sudah terdaftar).

#### `POST /api/auth/login`
Login Mahasiswa atau Admin.
- **Akses:** Public (Rate limited: `authRateLimiter`)
- **Request Body:**
  ```json
  {
    "email": "admin@campus.ac.id",
    "password": "password123"
  }
  ```
- **Response `200`:** Sama seperti response `register` (mengembalikan profil dan `token` JWT).
- **Error:** `400` (email/password kosong), `401` (kredensial salah), `403` (akun disuspend).

#### `POST /api/auth/logout`
Mencatat audit log logout untuk pengguna aktif.
- **Akses:** Authenticated (`STUDENT` / `ADMIN`)
- **Response `200`:**
  ```json
  {
    "success": true,
    "message": "Logged out successfully."
  }
  ```

#### `GET /api/auth/me`
Mengambil profil pengguna yang sedang login.
- **Akses:** Authenticated (`STUDENT` / `ADMIN`)
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "_id": "65f...",
      "name": "Budi Santoso",
      "email": "budi@campus.ac.id",
      "student_id": "202301001",
      "role": "STUDENT",
      "status": "ACTIVE"
    }
  }
  ```

---

### Guest Session (`/api/guest`)

#### `POST /api/guest/session`
Membuat atau memvalidasi cookie `guest_id` (signed `httpOnly`) untuk pengguna tamu.
- **Akses:** Public
- **Response `200` (existing) / `201` (new):**
  ```json
  {
    "success": true,
    "created": true,
    "data": {
      "guest_id": "550e8400-e29b-41d4-a716-446655440000",
      "quota_date": "2026-12-20",
      "request_count": 0,
      "last_request_at": null
    }
  }
  ```
- **Error:** `401` jika cookie `guest_id` tidak valid atau telah dimodifikasi (*tampered*).

---

### Quota (`/api/quota`)

#### `GET /api/quota`
Mengambil informasi sisa kuota harian (berdasarkan zona waktu WITA), status cooldown, dan status operasional request lagu.
- **Akses:** Public / Optional Auth (membaca JWT atau cookie `guest_id`)
- **Response `200`:** Mengembalikan objek status kuota, batas harian, sisa cooldown dalam detik, dan status jendela request (`OPEN` / `CLOSED` / `SCHEDULED`).

---

### Music (`/api/music`)

#### `GET /api/music/search`
Mencari lagu di YouTube menggunakan `yt-dlp` (hasil di-cache di memori dengan TTL).
- **Akses:** Public (Rate limited: `searchRateLimiter`)
- **Query Parameters:**
  - `q` *(wajib)* — Kata kunci pencarian.
  - `limit` *(opsional)* — Jumlah maksimum hasil.
- **Response `200`:**
  ```json
  {
    "success": true,
    "cached": false,
    "count": 10,
    "data": [
      {
        "video_id": "dQw4w9WgXcQ",
        "title": "Rick Astley - Never Gonna Give You Up",
        "channel": "Rick Astley",
        "thumbnail": "https://...",
        "duration": 213
      }
    ]
  }
  ```
- **Error:** `400`, `429`, `502`, `504`.

#### `GET /api/music/{videoId}`
Mengambil metadata lengkap track berdasarkan YouTube `videoId` (11 karakter). Data disimpan/di-cache ke koleksi `Track`.
- **Akses:** Public
- **Path Parameter:** `videoId` (11 karakter ID video YouTube)
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "_id": "65f...",
      "video_id": "dQw4w9WgXcQ",
      "title": "...",
      "channel": "...",
      "thumbnail": "...",
      "duration": 213,
      "embeddable": true,
      "age_limit": 0,
      "provider": "youtube"
    }
  }
  ```
- **Error:** `404` jika `videoId` tidak valid atau video tidak tersedia.

---

### Song Requests (`/api/requests`)

#### `POST /api/requests`
Mengajukan request lagu baru. Jika pemanggil belum memiliki JWT maupun cookie `guest_id`, sesi guest akan dibuat otomatis.
- **Akses:** Guest atau Student (Rate limited: `requestRateLimiter`)
- **Request Body:**
  ```json
  {
    "video_id": "dQw4w9WgXcQ"
  }
  ```
- **Response `201`:** Mengembalikan dokumen `SongRequest` (beserta status `PENDING` atau langsung `APPROVED` jika mode moderasi `AUTO`/`HYBRID`).
- **Error:** `400` (validasi/durasi melebihi batas/tidak embeddable), `403` (request ditutup/di luar jadwal atau terkena blacklist), `409` (duplikat di antrean atau baru saja diputar), `429` (kuota harian habis atau cooldown aktif).

#### `GET /api/requests/my`
Melihat daftar request milik pengguna saat ini (berdasarkan JWT atau cookie `guest_id`).
- **Akses:** Guest atau Student
- **Response `200`:** `{ "success": true, "data": [ ... ] }`

#### `GET /api/requests/{id}`
Melihat detail satu request lagu.
- **Akses:** Pemilik request (Guest/Student) atau `ADMIN`
- **Response `200`:** `{ "success": true, "data": { ... } }`
- **Error:** `403` (bukan pemilik), `404` (tidak ditemukan).

#### `DELETE /api/requests/{id}`
Membatalkan request lagu milik sendiri (jika status masih memungkinkan untuk dibatalkan).
- **Akses:** Pemilik request (Guest/Student)
- **Response `200`:** `{ "success": true, "data": { ... } }`
- **Error:** `404`, `409` (status request tidak dapat dibatalkan).

---

### Queue (`/api/queue`)

#### `GET /api/queue`
Mengambil daftar antrean lagu yang berstatus `WAITING` (diurutkan berdasarkan `priority` menurun, `position` menaik, `created_at` menaik).
- **Akses:** Public
- **Response `200`:** `{ "success": true, "data": [ ... ] }`

#### `POST /api/queue`
Menambahkan lagu ke antrean secara manual oleh Admin tanpa melalui request.
- **Akses:** `ADMIN`
- **Request Body:**
  ```json
  {
    "video_id": "dQw4w9WgXcQ",
    "priority": 0
  }
  ```
  - `priority` *(opsional, default: `0`)*.
- **Response `201`:** Mengembalikan item antrean yang dibuat dan memancarkan event `queue:updated`.
- **Error:** `400`, `409` (antrean penuh sesuai `max_queue_length`).

#### `PATCH /api/queue/reorder`
Mengubah urutan antrean secara massal (*bulk reorder*).
- **Akses:** `ADMIN`
- **Request Body:**
  ```json
  {
    "ordered_ids": ["65f001...", "65f002...", "65f003..."]
  }
  ```
- **Response `200`:** Mengembalikan daftar antrean terbaru (`WAITING`) dan memancarkan event `queue:updated`.

#### `PATCH /api/queue/{id}`
Memperbarui posisi, prioritas, status, atau aksi cepat pada satu item antrean.
- **Akses:** `ADMIN`
- **Request Body (semua opsional):**
  ```json
  {
    "action": "play_next",
    "position": 1,
    "priority": 10,
    "status": "WAITING"
  }
  ```
  - `action`: `"play_next"` | `"move_up"` | `"move_down"`
  - `position`: angka `>= 1`
  - `priority`: angka
  - `status`: `"WAITING"` | `"PLAYING"` | `"PLAYED"` | `"SKIPPED"` | `"FAILED"`
- **Response `200`:** Mengembalikan daftar antrean terbaru dan memancarkan event `queue:updated`.

#### `DELETE /api/queue/{id}`
Menghapus item dari antrean. Jika item berasal dari `SongRequest`, status request terkait diubah menjadi `SKIPPED`.
- **Akses:** `ADMIN`
- **Response `200`:** Mengembalikan daftar antrean terbaru dan memancarkan event `queue:updated`.

---

### Player (`/api/player`)

#### `GET /api/player/current`
Mengambil state pemutar musik saat ini (*Now Playing*).
- **Akses:** Public
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "status": "PLAYING",
      "track": {
        "_id": "65f...",
        "video_id": "dQw4w9WgXcQ",
        "title": "...",
        "channel": "...",
        "thumbnail": "...",
        "duration": 213
      },
      "queue_item_id": "65f...",
      "request_id": "65f...",
      "requested_by": "Budi Santoso",
      "elapsed_seconds": 42,
      "source": "QUEUE"
    }
  }
  ```
  - `status`: `"IDLE"` | `"PLAYING"` | `"PAUSED"`
  - `source`: `"IDLE"` | `"QUEUE"` | `"PLAYLIST"`

#### `POST /api/player/play`
Memulai pemutaran dari antrean (atau *Campus Playlist* jika antrean kosong).
- **Akses:** `ADMIN`
- **Response `200`:** Mengembalikan state player terbaru dan memancarkan `player:state`.

#### `POST /api/player/pause`
Menjeda pemutaran lagu yang sedang berjalan.
- **Akses:** `ADMIN`
- **Response `200`:** Mengembalikan state player terbaru (`status: "PAUSED"`).

#### `POST /api/player/resume`
Melanjutkan pemutaran lagu yang sedang dijeda.
- **Akses:** `ADMIN`
- **Response `200`:** Mengembalikan state player terbaru (`status: "PLAYING"`).

#### `POST /api/player/skip`
Melewati lagu yang sedang diputar (`outcome: "SKIPPED"`) dan otomatis memajukan ke lagu berikutnya.
- **Akses:** `ADMIN`
- **Response `200`:** Mengembalikan state player terbaru.

#### `POST /api/player/ended`
Melaporkan bahwa lagu telah selesai diputar oleh Campus Player (`outcome: "PLAYED"`), lalu otomatis memutar lagu berikutnya.
- **Akses:** `ADMIN`
- **Response `200`:** Mengembalikan state player terbaru.

#### `POST /api/player/error`
Melaporkan error pemutaran dari YouTube embed (`outcome: "FAILED"`), lalu otomatis melewati ke lagu berikutnya.
- **Akses:** `ADMIN`
- **Request Body (opsional):**
  ```json
  {
    "code": 150,
    "message": "Video cannot be embedded"
  }
  ```
- **Response `200`:** Mengembalikan state player terbaru.

---

### Admin (`/api/admin`)

Semua endpoint di bawah `/api/admin` memerlukan autentikasi JWT dengan `role: "ADMIN"`.

#### Moderasi Request

- **`GET /api/admin/requests`** — Daftar antrean moderasi.
  - Query parameter opsional: `status` (misal: `PENDING`, `APPROVED`, `REJECTED`).
- **`POST /api/admin/requests/{id}/approve`** — Menyetujui request dan memasukkannya ke antrean.
  - Body opsional: `{ "reason": "Disetujui" }`
- **`POST /api/admin/requests/{id}/reject`** — Menolak request.
  - Body opsional: `{ "reason": "Tidak sesuai aturan kampus" }`

#### Pengaturan & Jadwal

- **`GET /api/admin/settings`** — Mengambil konfigurasi sistem aktif.
- **`PATCH /api/admin/settings`** — Memperbarui konfigurasi sistem.
  - Field yang diizinkan:
    - `guest_request_limit` *(number, min 0)*
    - `student_request_limit` *(number, min 0)*
    - `guest_cooldown_minutes` *(number, min 0)*
    - `student_cooldown_minutes` *(number, min 0)*
    - `recently_played_minutes` *(number, min 0)*
    - `max_track_duration_seconds` *(number, min 1)*
    - `max_queue_length` *(number, min 1)*
    - `moderation_mode`: `"STRICT"` | `"HYBRID"` | `"AUTO"`
    - `age_restricted_policy`: `"AUTO_REJECT"` | `"MANUAL_REVIEW"`
    - `request_status`: `"OPEN"` | `"CLOSED"` | `"SCHEDULED"`
    - `schedule`: array objek `{ "day": "MON", "start_time": "08:00", "end_time": "17:00" }` (`day`: `SUN`..`SAT` atau `0`..`6`, format jam `HH:mm`).

#### Blacklist

- **`GET /api/admin/blacklists`** — Melihat semua entri blacklist.
- **`POST /api/admin/blacklists`** — Menambah entri blacklist.
  - Request Body:
    ```json
    {
      "type": "VIDEO",
      "reference_id": "dQw4w9WgXcQ",
      "name": "Judul Video",
      "reason": "Alasan pemblokiran"
    }
    ```
    - `type`: `"VIDEO"` | `"CHANNEL"` | `"KEYWORD"`
    - `reference_id`: wajib 11-karakter `video_id` jika `type === "VIDEO"`.
    - `name`: wajib diisi.
- **`DELETE /api/admin/blacklists/{id}`** — Menghapus entri blacklist berdasarkan ID.

#### Campus Playlist (Auto-Fallback)

- **`GET /api/admin/playlist`** — Melihat daftar lagu pada *Campus Playlist*.
- **`POST /api/admin/playlist`** — Menambahkan lagu ke *Campus Playlist*.
  - Request Body: `{ "video_id": "dQw4w9WgXcQ", "active": true }`
- **`PATCH /api/admin/playlist/{id}`** — Mengaktifkan/menonaktifkan item playlist.
  - Request Body: `{ "active": false }`
- **`DELETE /api/admin/playlist/{id}`** — Menghapus item dari *Campus Playlist*.

#### Riwayat & Audit Log

- **`GET /api/admin/history/playback`** — Riwayat pemutaran lagu.
  - Query opsional: `limit` *(default: `50`, maks: `200`)*.
- **`GET /api/admin/history/moderation`** — Riwayat keputusan moderasi.
  - Query opsional: `limit` *(default: `50`, maks: `200`)*.
- **`GET /api/admin/audit-logs`** — Log audit aktivitas sistem.
  - Query opsional: `limit` *(default: `100`, maks: `300`)*, `action`, `actor_type`.

---

## Real-Time Events (Socket.IO)

Server Socket.IO berjalan pada origin yang sama dengan Express (`http://localhost:5000`).

### Autentikasi & Room
Saat terhubung, server otomatis memasukkan socket ke room sesuai identitas:
- **Student / Admin:** Kirim token JWT melalui `socket.handshake.auth.token` atau header `Authorization: Bearer <token>`.
  - Masuk room `user:<userId>`
  - Jika `role === "ADMIN"`, juga masuk room `admin`
- **Guest:** Mengirim cookie `guest_id` pada handshake.
  - Masuk room `guest:<guestId>`

### Daftar Event Server → Client

| Event | Target | Payload | Keterangan |
| :--- | :--- | :--- | :--- |
| `queue:updated` | Broadcast (semua client) | `{ queue: [...], timestamp }` | Dipancarkan saat antrean berubah (tambah, reorder, update, hapus, advance). |
| `player:state` | Broadcast (semua client) | `{ status, track, queue_item_id, request_id, requested_by, elapsed_seconds, source, timestamp }` | Dipancarkan saat status player berubah (play, pause, resume, skip, ended, error). |
| `request:status` | Room `user:<id>` atau `guest:<id>` | `{ request_id, status, moderation_reason, track, timestamp }` | Memberitahu pemohon saat status request berubah (disetujui, ditolak, diputar, dilewati). |
| `admin:requests` | Room `admin` | `{ ..., timestamp }` | Memberitahu dashboard Admin saat ada request baru atau pembaruan moderasi. |
