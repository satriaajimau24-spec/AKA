/**
 * Modul Dataset & Generator Data Uji — SortirTani
 *
 * Menangani pemuatan Crop_recommendation.csv, parsing CSV kustom pengguna,
 * perluasan data untuk ukuran n > 2.200, serta generator empat kondisi data uji:
 *   - Acak (diacak dengan seed tetap menggunakan PRNG mulberry32)
 *   - Hampir terurut (data terurut dengan 5% pasangan bersebelahan ditukar)
 *   - Sudah terurut (menaik, kasus perbandingan paling sedikit)
 *   - Terburuk (disusun berselang-seling mengikuti pembagian rekursif)
 */

export const REQUIRED_COLUMNS = ['N', 'P', 'K', 'temperature', 'humidity', 'ph', 'rainfall', 'label'];
export const NUMERIC_COLUMNS = ['N', 'P', 'K', 'temperature', 'humidity', 'ph', 'rainfall'];
export const DEFAULT_CSV_PATH = './data/Crop_recommendation.csv';

/**
 * PRNG deterministik (Mulberry32) agar hasil pengacakan dapat direproduksi.
 * @param {number} seed
 * @returns {() => number}
 */
export function createSeededRandom(seed = 202612) {
  let state = seed >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Mem-parse teks CSV menjadi array objek terstruktur dan memvalidasi kolom wajib.
 *
 * @param {string} csvText
 * @returns {Array<object>}
 */
export function parseCSV(csvText) {
  const cleanText = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleanText) {
    throw new Error('Berkas CSV kosong.');
  }

  const lines = cleanText.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('Berkas CSV harus memiliki baris header dan minimal satu baris data.');
  }

  const headers = lines[0].split(',').map((h) => h.trim());
  const missing = REQUIRED_COLUMNS.filter((col) => !headers.includes(col));
  if (missing.length > 0) {
    throw new Error(`Kolom wajib tidak ditemukan: ${missing.join(', ')}`);
  }

  const idxMap = {};
  REQUIRED_COLUMNS.forEach((col) => {
    idxMap[col] = headers.indexOf(col);
  });

  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',');
    if (parts.length < headers.length) continue;

    const row = { id: i };
    let valid = true;

    for (const col of NUMERIC_COLUMNS) {
      const value = Number(parts[idxMap[col]].trim());
      if (!Number.isFinite(value)) {
        valid = false;
        break;
      }
      row[col] = value;
    }

    const label = parts[idxMap.label].trim();
    if (!valid || !label) continue;

    row.label = label;
    rows.push(row);
  }

  if (rows.length === 0) {
    throw new Error('Tidak ada baris data numerik yang valid pada berkas CSV.');
  }

  return rows;
}

/**
 * Memuat dataset bawaan Crop_recommendation.csv dari folder data/.
 * @returns {Promise<Array<object>>}
 */
export async function loadDefaultDataset() {
  const response = await fetch(DEFAULT_CSV_PATH);
  if (!response.ok) {
    throw new Error(`Gagal memuat dataset bawaan (HTTP ${response.status}).`);
  }
  const text = await response.text();
  return parseCSV(text);
}

/**
 * Mengekstrak daftar unik label tanaman secara alfabetis.
 * @param {Array<object>} rows
 * @returns {Array<string>}
 */
export function getUniqueLabels(rows) {
  return Array.from(new Set(rows.map((r) => r.label))).sort((a, b) => a.localeCompare(b));
}

/**
 * Memperluas dataset dasar ke ukuran n (jika n > panjang dataset, baris diulang).
 * @param {Array<object>} baseRows
 * @param {number} n
 * @returns {Array<object>}
 */
export function expandDataset(baseRows, n) {
  const result = new Array(n);
  const len = baseRows.length;
  for (let i = 0; i < n; i++) {
    result[i] = baseRows[i % len];
  }
  return result;
}

/**
 * Mengacak array di tempat menggunakan Fisher-Yates dengan PRNG ber-seed.
 * @param {Array} arr
 * @param {() => number} rand
 */
function shuffleInPlace(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}

/**
 * Menyusun permutasi kasus terburuk untuk Merge Sort Rekursif (Top-Down),
 * di mana setiap pasangan subarray selalu berselang-seling saat digabungkan.
 *
 * @param {Array<object>} sortedArr - Array yang sudah terurut menaik
 * @returns {Array<object>}
 */
function buildRecursiveWorstCase(sortedArr) {
  const n = sortedArr.length;
  if (n <= 2) return sortedArr.slice();

  const tengah = n >> 1;
  const kiri = new Array(tengah);
  const kanan = new Array(n - tengah);

  let li = 0;
  let ri = 0;
  for (let i = 0; i < n; i++) {
    // Pada rentang 0..n-1 terdapat tepat ceil(n/2) indeks genap (= kanan.length)
    // dan floor(n/2) indeks ganjil (= kiri.length), sehingga kedua bagian selalu
    // berselang-seling saat digabungkan pada pembagian top-down.
    if (i % 2 === 0) {
      kanan[ri++] = sortedArr[i];
    } else {
      kiri[li++] = sortedArr[i];
    }
  }

  return buildRecursiveWorstCase(kiri).concat(buildRecursiveWorstCase(kanan));
}

/**
 * Membangkitkan data uji sesuai ukuran n dan kondisi yang diminta.
 *
 * @param {Array<object>} baseRows - Dataset sumber
 * @param {number} n - Jumlah sampel uji
 * @param {'random'|'nearly'|'sorted'|'worst'} condition - Kondisi distribusi data
 * @param {string} [primaryKey='rainfall'] - Kolom kunci pengurutan
 * @param {number} [seed=42026] - Seed PRNG tetap
 * @returns {Array<object>}
 */
export function generateTestData(baseRows, n, condition, primaryKey = 'rainfall', seed = 42026) {
  const rand = createSeededRandom(seed + n * 31);
  const sample = expandDataset(baseRows, n);

  if (condition === 'random') {
    shuffleInPlace(sample, rand);
    return sample;
  }

  // Untuk tiga kondisi lainnya, mulai dari urutan menaik
  sample.sort((a, b) => a[primaryKey] - b[primaryKey]);

  if (condition === 'sorted') {
    return sample;
  }

  if (condition === 'nearly') {
    const swaps = Math.max(1, Math.round(n * 0.05));
    if (n > 1) {
      for (let s = 0; s < swaps; s++) {
        const idx = Math.floor(rand() * (n - 1));
        const tmp = sample[idx];
        sample[idx] = sample[idx + 1];
        sample[idx + 1] = tmp;
      }
    }
    return sample;
  }

  if (condition === 'worst') {
    return buildRecursiveWorstCase(sample);
  }

  return sample;
}

/**
 * Mengonversi array objek dataset menjadi string CSV untuk diunduh.
 * @param {Array<object>} rows
 * @returns {string}
 */
export function rowsToCSV(rows) {
  const header = REQUIRED_COLUMNS.join(',');
  const body = rows.map((row) =>
    REQUIRED_COLUMNS.map((col) => row[col]).join(',')
  );
  return [header, ...body].join('\n');
}
