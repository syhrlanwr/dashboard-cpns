# Dashboard Formasi CASN Nasional 2026

> **Catatan:** Ini adalah **projek iseng** yang dibuat karena kurang sreg dengan UI/UX portal resmi BKN, mulai dari filter yang terasa kaku, tampilan kualifikasi pendidikan & persyaratan yang kurang nyaman dibaca, sampai belum adanya fitur membandingkan beberapa formasi sekaligus, filter kelayakan usia/gaji, maupun catatan pribadi.

> **Disclaimer:** Aplikasi ini **bukan** layanan resmi BKN dan tidak berafiliasi dengan instansi pemerintah mana pun. Seluruh data formasi dan jadwal seleksi bersumber dari endpoint publik resmi SSCASN BKN (`api-rekrutmen.bkn.go.id`) khusus untuk event **Seleksi CASN Nasional 2026**.

---

## Tampilan Aplikasi

### 1. Eksplorasi Formasi
![Eksplorasi Formasi](1.png)

### 2. Ringkasan Kuota & Gaji per Instansi
![Ringkasan Instansi](2.png)

### 3. Jadwal & Tahapan Seleksi
![Jadwal Seleksi](3.png)

### 4. Perbandingan 2–3 Formasi Berdampingan
![Perbandingan Formasi](4.png)

---

## Fitur Utama

* **Pencarian & Filter Lengkap**:
  * Pencarian teks bebas (jabatan, instansi, jurusan pendidikan, lokasi, kode jabatan).
  * Dropdown *searchable* untuk **Instansi**, **Kualifikasi Pendidikan**, **Jenis Formasi**, dan **Lokasi Formasi**.
  * Filter kelayakan **Usia Anda** (otomatis mencocokkan `usia_min`–`usia_max`) dan **Rentang Gaji Minimal**.
  * Pengurutan berdasarkan Kuota Terbanyak, Gaji Tertinggi, Jabatan (A–Z), atau Instansi (A–Z).
* **Panel Detail Bertab**:
  * **Ringkasan & Tugas**: kuota kebutuhan, rentang penghasilan, lokasi penempatan, batas usia, daftar kualifikasi pendidikan, dan deskripsi pekerjaan.
  * **Persyaratan**: daftar syarat dokumen bernomor tanpa kotak scroll ganda.
  * **Catatan**: catatan pribadi per formasi.
* **Bandingkan Hingga 3 Formasi**:
  * Pilih maksimal 3 formasi untuk membandingkan kuota, gaji, batas usia, lokasi, pendidikan, dan daftar persyaratan lengkap secara berdampingan.
* **Ringkasan Instansi & Jadwal Seleksi**:
  * Visualisasi kuota dan rentang gaji per instansi (klik kartu untuk langsung memfilter formasi instansi tersebut).
  * Timeline tahapan seleksi per instansi dengan status otomatis (*Berlangsung*, *Selesai*, *Akan Datang*) dan tautan resmi instansi.
* **Siap Akses Publik Tanpa Login**:
  * Favorit dan catatan pribadi disimpan langsung di `localStorage` browser masing-masing pengunjung sehingga tidak saling menimpa.
  * Tersedia fitur **Backup** & **Pulihkan** (`.json`) untuk memindahkan favorit dan catatan antar perangkat, serta **Unduh Data** (`.csv`) untuk hasil filter aktif.
* **Tema Terang & Gelap**:
  * Mendukung Light Mode (*Deep Botanical Lime*) dan Dark Mode (*Deep Forest Slate*), responsif untuk mobile, tablet, dan desktop.

---

## Arsitektur Teknis

* **Frontend**: Vite 8, Svelte 5, Tailwind CSS v4, DaisyUI 5, Lucide Icons (`@lucide/svelte`).
* **Backend Proxy & Cache**: Middleware Vite ([vite.config.js](vite.config.js)) + `node:sqlite` ([server/db.js](server/db.js)):
  * Mengambil data dari `api-rekrutmen.bkn.go.id` menggunakan koneksi IPv4 dengan header `Origin: https://sscasn.bkn.go.id`.
  * Menyaring data di sisi server khusus `Seleksi CASN Nasional 2026`.
  * Menyimpan cache di SQLite lokal (`data/casn2026.sqlite`, mode `WAL`) dengan TTL 15 menit, request coalescing untuk cache miss konkuren, serta warm buffer terkompresi `gzip` (~2.71 MB menjadi ~139 KB).

---

## Prasyarat & Cara Menjalankan

* **Node.js** `v22.5+` (direkomendasikan `v24+` / `v26+`, menggunakan modul bawaan `node:sqlite`)
* **pnpm**

```bash
# 1. Masuk ke direktori proyek
cd dashboard-cpns

# 2. Pasang dependensi
pnpm install

# 3. Jalankan mode development
pnpm dev

# 4. Atau build dan jalankan mode preview produksi
pnpm build
pnpm preview
```

---

## Struktur Proyek

```text
├── public/
│   ├── favicon.svg
│   ├── robots.txt
│   └── sitemap.xml
├── server/
│   └── db.js                  # Skema & akses SQLite (cache formasi & jadwal)
├── src/
│   ├── App.svelte             # State utama, navigasi tab, & modal
│   ├── app.css                # Konfigurasi Tailwind v4 & tema DaisyUI
│   ├── main.js                # Entry point Svelte
│   └── lib/
│       ├── CompareModal.svelte
│       ├── DetailPanel.svelte
│       ├── FilterBar.svelte
│       ├── FormasiList.svelte
│       ├── InstansiAnalytics.svelte
│       ├── KpiSummary.svelte
│       ├── SearchableSelect.svelte
│       ├── TahapanView.svelte
│       └── formatters.js
├── index.html                 # Meta SEO, Open Graph, JSON-LD, & Google Fonts
├── svelte.config.js
└── vite.config.js             # Proxy IPv4, gzip compression, & SQLite cache
```
