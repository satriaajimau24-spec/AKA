/**
 * Modul Algoritma Merge Sort — SortirTani
 *
 * Menyediakan dua implementasi Merge Sort yang menggunakan prosedur merge()
 * yang sama dan menjaga kestabilan urutan (operator <=):
 *   1. mergeSortRekursif (Top-Down)  — T(n) = 2T(n/2) + O(n) = Θ(n log n)
 *   2. mergeSortIteratif (Bottom-Up) — lebar run 1, 2, 4, 8, ... = Θ(n log n)
 *
 * Mendukung pengurutan berdasarkan atribut utama serta tie-breaker opsional
 * (bawaan studi kasus: rainfall lalu temperature).
 */

/**
 * Daftar atribut numerik yang dapat diurutkan beserta label tampilannya.
 */
export const SORTABLE_ATTRIBUTES = [
  { key: 'rainfall', label: 'Rainfall (Curah Hujan)', unit: 'mm', shortLabel: 'Rainfall' },
  { key: 'temperature', label: 'Temperature (Suhu)', unit: '°C', shortLabel: 'Suhu' },
  { key: 'humidity', label: 'Humidity (Kelembapan)', unit: '%', shortLabel: 'Kelembapan' },
  { key: 'ph', label: 'pH Tanah', unit: 'pH', shortLabel: 'pH' },
  { key: 'N', label: 'Nitrogen (N)', unit: 'kg/ha', shortLabel: 'Nitrogen' },
  { key: 'P', label: 'Phosphorus (P)', unit: 'kg/ha', shortLabel: 'Fosfor' },
  { key: 'K', label: 'Potassium (K)', unit: 'kg/ha', shortLabel: 'Kalium' },
];

/**
 * Membuat fungsi pembanding (comparator) berdasarkan atribut utama,
 * tie-breaker opsional, dan arah pengurutan.
 *
 * Mengembalikan nilai:
 *   < 0 jika a seharusnya berada sebelum b
 *   = 0 jika a dan b setara (kestabilan dijaga oleh <= di dalam merge)
 *   > 0 jika a seharusnya berada setelah b
 *
 * @param {string} primaryKey - Nama kolom utama (mis. 'rainfall')
 * @param {string|null} tieKey - Nama kolom pemecah seri (mis. 'temperature' atau null)
 * @param {'asc'|'desc'} direction - Arah pengurutan ('asc' atau 'desc')
 * @returns {(a: object, b: object) => number}
 */
export function createComparator(primaryKey, tieKey = null, direction = 'asc') {
  const factor = direction === 'desc' ? -1 : 1;
  const hasTie = tieKey && tieKey !== 'none' && tieKey !== primaryKey;

  return function compare(a, b) {
    const diffPrimary = a[primaryKey] - b[primaryKey];
    if (diffPrimary !== 0) {
      return diffPrimary * factor;
    }
    if (hasTie) {
      return (a[tieKey] - b[tieKey]) * factor;
    }
    return 0;
  };
}

/**
 * Prosedur penggabungan bersama (shared merge) untuk versi rekursif dan iteratif.
 * Menggabungkan subarray terurut src[kiri..tengah) dan src[tengah..kanan)
 * ke dalam dst[kiri..kanan).
 *
 * Kompleksitas waktu: O(kanan - kiri)
 * Kestabilan: dijamin menggunakan kondisi `compare(...) <= 0`.
 *
 * @param {Array} src - Array sumber
 * @param {Array} dst - Array tujuan
 * @param {number} kiri - Indeks awal bagian kiri (inklusif)
 * @param {number} tengah - Batas tengah (eksklusif kiri, inklusif kanan)
 * @param {number} kanan - Indeks akhir bagian kanan (eksklusif)
 * @param {(a: any, b: any) => number} compare - Fungsi pembanding
 * @param {{ comparisons: number }} stats - Objek penghitung perbandingan
 */
export function merge(src, dst, kiri, tengah, kanan, compare, stats) {
  let i = kiri;
  let j = tengah;
  let k = kiri;

  while (i < tengah && j < kanan) {
    stats.comparisons++;
    if (compare(src[i], src[j]) <= 0) {
      dst[k++] = src[i++];
    } else {
      dst[k++] = src[j++];
    }
  }

  while (i < tengah) {
    dst[k++] = src[i++];
  }

  while (j < kanan) {
    dst[k++] = src[j++];
  }
}

/**
 * Merge Sort Rekursif (Top-Down).
 * Membagi data menjadi dua bagian secara rekursif hingga berukuran 1,
 * lalu menggabungkannya kembali saat rekursi selesai.
 *
 * Kompleksitas waktu : Θ(n log n) untuk semua kasus (terbaik, rata-rata, terburuk)
 * Memori tambahan    : O(n) untuk buffer + O(log n) untuk tumpukan rekursi
 *
 * @param {Array<object>} data - Array objek dataset
 * @param {object} options
 * @param {string} [options.primaryKey='rainfall']
 * @param {string|null} [options.tieKey='temperature']
 * @param {'asc'|'desc'} [options.direction='asc']
 * @param {(a: any, b: any) => number} [options.compareFn] - Comparator kustom opsional
 * @returns {{ sorted: Array<object>, comparisons: number, durationMs: number }}
 */
export function mergeSortRekursif(data, options = {}) {
  const compare =
    options.compareFn ||
    createComparator(
      options.primaryKey || 'rainfall',
      options.tieKey !== undefined ? options.tieKey : 'temperature',
      options.direction || 'asc'
    );

  const stats = { comparisons: 0 };
  const t0 = performance.now();

  const a = data.slice();
  const buf = new Array(a.length);

  function sort(kiri, kanan) {
    if (kanan - kiri <= 1) return; // basis rekursi
    const tengah = (kiri + kanan) >> 1;
    sort(kiri, tengah);
    sort(tengah, kanan);
    merge(a, buf, kiri, tengah, kanan, compare, stats);
    for (let i = kiri; i < kanan; i++) {
      a[i] = buf[i];
    }
  }

  sort(0, a.length);
  const durationMs = performance.now() - t0;

  return { sorted: a, comparisons: stats.comparisons, durationMs };
}

/**
 * Merge Sort Iteratif (Bottom-Up).
 * Menganggap setiap elemen sebagai subarray terurut sepanjang 1,
 * lalu menggabungkan pasangan yang bersebelahan dengan lebar 1, 2, 4, 8, ...
 *
 * Kompleksitas waktu : Θ(n log n) untuk semua kasus (terbaik, rata-rata, terburuk)
 * Memori tambahan    : O(n) untuk buffer + O(1) tanpa tumpukan rekursi
 *
 * @param {Array<object>} data - Array objek dataset
 * @param {object} options
 * @param {string} [options.primaryKey='rainfall']
 * @param {string|null} [options.tieKey='temperature']
 * @param {'asc'|'desc'} [options.direction='asc']
 * @param {(a: any, b: any) => number} [options.compareFn] - Comparator kustom opsional
 * @returns {{ sorted: Array<object>, comparisons: number, durationMs: number }}
 */
export function mergeSortIteratif(data, options = {}) {
  const compare =
    options.compareFn ||
    createComparator(
      options.primaryKey || 'rainfall',
      options.tieKey !== undefined ? options.tieKey : 'temperature',
      options.direction || 'asc'
    );

  const stats = { comparisons: 0 };
  const t0 = performance.now();

  let src = data.slice();
  let dst = new Array(src.length);
  const n = src.length;

  for (let lebar = 1; lebar < n; lebar *= 2) {
    for (let kiri = 0; kiri < n; kiri += 2 * lebar) {
      const tengah = Math.min(kiri + lebar, n);
      const kanan = Math.min(kiri + 2 * lebar, n);
      merge(src, dst, kiri, tengah, kanan, compare, stats);
    }
    const temp = src;
    src = dst;
    dst = temp;
  }

  const durationMs = performance.now() - t0;

  return { sorted: src, comparisons: stats.comparisons, durationMs };
}

/**
 * Memverifikasi apakah array benar-benar terurut sesuai comparator.
 *
 * @param {Array} arr
 * @param {(a: any, b: any) => number} compare
 * @returns {boolean}
 */
export function isSorted(arr, compare) {
  for (let i = 1; i < arr.length; i++) {
    if (compare(arr[i - 1], arr[i]) > 0) {
      return false;
    }
  }
  return true;
}

/**
 * Menghitung batas teoretis maksimum jumlah perbandingan Merge Sort Top-Down
 * untuk ukuran input n: B(n) = B(⌊n/2⌋) + B(⌈n/2⌉) + (n - 1).
 *
 * @param {number} n
 * @returns {number}
 */
export function theoreticalMaxComparisons(n) {
  if (n <= 1) return 0;
  const kiri = Math.floor(n / 2);
  const kanan = n - kiri;
  return theoreticalMaxComparisons(kiri) + theoreticalMaxComparisons(kanan) + (n - 1);
}

/**
 * Snippet kode ringkas untuk ditampilkan pada tab "Analisis & Kode".
 */
export const SOURCE_SNIPPETS = {
  merge: `// Prosedur penggabungan bersama (O(n), stabil)
function merge(src, dst, kiri, tengah, kanan, compare, stats) {
  let i = kiri, j = tengah, k = kiri;
  while (i < tengah && j < kanan) {
    stats.comparisons++;
    // Operator <= menjaga kestabilan urutan elemen bernilai sama
    if (compare(src[i], src[j]) <= 0) dst[k++] = src[i++];
    else dst[k++] = src[j++];
  }
  while (i < tengah) dst[k++] = src[i++];
  while (j < kanan) dst[k++] = src[j++];
}`,
  rekursif: `// Merge Sort Rekursif (Top-Down) — T(n) = 2T(n/2) + O(n)
function mergeSortRekursif(data, compare) {
  const a = data.slice(), buf = new Array(a.length);
  const stats = { comparisons: 0 };

  function sort(kiri, kanan) {
    if (kanan - kiri <= 1) return;      // basis rekursi
    const tengah = (kiri + kanan) >> 1; // bagi dua
    sort(kiri, tengah);
    sort(tengah, kanan);
    merge(a, buf, kiri, tengah, kanan, compare, stats);
    for (let i = kiri; i < kanan; i++) a[i] = buf[i];
  }

  sort(0, a.length);
  return { sorted: a, comparisons: stats.comparisons };
}`,
  iteratif: `// Merge Sort Iteratif (Bottom-Up) — lebar run 1, 2, 4, 8, ...
function mergeSortIteratif(data, compare) {
  let src = data.slice(), dst = new Array(src.length);
  const n = src.length;
  const stats = { comparisons: 0 };

  for (let lebar = 1; lebar < n; lebar *= 2) {
    for (let kiri = 0; kiri < n; kiri += 2 * lebar) {
      const tengah = Math.min(kiri + lebar, n);
      const kanan  = Math.min(kiri + 2 * lebar, n);
      merge(src, dst, kiri, tengah, kanan, compare, stats);
    }
    [src, dst] = [dst, src]; // tukar referensi buffer
  }
  return { sorted: src, comparisons: stats.comparisons };
}`,
};
