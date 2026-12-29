/**
 * Titik Masuk Aplikasi — SortirTani (js/app.js)
 *
 * Mengkoordinasikan state aplikasi serta menghubungkan modul:
 *   - algorithms.js : Merge Sort Rekursif & Iteratif + tie-breaker
 *   - dataset.js    : Pemuatan CSV & generator data uji
 *   - analytics.js  : Ringkasan rentang tanaman & model R²
 *   - benchmark.js  : Runner pengujian running time
 *   - ui.js         : Render DOM & event antarmuka
 */

import {
  createComparator,
  mergeSortRekursif,
  mergeSortIteratif,
  isSorted,
} from './algorithms.js';
import {
  loadDefaultDataset,
  parseCSV,
  getUniqueLabels,
  rowsToCSV,
} from './dataset.js';
import { computeCropConditionRanges } from './analytics.js';
import {
  BENCHMARK_SIZES,
  runBenchmarkSuite,
  benchmarkResultsToCSV,
} from './benchmark.js';
import {
  populateAttributeSelects,
  populateCropFilter,
  renderDatasetHeader,
  renderSortMetrics,
  renderSortedTable,
  renderRangesView,
  renderBenchmarkView,
  attachLineTooltip,
  renderAnalysisTab,
  downloadCSV,
  showToast,
} from './ui.js';

const state = {
  rawRows: [],
  sortedRows: [],
  filteredRows: [],
  labels: [],
  datasetName: 'Crop_recommendation.csv',
  isCustomDataset: false,

  primaryKey: 'rainfall',
  tieKey: 'temperature',
  direction: 'asc',
  algoMode: 'both',
  cropFilter: 'all',
  page: 1,
  pageSize: 100,

  rangeAttr: 'rainfall',
  selectedCrop: null,
  cropSummaries: [],

  benchCondition: 'random',
  benchResults: [],
  benchHoverTimeX: null,
  benchHoverCompX: null,
  benchController: null,
  activeTab: 'sort',
};

/**
 * Berpindah antar tab navigasi utama dan merender ulang grafik pada tab tujuan.
 */
function switchTab(tabKey) {
  state.activeTab = tabKey;

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const active = btn.dataset.tab === tabKey;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('is-active', panel.id === `panel-${tabKey}`);
  });

  if (tabKey === 'ranges') {
    refreshRangesView();
  } else if (tabKey === 'benchmark') {
    refreshBenchmarkCharts();
  }
}

/**
 * Menjalankan pengurutan data utama menggunakan Merge Sort pilihan pengguna.
 */
function executeSort() {
  if (state.rawRows.length === 0) return;

  state.primaryKey = document.getElementById('sort-primary').value;
  state.tieKey = document.getElementById('sort-tie').value;
  state.direction = document.getElementById('sort-direction').value;
  state.algoMode = document.getElementById('sort-algo').value;

  const effectiveTie =
    state.tieKey !== 'none' && state.tieKey !== state.primaryKey ? state.tieKey : null;
  const compare = createComparator(state.primaryKey, effectiveTie, state.direction);

  let recResult = null;
  let iterResult = null;

  if (state.algoMode === 'both') {
    recResult = mergeSortRekursif(state.rawRows, { compareFn: compare });
    iterResult = mergeSortIteratif(state.rawRows, { compareFn: compare });
    state.sortedRows = recResult.sorted;
  } else if (state.algoMode === 'recursive') {
    recResult = mergeSortRekursif(state.rawRows, { compareFn: compare });
    state.sortedRows = recResult.sorted;
  } else {
    iterResult = mergeSortIteratif(state.rawRows, { compareFn: compare });
    state.sortedRows = iterResult.sorted;
  }

  const valid = isSorted(state.sortedRows, compare);

  renderSortMetrics({
    rowCount: state.sortedRows.length,
    algoMode: state.algoMode,
    recResult,
    iterResult,
    primaryKey: state.primaryKey,
    tieKey: effectiveTie,
    direction: state.direction,
    valid,
  });

  state.page = 1;
  applyCropFilterAndRender();
}

/**
 * Menerapkan filter label tanaman pada hasil pengurutan lalu merender ulang tabel.
 */
function applyCropFilterAndRender() {
  if (state.cropFilter === 'all') {
    state.filteredRows = state.sortedRows;
  } else {
    state.filteredRows = state.sortedRows.filter((row) => row.label === state.cropFilter);
  }

  const { safePage } = renderSortedTable({
    rows: state.filteredRows,
    primaryKey: state.primaryKey,
    tieKey: state.tieKey,
    page: state.page,
    pageSize: state.pageSize,
    onSelectCrop: (crop) => {
      state.selectedCrop = crop;
      state.rangeAttr = state.primaryKey;
      document.getElementById('range-attr').value = state.primaryKey;
      switchTab('ranges');
    },
  });
  state.page = safePage;
}

/**
 * Menghitung ulang dan merender tab Rentang Tanaman.
 */
function refreshRangesView() {
  if (state.rawRows.length === 0) return;
  const attr = document.getElementById('range-attr').value || 'rainfall';
  state.rangeAttr = attr;
  const tieForRange = attr === 'temperature' ? 'rainfall' : 'temperature';

  state.cropSummaries = computeCropConditionRanges(state.rawRows, attr, tieForRange);
  renderRangesView({
    summaries: state.cropSummaries,
    primaryKey: attr,
    selectedCrop: state.selectedCrop,
    onJumpToCrop: (crop) => {
      state.cropFilter = crop;
      document.getElementById('filter-crop').value = crop;
      state.page = 1;
      applyCropFilterAndRender();
      switchTab('sort');
    },
  });
}

/**
 * Merender ulang grafik & tabel benchmark sesuai status toggle saat ini.
 */
function refreshBenchmarkCharts() {
  renderBenchmarkView({
    results: state.benchResults,
    condition: document.getElementById('bench-condition').value,
    showNodeRef: document.getElementById('toggle-node-ref').checked,
    showNlognFit: document.getElementById('toggle-nlogn-fit').checked,
    showQuadFit: document.getElementById('toggle-quad-fit').checked,
    hoverTimeX: state.benchHoverTimeX,
    hoverCompX: state.benchHoverCompX,
  });
}

/**
 * Menjalankan suite pengujian running time di peramban.
 */
async function startBenchmark() {
  if (state.rawRows.length === 0) return;

  const condition = document.getElementById('bench-condition').value;
  const primaryKey = document.getElementById('bench-attr').value;
  const maxN = Number(document.getElementById('bench-max-n').value);
  const sizes = BENCHMARK_SIZES.filter((n) => n <= maxN);

  state.benchCondition = condition;
  state.benchResults = [];
  state.benchController = new AbortController();

  const runBtn = document.getElementById('btn-run-bench');
  const cancelBtn = document.getElementById('btn-cancel-bench');
  const progressWrap = document.getElementById('bench-progress-wrap');
  const progressFill = document.getElementById('bench-progress-fill');
  const progressLabel = document.getElementById('bench-progress-label');
  const progressPct = document.getElementById('bench-progress-pct');

  runBtn.disabled = true;
  cancelBtn.hidden = false;
  progressWrap.classList.add('is-visible');
  progressFill.style.width = '0%';
  progressLabel.textContent = 'Pemanasan engine JavaScript…';
  progressPct.textContent = '0%';

  try {
    const tieKey = primaryKey === 'temperature' ? 'rainfall' : 'temperature';
    await runBenchmarkSuite({
      baseRows: state.rawRows,
      condition,
      primaryKey,
      tieKey,
      sizes,
      signal: state.benchController.signal,
      onProgress: ({ completed, total, currentN, results }) => {
        state.benchResults = results;
        const pct = Math.round((completed / total) * 100);
        progressFill.style.width = `${pct}%`;
        progressLabel.textContent = `Mengukur n = ${currentN.toLocaleString('id-ID')} (${completed}/${total})…`;
        progressPct.textContent = `${pct}%`;
        refreshBenchmarkCharts();
      },
    });

    progressLabel.textContent = `Selesai (${sizes.length} ukuran input diuji).`;
    showToast('Pengujian running time selesai.');
  } catch (err) {
    if (err.name === 'AbortError') {
      progressLabel.textContent = 'Pengujian dihentikan.';
      showToast('Pengujian dibatalkan.');
    } else {
      progressLabel.textContent = 'Terjadi kesalahan saat pengujian.';
      showToast(err.message || 'Gagal menjalankan benchmark.', true);
    }
  } finally {
    runBtn.disabled = false;
    cancelBtn.hidden = true;
    state.benchController = null;
  }
}

/**
 * Memuat dataset ke state aplikasi dan menyinkronkan semua tampilan.
 */
function setDataset(rows, fileName, isCustom) {
  state.rawRows = rows;
  state.labels = getUniqueLabels(rows);
  state.datasetName = fileName;
  state.isCustomDataset = isCustom;
  state.cropFilter = 'all';
  state.selectedCrop = null;

  renderDatasetHeader(rows.length, state.labels.length, fileName, isCustom);
  populateCropFilter(state.labels);
  executeSort();

  if (state.activeTab === 'ranges') {
    refreshRangesView();
  }
}

/**
 * Mendaftarkan seluruh event listener antarmuka.
 */
function bindEvents() {
  // Navigasi tab
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Kontrol pengurutan
  document.getElementById('btn-run-sort').addEventListener('click', executeSort);
  ['sort-primary', 'sort-tie', 'sort-direction', 'sort-algo'].forEach((id) => {
    document.getElementById(id).addEventListener('change', executeSort);
  });

  // Filter label tanaman & pagination
  document.getElementById('filter-crop').addEventListener('change', (e) => {
    state.cropFilter = e.target.value;
    state.page = 1;
    applyCropFilterAndRender();
  });

  document.getElementById('page-size').addEventListener('change', (e) => {
    state.pageSize = Number(e.target.value);
    state.page = 1;
    applyCropFilterAndRender();
  });

  document.getElementById('btn-prev-page').addEventListener('click', () => {
    if (state.page > 1) {
      state.page--;
      applyCropFilterAndRender();
    }
  });

  document.getElementById('btn-next-page').addEventListener('click', () => {
    state.page++;
    applyCropFilterAndRender();
  });

  // Ekspor CSV hasil pengurutan
  document.getElementById('btn-export-sorted').addEventListener('click', () => {
    if (state.filteredRows.length === 0) return;
    const csv = rowsToCSV(state.filteredRows);
    const suffix = state.cropFilter === 'all' ? 'semua' : state.cropFilter;
    downloadCSV(csv, `sortirtani_${state.primaryKey}_${state.direction}_${suffix}.csv`);
    showToast('Berkas CSV hasil urut berhasil diunduh.');
  });

  // Unggah CSV kustom
  document.getElementById('csv-upload-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const rows = parseCSV(text);
      setDataset(rows, file.name, true);
      showToast(`Dataset "${file.name}" berhasil dimuat (${rows.length} baris).`);
    } catch (err) {
      showToast(err.message || 'Berkas CSV tidak valid.', true);
    } finally {
      e.target.value = '';
    }
  });

  // Reset dataset bawaan
  document.getElementById('btn-reset-dataset').addEventListener('click', async () => {
    try {
      const rows = await loadDefaultDataset();
      setDataset(rows, 'Crop_recommendation.csv', false);
      showToast('Kembali menggunakan dataset bawaan.');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Tab rentang tanaman
  document.getElementById('range-attr').addEventListener('change', refreshRangesView);

  // Tab benchmark
  document.getElementById('btn-run-bench').addEventListener('click', startBenchmark);
  document.getElementById('btn-cancel-bench').addEventListener('click', () => {
    state.benchController?.abort();
  });
  document.getElementById('btn-export-bench').addEventListener('click', () => {
    if (state.benchResults.length === 0) return;
    const csv = benchmarkResultsToCSV(state.benchResults);
    downloadCSV(csv, `sortirtani_benchmark_${state.benchCondition}.csv`);
    showToast('Hasil benchmark berhasil diekspor.');
  });

  ['bench-condition', 'toggle-node-ref', 'toggle-nlogn-fit', 'toggle-quad-fit'].forEach((id) => {
    document.getElementById(id).addEventListener('change', refreshBenchmarkCharts);
  });

  // Tooltip interaktif grafik
  attachLineTooltip('bench-time-canvas', 'bench-time-tooltip', (x) => {
    state.benchHoverTimeX = x;
    refreshBenchmarkCharts();
  });
  attachLineTooltip('bench-comp-canvas', 'bench-comp-tooltip', (x) => {
    state.benchHoverCompX = x;
    refreshBenchmarkCharts();
  });

  // Resize responsif grafik
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (state.activeTab === 'ranges') refreshRangesView();
      if (state.activeTab === 'benchmark') refreshBenchmarkCharts();
    }, 120);
  });
}

/**
 * Inisialisasi awal saat dokumen siap.
 */
async function init() {
  populateAttributeSelects();
  renderAnalysisTab();
  bindEvents();

  try {
    const rows = await loadDefaultDataset();
    setDataset(rows, 'Crop_recommendation.csv', false);
    refreshBenchmarkCharts();
  } catch (err) {
    document.getElementById('sort-status-badge').textContent = 'Gagal memuat CSV';
    document.getElementById('sort-status-badge').className = 'badge badge-low';
    document.getElementById('sorted-table-body').innerHTML =
      `<tr><td colspan="9" class="empty-cell">${err.message} — Silakan jalankan melalui server lokal (bukan file://).</td></tr>`;
    showToast(err.message, true);
  }
}

document.addEventListener('DOMContentLoaded', init);
