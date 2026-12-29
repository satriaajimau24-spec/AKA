/**
 * Modul Analisis Data & Kompleksitas — SortirTani
 *
 * Menyediakan dua fungsi analisis utama:
 *   1. Ringkasan rentang kondisi dominan per label tanaman (min, Q1, median, Q3, max, mean)
 *      menggunakan hasil pengurutan Merge Sort untuk menjawab studi kasus.
 *   2. Pencocokan model kompleksitas kuadrat terkecil (R² untuk c·n, c·n log n, c·n²)
 *      serta rasio jumlah perbandingan terhadap n log₂ n.
 */

import { mergeSortRekursif } from './algorithms.js';

/**
 * Menghitung kuartil/persentil dari array angka yang sudah terurut menaik.
 * @param {Array<number>} sortedValues
 * @param {number} p - Persentil antara 0 dan 1 (mis. 0.25, 0.5, 0.75)
 * @returns {number}
 */
function percentile(sortedValues, p) {
  if (sortedValues.length === 0) return 0;
  const idx = (sortedValues.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const frac = idx - lo;
  return sortedValues[lo] + (sortedValues[hi] - sortedValues[lo]) * frac;
}

/**
 * Menghitung statistik ringkasan untuk satu atribut pada array angka terurut.
 * @param {Array<number>} sortedValues
 */
function summarizeValues(sortedValues) {
  const count = sortedValues.length;
  const min = sortedValues[0];
  const max = sortedValues[count - 1];
  const q1 = percentile(sortedValues, 0.25);
  const median = percentile(sortedValues, 0.5);
  const q3 = percentile(sortedValues, 0.75);
  const sum = sortedValues.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;
  return { count, min, q1, median, q3, max, mean };
}

/**
 * Mengelompokkan dataset berdasarkan label tanaman lalu menghitung rentang kondisi
 * dominan (berdasarkan hasil Merge Sort pada atribut utama + tie-breaker).
 *
 * @param {Array<object>} rows - Data mentah dataset
 * @param {string} [primaryKey='rainfall'] - Atribut utama
 * @param {string} [tieKey='temperature'] - Atribut tie-breaker
 * @returns {Array<object>} Array ringkasan per label, terurut menurut median atribut utama
 */
export function computeCropConditionRanges(rows, primaryKey = 'rainfall', tieKey = 'temperature') {
  const safeTie = tieKey && tieKey !== 'none' && tieKey !== primaryKey ? tieKey : null;

  // Urutkan seluruh data memakai Merge Sort Rekursif dengan tie-breaker
  const { sorted } = mergeSortRekursif(rows, {
    primaryKey,
    tieKey: safeTie,
    direction: 'asc',
  });

  // Kelompokkan berdasarkan label (urutan primary sudah terurut di tiap grup!)
  const groups = new Map();
  for (const row of sorted) {
    if (!groups.has(row.label)) {
      groups.set(row.label, []);
    }
    groups.get(row.label).push(row);
  }

  const summaries = [];
  for (const [label, items] of groups.entries()) {
    const primaryValues = items.map((r) => r[primaryKey]);
    const primaryStats = summarizeValues(primaryValues);

    const secondaryKey = safeTie || (primaryKey === 'temperature' ? 'rainfall' : 'temperature');
    const secondarySorted = mergeSortRekursif(items, {
      primaryKey: secondaryKey,
      tieKey: null,
      direction: 'asc',
    }).sorted.map((r) => r[secondaryKey]);
    const secondaryStats = summarizeValues(secondarySorted);

    // Kategori dominan sederhana berdasarkan posisi median relatif terhadap seluruh dataset
    summaries.push({
      label,
      count: items.length,
      primaryKey,
      primary: primaryStats,
      secondaryKey,
      secondary: secondaryStats,
    });
  }

  // Urutkan daftar tanaman berdasarkan median atribut utama (menaik)
  summaries.sort((a, b) => a.primary.median - b.primary.median);

  // Hitung klasifikasi rentang relatif (Rendah / Sedang / Tinggi) dengan kuartil global
  if (summaries.length > 0) {
    const medians = summaries.map((s) => s.primary.median);
    const lowCut = percentile(medians, 0.33);
    const highCut = percentile(medians, 0.67);
    summaries.forEach((s) => {
      if (s.primary.median <= lowCut) s.tier = 'Rendah';
      else if (s.primary.median <= highCut) s.tier = 'Sedang';
      else s.tier = 'Tinggi';
    });
  }

  return summaries;
}

/**
 * Menghitung kecocokan model regresi melalui titik asal y = c · f(n)
 * menggunakan metode kuadrat terkecil (ordinary least squares without intercept),
 * lalu mengembalikan nilai koefisien c dan koefisien determinasi R².
 *
 * @param {Array<number>} ns - Nilai ukuran masukan n
 * @param {Array<number>} ys - Nilai waktu eksekusi terukur (ms)
 * @param {(n: number) => number} basisFn - Fungsi model f(n)
 * @returns {{ c: number, r2: number, predict: (n: number) => number }}
 */
export function fitThroughOrigin(ns, ys, basisFn) {
  let num = 0;
  let den = 0;

  for (let i = 0; i < ns.length; i++) {
    const fx = basisFn(ns[i]);
    num += fx * ys[i];
    den += fx * fx;
  }

  const c = den === 0 ? 0 : num / den;
  const meanY = ys.reduce((a, b) => a + b, 0) / (ys.length || 1);

  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < ns.length; i++) {
    const pred = c * basisFn(ns[i]);
    ssRes += (ys[i] - pred) ** 2;
    ssTot += (ys[i] - meanY) ** 2;
  }

  const r2 = ssTot === 0 ? 1 : 1 - ssRes / ssTot;
  return {
    c,
    r2,
    predict: (n) => c * basisFn(n),
  };
}

/**
 * Mengevaluasi kecocokan tiga model kompleksitas (n, n log n, n²)
 * untuk kurva waktu eksekusi pada titik n >= 100 (sesuai Bab IV laporan).
 *
 * @param {Array<object>} results - Array hasil benchmark
 * @param {'recursiveMs'|'iterativeMs'} field
 */
export function evaluateComplexityModels(results, field) {
  const filtered = results.filter((r) => r.n >= 100);
  const sample = filtered.length >= 3 ? filtered : results.filter((r) => r.n >= 10);
  const ns = sample.map((r) => r.n);
  const ys = sample.map((r) => r[field]);

  const linear = fitThroughOrigin(ns, ys, (n) => n);
  const nlogn = fitThroughOrigin(ns, ys, (n) => n * Math.log2(n));
  const quadratic = fitThroughOrigin(ns, ys, (n) => n * n);

  return {
    linear,
    nlogn,
    quadratic,
    pointCount: sample.length,
  };
}

/**
 * Menghitung rasio perbandingan aktual terhadap n log₂ n.
 * @param {number} comparisons
 * @param {number} n
 * @returns {number}
 */
export function comparisonRatio(comparisons, n) {
  if (n <= 1) return 0;
  return comparisons / (n * Math.log2(n));
}

/**
 * Format angka desimal dalam konvensi lokal Indonesia (titik ribuan, koma desimal).
 * @param {number} value
 * @param {number} [decimals=2]
 * @returns {string}
 */
export function formatNumber(value, decimals = 2) {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Format bilangan bulat dalam konvensi lokal Indonesia.
 * @param {number} value
 * @returns {string}
 */
export function formatInt(value) {
  if (!Number.isFinite(value)) return '—';
  return Math.round(value).toLocaleString('id-ID');
}
