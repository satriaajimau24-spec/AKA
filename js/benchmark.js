/**
 * Modul Pengujian Running Time (Benchmark) — SortirTani
 *
 * Mengikuti metodologi pada BAB III laporan:
 *   - Ukuran masukan: 1, 10, 20, 50, 100, 200, 500, 1.000, 2.000,
 *     3.000, 4.000, 5.000, 6.000, 8.000, dan 10.000
 *   - Pemanasan (warm-up) sebelum pengukuran
 *   - Setiap sampel mengulang pengurutan selama minimal 10 ms agar presisi tinggi
 *   - 9 pengukuran per versi dengan urutan bergantian, lalu diambil mediannya
 *   - Berjalan secara asinkron (yield ke browser) sehingga UI tetap responsif
 */

import { createComparator, mergeSortRekursif, mergeSortIteratif } from './algorithms.js';
import { generateTestData } from './dataset.js';

export const BENCHMARK_SIZES = [
  1, 10, 20, 50, 100, 200, 500, 1000, 2000, 3000, 4000, 5000, 6000, 8000, 10000,
];

export const DATA_CONDITIONS = [
  { key: 'random', label: 'Acak', description: 'Urutan baris diacak dengan seed tetap' },
  { key: 'nearly', label: 'Hampir terurut', description: 'Data terurut, 5% pasangan bersebelahan ditukar' },
  { key: 'sorted', label: 'Sudah terurut', description: 'Terurut menaik (perbandingan paling sedikit)' },
  { key: 'worst', label: 'Terburuk (rekursif)', description: 'Disusun berselang-seling mengikuti pembagian top-down' },
];

/**
 * Menghitung median dari array angka.
 * @param {Array<number>} values
 * @returns {number}
 */
function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Mengukur rata-rata durasi satu eksekusi dengan mengulang hingga minimal minWindowMs.
 * @param {Function} sortFn
 * @param {Array<object>} inputData
 * @param {Function} compare
 * @param {number} minWindowMs
 * @returns {{ avgMs: number, comparisons: number }}
 */
function measureWindow(sortFn, inputData, compare, minWindowMs = 10) {
  let runs = 0;
  let comparisons = 0;
  const start = performance.now();
  let elapsed = 0;

  while (elapsed < minWindowMs) {
    const res = sortFn(inputData, { compareFn: compare });
    comparisons = res.comparisons;
    runs++;
    elapsed = performance.now() - start;
  }

  return {
    avgMs: elapsed / runs,
    comparisons,
  };
}

/**
 * Jeda mikro agar browser sempat merender pembaruan progress bar.
 */
function yieldFrame() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Menjalankan suite benchmark lengkap untuk satu kondisi data.
 *
 * @param {object} config
 * @param {Array<object>} config.baseRows - Dataset sumber
 * @param {'random'|'nearly'|'sorted'|'worst'} config.condition - Kondisi data uji
 * @param {string} [config.primaryKey='rainfall'] - Atribut utama yang diurutkan
 * @param {string|null} [config.tieKey='temperature'] - Atribut tie-breaker
 * @param {number} [config.trials=9] - Jumlah pengukuran untuk median
 * @param {number} [config.minWindowMs=10] - Durasi minimum tiap jendela pengukuran (ms)
 * @param {Array<number>} [config.sizes=BENCHMARK_SIZES] - Daftar ukuran masukan
 * @param {AbortSignal} [config.signal] - Sinyal pembatalan opsional
 * @param {(info: object) => void} [config.onProgress] - Callback progres tiap ukuran n
 * @returns {Promise<Array<object>>}
 */
export async function runBenchmarkSuite({
  baseRows,
  condition,
  primaryKey = 'rainfall',
  tieKey = 'temperature',
  trials = 9,
  minWindowMs = 10,
  sizes = BENCHMARK_SIZES,
  signal,
  onProgress,
}) {
  const compare = createComparator(primaryKey, tieKey, 'asc');
  const results = [];

  // Pemanasan JIT agar hasil n kecil tidak bias oleh kompilasi awal engine JS
  const warmupData = generateTestData(baseRows, Math.min(1000, baseRows.length), 'random', primaryKey);
  for (let w = 0; w < 5; w++) {
    mergeSortRekursif(warmupData, { compareFn: compare });
    mergeSortIteratif(warmupData, { compareFn: compare });
  }

  for (let idx = 0; idx < sizes.length; idx++) {
    if (signal?.aborted) {
      throw new DOMException('Benchmark dibatalkan oleh pengguna.', 'AbortError');
    }

    const n = sizes[idx];
    const inputData = generateTestData(baseRows, n, condition, primaryKey);

    const recSamples = [];
    const iterSamples = [];
    let recComp = 0;
    let iterComp = 0;

    // 9 pengukuran dengan urutan bergantian agar adil terhadap jitter CPU/GC
    for (let t = 0; t < trials; t++) {
      if (t % 2 === 0) {
        const r = measureWindow(mergeSortRekursif, inputData, compare, minWindowMs);
        recSamples.push(r.avgMs);
        recComp = r.comparisons;

        const it = measureWindow(mergeSortIteratif, inputData, compare, minWindowMs);
        iterSamples.push(it.avgMs);
        iterComp = it.comparisons;
      } else {
        const it = measureWindow(mergeSortIteratif, inputData, compare, minWindowMs);
        iterSamples.push(it.avgMs);
        iterComp = it.comparisons;

        const r = measureWindow(mergeSortRekursif, inputData, compare, minWindowMs);
        recSamples.push(r.avgMs);
        recComp = r.comparisons;
      }
    }

    const entry = {
      n,
      recursiveMs: median(recSamples),
      iterativeMs: median(iterSamples),
      recursiveComparisons: recComp,
      iterativeComparisons: iterComp,
    };

    results.push(entry);

    if (onProgress) {
      onProgress({
        completed: idx + 1,
        total: sizes.length,
        currentN: n,
        entry,
        results: results.slice(),
      });
    }

    await yieldFrame();
  }

  return results;
}

/**
 * Mengonversi hasil benchmark ke format CSV.
 * @param {Array<object>} results
 * @returns {string}
 */
export function benchmarkResultsToCSV(results) {
  const header = 'n,rekursif_ms,iteratif_ms,perbandingan_rekursif,perbandingan_iteratif';
  const rows = results.map(
    (r) =>
      `${r.n},${r.recursiveMs.toFixed(4)},${r.iterativeMs.toFixed(4)},${r.recursiveComparisons},${r.iterativeComparisons}`
  );
  return [header, ...rows].join('\n');
}
