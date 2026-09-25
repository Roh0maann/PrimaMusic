# 🎵 PrimaMusic - Campus Music Request System

PrimaMusic adalah aplikasi web modern berbasis MERN Stack (MongoDB, Express, React, Node.js) yang dirancang khusus untuk radio kampus atau studio musik kampus. Aplikasi ini memungkinkan mahasiswa untuk mencari dan me-*request* lagu yang ingin didengarkan, sementara Operator di studio memegang kendali penuh atas antrean (live queue) dan pemutaran lagu.

---

## ✨ Fitur Utama

### 🧑‍🎓 Mahasiswa (Student)
- **Registrasi & Login**: Mahasiswa dapat membuat akun sendiri menggunakan Nama, NIM, Email, dan Password.
- **Pencarian Lagu**: Terintegrasi langsung dengan **iTunes API**. Mahasiswa dapat mencari lagu berdasarkan judul atau nama artis, dilengkapi dengan cover album resolusi tinggi.
- **Request Lagu**: Mengirimkan lagu ke antrean studio untuk disetujui oleh Operator.
- **Live Status**: Memantau status request (Pending, Approved, Rejected, In Queue, Playing) secara *real-time* via WebSockets (Socket.IO).

### 🎛️ Studio Control (Operator)
- **Live Now Playing Player**: Menampilkan lagu yang sedang mengudara lengkap dengan animasi *vinyl disc* berputar dan durasi lagu. Tombol Play/Pause/Skip tersedia langsung di dashboard.
- **Moderation Panel**: Meninjau (Approve/Reject) semua request lagu yang masuk dari mahasiswa secara real-time.
- **Live Queue Management**: Melihat antrean lagu berikutnya dan dapat menghapus lagu dari antrean jika diperlukan.
- **Built-in Audio Player**: Ketika Operator menekan *Play*, lagu akan benar-benar diputar langsung dari browser Operator ke sistem audio studio (menggunakan 30-detik *high-quality preview* bawaan iTunes).

---

## 🛠️ Teknologi yang Digunakan

### Frontend
- **React.js (Vite)**
- **Tailwind CSS** (Styling & Animasi)
- **Lucide React** (Ikon UI)
- **Socket.IO Client** (Real-time update)
- **React Router DOM** (Navigasi halaman)

### Backend
- **Node.js & Express.js**
- **MongoDB & Mongoose** (Database & ODM)
- **Socket.IO** (Real-time event broadcasting)
- **Bcrypt & JSON Web Token (JWT)** (Autentikasi & Keamanan)
- **MongoDB Memory Server** (Database in-memory untuk mode development/testing)

---

## 🚀 Panduan Instalasi & Menjalankan Lokal

### Prasyarat
- Node.js (Disarankan versi LTS v20 atau v24)
- NPM atau Yarn

### 1. Kloning / Persiapan Repositori
Buka terminal dan arahkan ke folder proyek ini.

### 2. Instalasi Dependensi Backend
```bash
cd backend
npm install
```

### 3. Instalasi Dependensi Frontend
Buka terminal baru:
```bash
cd frontend
npm install
```

### 4. Konfigurasi Environment Variables (`.env`)
Di folder `backend`, pastikan ada file `.env` dengan isi sebagai berikut:
```env
PORT=5000
# Mode development menggunakan In-Memory MongoDB agar bisa langsung jalan
USE_MEMORY_DB=true
MONGO_URI=mongodb+srv://<username>:<password>@cluster0.s2vklrp.mongodb.net/campus_music_db?retryWrites=true&w=majority&appName=Cluster0
JWT_SECRET=supersecretkey123_primamusic_2024
MUSIC_PROVIDER_API_KEY=itunes
NODE_OPTIONS=--openssl-legacy-provider
```

### 5. Menjalankan Aplikasi
Buka dua terminal terpisah:

**Terminal 1 (Backend):**
```bash
cd backend
npm run dev
```
*(Backend akan berjalan di port `5000`)*

**Terminal 2 (Frontend):**
```bash
cd frontend
npm run dev
```
*(Frontend akan berjalan di port `5173` atau yang disesuaikan oleh Vite)*

---

## ☁️ Panduan Publish ke Production (MongoDB Atlas)

Secara default di komputer lokal Anda, aplikasi menggunakan **In-Memory MongoDB**. Ini berarti setiap kali server dimatikan, semua lagu dan request akan hilang.

Untuk mengaktifkan penyimpanan permanen ke **MongoDB Atlas**:
1. Login ke dashboard [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Di menu kiri bawah, pilih **Network Access**.
3. Klik **Add IP Address** -> Pilih **ALLOW ACCESS FROM ANYWHERE** (`0.0.0.0/0`) lalu Confirm.
4. Buka file `backend/.env` di project ini, lalu ubah konfigurasi menjadi `false`:
   ```env
   USE_MEMORY_DB=false
   ```
5. Restart server Node.js Anda. Data sekarang akan disimpan permanen ke internet!

---

## 👤 Akun Demo & Default
Jika menggunakan mode `USE_MEMORY_DB=true`, sistem akan otomatis membuatkan akun demo berikut setiap kali server dinyalakan:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Operator** | `operator@campus.ac.id` | `password123` |
| **Student** | `student@campus.ac.id` | `password123` |

*(Note: Untuk role Mahasiswa, Anda juga dapat membuat akun baru melalui halaman Registrasi di aplikasi).*
