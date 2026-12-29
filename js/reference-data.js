/**
 * Data Referensi Laporan Kelompok 12 — SortirTani
 *
 
 * Pengujian referensi dijalankan pada Node.js 22.24.0, Intel Xeon 2,30 GHz,
 * atribut curah hujan (rainfall), median dari 9 pengukuran.
 */

export const GROUP_INFO = {
  appName: 'SortirTani',
  title: 'Pengurutan Data Rekomendasi Tanaman pada Precision Agriculture dengan Merge Sort Iteratif dan Rekursif',
  course: 'Analisis Kompleksitas Algoritma (AKA)',
  institution: 'Program Studi S-1 Sains Data · Fakultas Informatika · Universitas Telkom Purwokerto',
  lecturer: 'Diah Septiani, S.Kom., M.C.S(AI)',
  year: '2026',
  members: [
    { name: 'Kasih Pratama Damanik', nim: '109102500009' },
    { name: 'Azril Pratama Nugroho', nim: '109102500020' },
    { name: 'Satria Aji Maulana', nim: '109102500023' },
  ],
};

export const THEORETICAL_TABLE = [
  { aspect: 'Waktu Terbaik (Best Case)', recursive: 'Θ(n log n)', iterative: 'Θ(n log n)', note: 'Tetap membagi dan menggabung seluruh data' },
  { aspect: 'Waktu Rata-Rata (Average Case)', recursive: 'Θ(n log n)', iterative: 'Θ(n log n)', note: 'Stabil di semua distribusi data acak' },
  { aspect: 'Waktu Terburuk (Worst Case)', recursive: 'Θ(n log n)', iterative: 'Θ(n log n)', note: 'Tidak mengalami degenerasi ke O(n²)' },
  { aspect: 'Memori Data Tambahan', recursive: 'O(n)', iterative: 'O(n)', note: 'Array buffer untuk prosedur merge()' },
  { aspect: 'Tumpukan Rekursi (Call Stack)', recursive: 'O(log n)', iterative: 'O(1)', note: 'Versi iteratif bebas overhead stack frame' },
  { aspect: 'Kestabilan (Stability)', recursive: 'Stabil', iterative: 'Stabil', note: 'Operator <= menjaga urutan asli nilai sama' },
];

export const NODE_REFERENCE_BENCHMARK = {
  random: [
    { n: 1, recursiveMs: 0.0003, iterativeMs: 0.0003 },
    { n: 10, recursiveMs: 0.0016, iterativeMs: 0.0041 },
    { n: 20, recursiveMs: 0.0031, iterativeMs: 0.0080 },
    { n: 50, recursiveMs: 0.0080, iterativeMs: 0.0191 },
    { n: 100, recursiveMs: 0.0171, iterativeMs: 0.0385 },
    { n: 200, recursiveMs: 0.0372, iterativeMs: 0.0816 },
    { n: 500, recursiveMs: 0.0994, iterativeMs: 0.1914 },
    { n: 1000, recursiveMs: 0.2320, iterativeMs: 0.4140 },
    { n: 2000, recursiveMs: 0.5427, iterativeMs: 0.9337 },
    { n: 3000, recursiveMs: 0.8420, iterativeMs: 1.3830 },
    { n: 4000, recursiveMs: 1.1279, iterativeMs: 1.9191 },
    { n: 5000, recursiveMs: 1.4797, iterativeMs: 2.3388 },
    { n: 6000, recursiveMs: 1.7630, iterativeMs: 2.7856 },
    { n: 8000, recursiveMs: 2.5429, iterativeMs: 4.1380 },
    { n: 10000, recursiveMs: 3.0983, iterativeMs: 4.7784 },
  ],
  nearly: [
    { n: 1, recursiveMs: 0.0003, iterativeMs: 0.0003 },
    { n: 10, recursiveMs: 0.0015, iterativeMs: 0.0041 },
    { n: 20, recursiveMs: 0.0028, iterativeMs: 0.0076 },
    { n: 50, recursiveMs: 0.0072, iterativeMs: 0.0189 },
    { n: 100, recursiveMs: 0.0154, iterativeMs: 0.0357 },
    { n: 200, recursiveMs: 0.0315, iterativeMs: 0.0708 },
    { n: 500, recursiveMs: 0.0840, iterativeMs: 0.1863 },
    { n: 1000, recursiveMs: 0.1753, iterativeMs: 0.3541 },
    { n: 2000, recursiveMs: 0.3550, iterativeMs: 0.7006 },
    { n: 3000, recursiveMs: 0.5478, iterativeMs: 1.1255 },
    { n: 4000, recursiveMs: 0.7596, iterativeMs: 1.4580 },
    { n: 5000, recursiveMs: 0.9512, iterativeMs: 1.8395 },
    { n: 6000, recursiveMs: 1.1639, iterativeMs: 2.2906 },
    { n: 8000, recursiveMs: 1.5680, iterativeMs: 2.9406 },
    { n: 10000, recursiveMs: 1.9353, iterativeMs: 3.6414 },
  ],
  sorted: [
    { n: 1, recursiveMs: 0.0003, iterativeMs: 0.0003 },
    { n: 10, recursiveMs: 0.0014, iterativeMs: 0.0040 },
    { n: 20, recursiveMs: 0.0028, iterativeMs: 0.0074 },
    { n: 50, recursiveMs: 0.0074, iterativeMs: 0.0183 },
    { n: 100, recursiveMs: 0.0154, iterativeMs: 0.0358 },
    { n: 200, recursiveMs: 0.0325, iterativeMs: 0.0711 },
    { n: 500, recursiveMs: 0.0842, iterativeMs: 0.1745 },
    { n: 1000, recursiveMs: 0.1717, iterativeMs: 0.3523 },
    { n: 2000, recursiveMs: 0.3714, iterativeMs: 0.7346 },
    { n: 3000, recursiveMs: 0.5560, iterativeMs: 1.0725 },
    { n: 4000, recursiveMs: 0.7306, iterativeMs: 1.4067 },
    { n: 5000, recursiveMs: 0.9488, iterativeMs: 1.8807 },
    { n: 6000, recursiveMs: 1.1606, iterativeMs: 2.2001 },
    { n: 8000, recursiveMs: 1.5836, iterativeMs: 2.9256 },
    { n: 10000, recursiveMs: 1.9498, iterativeMs: 3.7427 },
  ],
  worst: [
    { n: 1, recursiveMs: 0.0003, iterativeMs: 0.0003 },
    { n: 10, recursiveMs: 0.0015, iterativeMs: 0.0040 },
    { n: 20, recursiveMs: 0.0030, iterativeMs: 0.0077 },
    { n: 50, recursiveMs: 0.0079, iterativeMs: 0.0188 },
    { n: 100, recursiveMs: 0.0164, iterativeMs: 0.0376 },
    { n: 200, recursiveMs: 0.0352, iterativeMs: 0.0776 },
    { n: 500, recursiveMs: 0.0920, iterativeMs: 0.1892 },
    { n: 1000, recursiveMs: 0.1829, iterativeMs: 0.4228 },
    { n: 2000, recursiveMs: 0.4085, iterativeMs: 0.7641 },
    { n: 3000, recursiveMs: 0.6196, iterativeMs: 1.1936 },
    { n: 4000, recursiveMs: 0.9131, iterativeMs: 1.7185 },
    { n: 5000, recursiveMs: 1.1022, iterativeMs: 2.0644 },
    { n: 6000, recursiveMs: 1.3034, iterativeMs: 2.4416 },
    { n: 8000, recursiveMs: 1.8254, iterativeMs: 3.5014 },
    { n: 10000, recursiveMs: 2.3009, iterativeMs: 4.3199 },
  ],
};

export const REPORT_SUMMARY_10K = [
  { condition: 'Acak', recMs: 3.10, iterMs: 4.78, recComp: 120440, iterComp: 123648 },
  { condition: 'Hampir terurut', recMs: 1.94, iterMs: 3.64, recComp: 64683, iterComp: 71771 },
  { condition: 'Sudah terurut', recMs: 1.95, iterMs: 3.74, recComp: 64608, iterComp: 71712 },
  { condition: 'Terburuk (rekursif)', recMs: 2.30, iterMs: 4.32, recComp: 123613, iterComp: 125914 },
];
