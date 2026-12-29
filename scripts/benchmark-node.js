/**
 * Skrip Benchmark CLI Node.js — SortirTani
 *
 * Menjalankan pengujian running time Merge Sort Rekursif (Top-Down) dan
 * Iteratif (Bottom-Up) menggunakan modul algoritma yang sama persis dengan web.
 *
 * Cara pakai:
 *   node scripts/benchmark-node.js
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createComparator, mergeSortRekursif, mergeSortIteratif, isSorted } from '../js/algorithms.js';
import { parseCSV, generateTestData } from '../js/dataset.js';
import { BENCHMARK_SIZES } from '../js/benchmark.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const csvPath = path.resolve(__dirname, '../data/Crop_recommendation.csv');
const csvText = fs.readFileSync(csvPath, 'utf8');
const baseRows = parseCSV(csvText);

function median(arr) {
  const s = arr.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 === 1 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function measure(sortFn, input, compare, minWindowMs = 10) {
  let runs = 0;
  let comparisons = 0;
  const start = performance.now();
  let elapsed = 0;
  while (elapsed < minWindowMs) {
    const res = sortFn(input, { compareFn: compare });
    comparisons = res.comparisons;
    runs++;
    elapsed = performance.now() - start;
  }
  return { avgMs: elapsed / runs, comparisons };
}

const compare = createComparator('rainfall', 'temperature', 'asc');
const conditions = ['random', 'nearly', 'sorted', 'worst'];

// Verifikasi kebenaran kedua algoritma pada dataset asli
const checkRec = mergeSortRekursif(baseRows, { compareFn: compare });
const checkIter = mergeSortIteratif(baseRows, { compareFn: compare });
console.log(`Dataset: ${baseRows.length} baris`);
console.log(`Valid rekursif: ${isSorted(checkRec.sorted, compare)}, iteratif: ${isSorted(checkIter.sorted, compare)}`);
console.log(`Perbandingan (n=${baseRows.length}): rekursif=${checkRec.comparisons}, iteratif=${checkIter.comparisons}\n`);

// Pemanasan JIT
const warmup = generateTestData(baseRows, 1000, 'random', 'rainfall');
for (let i = 0; i < 10; i++) {
  mergeSortRekursif(warmup, { compareFn: compare });
  mergeSortIteratif(warmup, { compareFn: compare });
}

for (const condition of conditions) {
  console.log(`=== Kondisi: ${condition} ===`);
  console.log('n\tRek(ms)\tIter(ms)\tBandingRek\tBandingIter');
  for (const n of BENCHMARK_SIZES) {
    const data = generateTestData(baseRows, n, condition, 'rainfall');
    const recSamples = [];
    const iterSamples = [];
    let recComp = 0;
    let iterComp = 0;
    for (let t = 0; t < 9; t++) {
      if (t % 2 === 0) {
        const r = measure(mergeSortRekursif, data, compare);
        recSamples.push(r.avgMs);
        recComp = r.comparisons;
        const it = measure(mergeSortIteratif, data, compare);
        iterSamples.push(it.avgMs);
        iterComp = it.comparisons;
      } else {
        const it = measure(mergeSortIteratif, data, compare);
        iterSamples.push(it.avgMs);
        iterComp = it.comparisons;
        const r = measure(mergeSortRekursif, data, compare);
        recSamples.push(r.avgMs);
        recComp = r.comparisons;
      }
    }
    console.log(
      `${n}\t${median(recSamples).toFixed(4)}\t${median(iterSamples).toFixed(4)}\t\t${recComp}\t\t${iterComp}`
    );
  }
  console.log('');
}
