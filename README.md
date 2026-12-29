# SortirTani — Analisis Merge Sort (Iteratif & Rekursif)

Aplikasi web modular untuk mengurutkan dataset **Crop Recommendation** (2.200 sampel, 22 label tanaman) menggunakan **Merge Sort Rekursif (Top-Down)** dan **Merge Sort Iteratif (Bottom-Up)** dengan dukungan **tie-breaker** (bawaan: `rainfall` lalu `temperature`).

Dibuat untuk **Tugas Besar Analisis Kompleksitas Algoritma (AKA) — Kelompok 12**, Universitas Telkom Purwokerto:
- Kasih Pratama Damanik (`109102500009`)
- Azril Pratama Nugroho (`109102500020`)
- Satria Aji Maulana (`109102500023`)

---

## Struktur Folder (Kode Terpisah)

```text
sortirtani/
├── index.html                  # Struktur HTML semantik (tanpa CSS/JS inline)
├── vercel.json                 # Konfigurasi header & deployment Vercel
├── package.json                # Skrip lokal (npm run dev / npm run benchmark)
├── data/
│   └── Crop_recommendation.csv # Dataset bawaan (2.200 baris, 22 tanaman)
├── css/
│   ├── styles.css              # Design system, tipografi, header, layout responsif
│   └── components.css          # Komponen kontrol, tabel, grafik, kode, & toast
├── js/
│   ├── algorithms.js           # merge(), mergeSortRekursif(), mergeSortIteratif()
│   ├── dataset.js              # Parser CSV, loader data, & 4 generator data uji
│   ├── analytics.js            # Rentang kondisi dominan tanaman & regresi R²
│   ├── benchmark.js            # Penguji running time (median 9×, min 10 ms)
│   ├── charts.js               # Grafik Canvas High-DPI (line & range chart)
│   ├── reference-data.js       # Data referensi Node.js Lampiran 3 laporan
│   ├── ui.js                   # Manipulasi DOM, pagination, tooltip, ekspor CSV
│   └── app.js                  # Controller utama yang menghubungkan semua modul
└── scripts/
    └── benchmark-node.js       # Reproduksi benchmark langsung di terminal Node.js
```

---

## Fitur Utama

1. **Pengurutan Data** — Urutkan berdasarkan `rainfall` dengan `temperature` sebagai tie-breaker (bisa diganti ke atribut lain: `N`, `P`, `K`, `humidity`, `ph`), pilih arah menaik/menurun, bandingkan versi Rekursif dan Iteratif sekaligus, filter per tanaman, unggah CSV kustom, dan ekspor CSV hasil urut.
2. **Rentang Tanaman** — Visualisasi sebaran kondisi dominan (Min, Q1–Q3, Median, Max) untuk seluruh 22 jenis tanaman langsung dari hasil Merge Sort, dengan tombol lompat ke data mentah tiap tanaman.
3. **Uji Running Time** — Pengujian langsung di peramban untuk ukuran `n = 1` hingga `10.000` pada 4 kondisi data (*Acak*, *Hampir terurut*, *Sudah terurut*, *Terburuk interleaved*), dilengkapi perbandingan garis referensi Node.js, kurva model `c·n log n` vs `c·n²`, dan tabel R².
4. **Analisis & Kode** — Tabel kompleksitas teoretis, ringkasan hasil uji laporan (`n = 10.000`), potongan kode algoritma dengan tombol salin, dan identitas kelompok.

---

## Menjalankan di Lokal

Karena menggunakan ES Modules dan `fetch('./data/Crop_recommendation.csv')`, jalankan melalui server lokal (jangan dibuka langsung dengan `file://`):

```bash
cd sortirtani
npm run dev
```

Lalu buka `http://localhost:3000`.

Atau dengan Python:

```bash
cd sortirtani
python3 -m http.server 3000
```

Untuk mereproduksi pengujian di Node.js:

```bash
npm run benchmark
```

---

## Cara Deploy ke Vercel

Proyek ini adalah aplikasi statis murni tanpa proses build rumit, sehingga sangat cepat dan aman saat di-deploy ke Vercel.

### Opsi 1 — Lewat GitHub (Paling Mudah)
1. Buat repositori baru di GitHub, lalu unggah (push) seluruh isi folder `sortirtani/` ke repositori tersebut.
2. Buka [vercel.com](https://vercel.com), login, lalu klik **Add New → Project**.
3. Pilih repositori GitHub `sortirtani`.
4. Pada pengaturan build:
   - **Framework Preset**: `Other`
   - **Build Command**: *(kosongkan)*
   - **Output Directory**: `.` (atau biarkan bawaan)
5. Klik **Deploy** — dalam beberapa detik aplikasi langsung aktif dengan URL `https://nama-proyek.vercel.app`.

### Opsi 2 — Lewat Vercel CLI
```bash
npm i -g vercel
cd sortirtani
vercel
```
Ikuti instruksi di terminal, lalu jalankan `vercel --prod` untuk deployment produksi.
