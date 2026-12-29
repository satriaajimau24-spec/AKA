/**
 * Modul Render Antarmuka (UI) — SortirTani
 *
 * Berisi seluruh fungsi manipulasi DOM untuk tabel data, pagination,
 * ringkasan rentang tanaman, tabel & grafik benchmark, tooltip interaktif,
 * tabel analisis teoretis, serta ekspor CSV dan notifikasi toast.
 */

import { SORTABLE_ATTRIBUTES, SOURCE_SNIPPETS } from './algorithms.js';
import { formatNumber, formatInt, comparisonRatio, evaluateComplexityModels } from './analytics.js';
import {
  GROUP_INFO,
  THEORETICAL_TABLE,
  REPORT_SUMMARY_10K,
  NODE_REFERENCE_BENCHMARK,
} from './reference-data.js';
import {
  CHART_COLORS,
  renderLineChart,
  renderCropRangeChart,
  capitalizeLabel,
} from './charts.js';

/**
 * Mengambil metadata atribut dari daftar SORTABLE_ATTRIBUTES.
 * @param {string} key
 */
export function getAttributeMeta(key) {
  return SORTABLE_ATTRIBUTES.find((a) => a.key === key) || SORTABLE_ATTRIBUTES[0];
}

/**
 * Mengisi opsi dropdown atribut utama, tie-breaker, rentang tanaman, dan benchmark.
 */
export function populateAttributeSelects() {
  const primarySelect = document.getElementById('sort-primary');
  const tieSelect = document.getElementById('sort-tie');
  const rangeSelect = document.getElementById('range-attr');
  const benchSelect = document.getElementById('bench-attr');

  const optionsHTML = SORTABLE_ATTRIBUTES.map(
    (attr) => `<option value="${attr.key}">${attr.label}</option>`
  ).join('');

  primarySelect.innerHTML = optionsHTML;
  primarySelect.value = 'rainfall';

  tieSelect.innerHTML =
    `<option value="none">Tanpa tie-breaker</option>` + optionsHTML;
  tieSelect.value = 'temperature';

  rangeSelect.innerHTML = optionsHTML;
  rangeSelect.value = 'rainfall';

  benchSelect.innerHTML = optionsHTML;
  benchSelect.value = 'rainfall';
}

/**
 * Mengisi dropdown filter tanaman berdasarkan label unik yang tersedia.
 * @param {Array<string>} labels
 */
export function populateCropFilter(labels) {
  const select = document.getElementById('filter-crop');
  const prev = select.value;
  select.innerHTML =
    `<option value="all">Semua tanaman (${labels.length} label)</option>` +
    labels
      .map((lbl) => `<option value="${lbl}">${capitalizeLabel(lbl)}</option>`)
      .join('');
  if (labels.includes(prev)) {
    select.value = prev;
  } else {
    select.value = 'all';
  }
}

/**
 * Memperbarui angka ringkasan dataset pada header & baris info dataset.
 */
export function renderDatasetHeader(rowCount, labelCount, fileName, isCustom) {
  document.getElementById('header-row-count').textContent = formatInt(rowCount);
  document.getElementById('header-crop-count').textContent = formatInt(labelCount);
  document.getElementById('active-dataset-name').textContent = fileName;
  document.getElementById('active-dataset-info').textContent = ` · ${formatInt(rowCount)} baris, ${formatInt(labelCount)} label tanaman`;
  document.getElementById('btn-reset-dataset').hidden = !isCustom;
}

/**
 * Menampilkan metrik eksekusi pengurutan dan strip perbandingan dua versi.
 */
export function renderSortMetrics(info) {
  const {
    rowCount,
    algoMode,
    recResult,
    iterResult,
    primaryKey,
    tieKey,
    direction,
    valid,
  } = info;

  const primaryMeta = getAttributeMeta(primaryKey);
  const tieMeta = tieKey && tieKey !== 'none' && tieKey !== primaryKey ? getAttributeMeta(tieKey) : null;
  const dirLabel = direction === 'asc' ? 'menaik' : 'menurun';

  document.getElementById('metric-rows').textContent = formatInt(rowCount);
  document.getElementById('metric-rows-sub').textContent = tieMeta
    ? `${primaryMeta.shortLabel} → ${tieMeta.shortLabel} (${dirLabel})`
    : `${primaryMeta.shortLabel} (${dirLabel})`;

  const compareStrip = document.getElementById('compare-strip');
  const activeResult = algoMode === 'iterative' ? iterResult : recResult;

  if (algoMode === 'both' && recResult && iterResult) {
    compareStrip.hidden = false;
    const faster =
      recResult.durationMs <= iterResult.durationMs ? 'Rekursif lebih cepat' : 'Iteratif lebih cepat';

    document.getElementById('metric-time').textContent = `${formatNumber(recResult.durationMs, 2)} ms`;
    document.getElementById('metric-time-sub').textContent = `vs ${formatNumber(iterResult.durationMs, 2)} ms (${faster})`;

    document.getElementById('metric-comp').textContent = formatInt(recResult.comparisons);
    document.getElementById('metric-comp-sub').textContent = `Iteratif: ${formatInt(iterResult.comparisons)} perbandingan`;

    document.getElementById('cmp-rec-time').textContent = `${formatNumber(recResult.durationMs, 3)} ms`;
    document.getElementById('cmp-rec-comp').textContent = `${formatInt(recResult.comparisons)} perbandingan`;
    document.getElementById('cmp-iter-time').textContent = `${formatNumber(iterResult.durationMs, 3)} ms`;
    document.getElementById('cmp-iter-comp').textContent = `${formatInt(iterResult.comparisons)} perbandingan`;
  } else if (activeResult) {
    compareStrip.hidden = true;
    const label = algoMode === 'iterative' ? 'Iteratif (Bottom-Up)' : 'Rekursif (Top-Down)';
    document.getElementById('metric-time').textContent = `${formatNumber(activeResult.durationMs, 3)} ms`;
    document.getElementById('metric-time-sub').textContent = label;
    document.getElementById('metric-comp').textContent = formatInt(activeResult.comparisons);
    document.getElementById('metric-comp-sub').textContent = `operasi pada merge()`;
  }

  const validEl = document.getElementById('metric-valid');
  const validSub = document.getElementById('metric-valid-sub');
  const badge = document.getElementById('sort-status-badge');

  if (valid) {
    validEl.textContent = 'Valid';
    validEl.style.color = 'var(--status-ok)';
    validSub.textContent = 'terurut & stabil (<=)';
    badge.textContent = `Terurut (${formatInt(rowCount)} baris)`;
    badge.className = 'badge badge-ok';
  } else {
    validEl.textContent = 'Cek ulang';
    validEl.style.color = 'var(--status-err)';
    validSub.textContent = 'ditemukan urutan tidak sesuai';
    badge.textContent = 'Verifikasi gagal';
    badge.className = 'badge badge-low';
  }
}

/**
 * Merender tabel hasil pengurutan dengan penyorotan kolom utama & tie-breaker serta pagination.
 */
export function renderSortedTable({
  rows,
  primaryKey,
  tieKey,
  page,
  pageSize,
  onSelectCrop,
}) {
  const safeTie = tieKey && tieKey !== 'none' && tieKey !== primaryKey ? tieKey : null;

  // Sorot header kolom aktif
  document.querySelectorAll('#sorted-table thead th[data-col]').forEach((th) => {
    th.classList.remove('is-primary-col', 'is-tie-col');
    if (th.dataset.col === primaryKey) th.classList.add('is-primary-col');
    else if (safeTie && th.dataset.col === safeTie) th.classList.add('is-tie-col');
  });

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const slice = rows.slice(startIdx, startIdx + pageSize);

  const tbody = document.getElementById('sorted-table-body');
  if (slice.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="empty-cell">Tidak ada baris yang cocok dengan filter.</td></tr>`;
  } else {
    const colClass = (col) => {
      if (col === primaryKey) return ' class="cell-primary"';
      if (safeTie && col === safeTie) return ' class="cell-tie"';
      return '';
    };

    tbody.innerHTML = slice
      .map((row, idx) => {
        const num = startIdx + idx + 1;
        return `
          <tr>
            <td class="align-center mono" style="color: var(--text-muted)">${num}</td>
            <td${colClass('N')}>${row.N}</td>
            <td${colClass('P')}>${row.P}</td>
            <td${colClass('K')}>${row.K}</td>
            <td${colClass('temperature')}>${formatNumber(row.temperature, 2)}</td>
            <td${colClass('humidity')}>${formatNumber(row.humidity, 2)}</td>
            <td${colClass('ph')}>${formatNumber(row.ph, 2)}</td>
            <td${colClass('rainfall')}>${formatNumber(row.rainfall, 2)}</td>
            <td class="align-left">
              <button type="button" class="badge badge-crop" data-crop="${row.label}">
                ${capitalizeLabel(row.label)}
              </button>
            </td>
          </tr>`;
      })
      .join('');

    if (onSelectCrop) {
      tbody.querySelectorAll('[data-crop]').forEach((btn) => {
        btn.addEventListener('click', () => onSelectCrop(btn.dataset.crop));
      });
    }
  }

  const endIdx = Math.min(startIdx + slice.length, total);
  document.getElementById('page-info').textContent =
    total === 0
      ? 'Menampilkan 0 data'
      : `Menampilkan ${formatInt(startIdx + 1)}–${formatInt(endIdx)} dari ${formatInt(total)} data`;
  document.getElementById('page-indicator').textContent = `${safePage} / ${totalPages}`;
  document.getElementById('filtered-count-label').textContent = `${formatInt(total)} baris tampil`;
  document.getElementById('btn-prev-page').disabled = safePage <= 1;
  document.getElementById('btn-next-page').disabled = safePage >= totalPages;

  return { safePage, totalPages };
}

/**
 * Merender grafik dan tabel rentang kondisi dominan per label tanaman.
 */
export function renderRangesView({ summaries, primaryKey, selectedCrop, onJumpToCrop }) {
  const meta = getAttributeMeta(primaryKey);
  const secondaryKey = summaries[0]?.secondaryKey || 'temperature';
  const secondaryMeta = getAttributeMeta(secondaryKey);

  document.getElementById('range-chart-title').textContent =
    `Sebaran ${meta.label} (${meta.unit}) — Min, Q1–Q3, Median, dan Max`;
  document.getElementById('range-th-min').textContent = `Min (${meta.unit})`;
  document.getElementById('range-th-iqr').textContent = `Q1–Q3 (${meta.unit})`;
  document.getElementById('range-th-med').textContent = `Median (${meta.unit})`;
  document.getElementById('range-th-max').textContent = `Max (${meta.unit})`;
  document.getElementById('range-th-tie').textContent = `Median ${secondaryMeta.shortLabel} (${secondaryMeta.unit})`;

  const canvas = document.getElementById('crop-range-canvas');
  renderCropRangeChart(canvas, summaries, { unit: meta.unit, selectedCrop });

  // Insight ringkas otomatis berdasarkan tanaman terendah & tertinggi
  const insightEl = document.getElementById('range-insight-bar');
  if (summaries.length > 0) {
    const low = summaries[0];
    const high = summaries[summaries.length - 1];
    insightEl.innerHTML =
      `Berdasarkan hasil pengurutan <strong>${meta.shortLabel}</strong>: tanaman dengan kebutuhan paling rendah adalah ` +
      `<strong>${capitalizeLabel(low.label)}</strong> (median <strong>${formatNumber(low.primary.median, 2)} ${meta.unit}</strong>, ` +
      `rentang dominan ${formatNumber(low.primary.q1, 1)}–${formatNumber(low.primary.q3, 1)} ${meta.unit}), sedangkan yang tertinggi adalah ` +
      `<strong>${capitalizeLabel(high.label)}</strong> (median <strong>${formatNumber(high.primary.median, 2)} ${meta.unit}</strong>, ` +
      `rentang dominan ${formatNumber(high.primary.q1, 1)}–${formatNumber(high.primary.q3, 1)} ${meta.unit}).`;
  }

  const tbody = document.getElementById('range-table-body');
  tbody.innerHTML = summaries
    .map((s) => {
      const badgeClass =
        s.tier === 'Rendah' ? 'badge-low' : s.tier === 'Tinggi' ? 'badge-high' : 'badge-mid';
      const hl = selectedCrop && selectedCrop === s.label ? ' class="is-highlighted"' : '';
      return `
        <tr${hl}>
          <td class="align-left"><strong>${capitalizeLabel(s.label)}</strong></td>
          <td class="mono">${s.count}</td>
          <td class="mono">${formatNumber(s.primary.min, 2)}</td>
          <td class="cell-primary">${formatNumber(s.primary.q1, 1)} – ${formatNumber(s.primary.q3, 1)}</td>
          <td class="mono" style="font-weight: 600">${formatNumber(s.primary.median, 2)}</td>
          <td class="mono">${formatNumber(s.primary.max, 2)}</td>
          <td class="mono">${formatNumber(s.secondary.median, 2)}</td>
          <td class="align-center"><span class="badge ${badgeClass}">${s.tier}</span></td>
          <td class="align-center">
            <button type="button" class="btn btn-secondary btn-sm" data-jump-crop="${s.label}">
              Lihat data
            </button>
          </td>
        </tr>`;
    })
    .join('');

  tbody.querySelectorAll('[data-jump-crop]').forEach((btn) => {
    btn.addEventListener('click', () => onJumpToCrop(btn.dataset.jumpCrop));
  });
}

/**
 * Merender grafik running time, grafik jumlah perbandingan, model R², dan tabel benchmark.
 */
export function renderBenchmarkView({
  results,
  condition,
  showNodeRef,
  showNlognFit,
  showQuadFit,
  hoverTimeX = null,
  hoverCompX = null,
}) {
  const timeSeries = [];

  if (showNodeRef && NODE_REFERENCE_BENCHMARK[condition]) {
    const refData = NODE_REFERENCE_BENCHMARK[condition];
    const maxLiveN = results.length > 0 ? Math.max(results[results.length - 1].n, 1000) : 10000;
    const clipped = refData.filter((pt) => pt.n <= maxLiveN);

    timeSeries.push({
      label: 'Rekursif (Node.js ref)',
      color: CHART_COLORS.nodeRec,
      dashed: [5, 5],
      pointRadius: 0,
      lineWidth: 1.6,
      data: clipped.map((r) => ({ x: r.n, y: r.recursiveMs })),
    });
    timeSeries.push({
      label: 'Iteratif (Node.js ref)',
      color: CHART_COLORS.nodeIter,
      dashed: [5, 5],
      pointRadius: 0,
      lineWidth: 1.6,
      data: clipped.map((r) => ({ x: r.n, y: r.iterativeMs })),
    });
  }

  if (results.length > 0) {
    timeSeries.push({
      label: 'Rekursif (Peramban)',
      color: CHART_COLORS.recursive,
      pointRadius: 3.4,
      lineWidth: 2.4,
      data: results.map((r) => ({ x: r.n, y: r.recursiveMs })),
    });
    timeSeries.push({
      label: 'Iteratif (Peramban)',
      color: CHART_COLORS.iterative,
      pointRadius: 3.4,
      lineWidth: 2.4,
      data: results.map((r) => ({ x: r.n, y: r.iterativeMs })),
    });

    if (results.length >= 3 && (showNlognFit || showQuadFit)) {
      const modelsRec = evaluateComplexityModels(results, 'recursiveMs');
      const maxN = results[results.length - 1].n;
      const denseNs = [];
      for (let step = 1; step <= 40; step++) {
        denseNs.push(Math.max(2, Math.round((maxN / 40) * step)));
      }

      if (showNlognFit) {
        timeSeries.push({
          label: 'Model c·n log n',
          color: CHART_COLORS.modelLine,
          dashed: [3, 4],
          pointRadius: 0,
          lineWidth: 1.7,
          data: denseNs.map((n) => ({ x: n, y: modelsRec.nlogn.predict(n) })),
        });
      }

      if (showQuadFit) {
        timeSeries.push({
          label: 'Model c·n²',
          color: CHART_COLORS.modelQuad,
          dashed: [8, 4],
          pointRadius: 0,
          lineWidth: 1.7,
          data: denseNs.map((n) => ({ x: n, y: modelsRec.quadratic.predict(n) })),
        });
      }
    }
  }

  const timeCanvas = document.getElementById('bench-time-canvas');
  const timeMeta = renderLineChart(timeCanvas, {
    series: timeSeries,
    yFormat: 'ms',
    xLabel: 'Ukuran masukan (n)',
    yLabel: 'Waktu (ms)',
    hoverX: hoverTimeX,
    emptyMessage: 'Aktifkan referensi atau tekan “Jalankan uji” untuk menampilkan grafik.',
  });
  timeCanvas._chartMeta = { meta: timeMeta, series: timeSeries, unit: 'ms', format: 'ms' };

  const compSeries =
    results.length > 0
      ? [
          {
            label: 'Rekursif',
            color: CHART_COLORS.recursive,
            pointRadius: 3.4,
            lineWidth: 2.3,
            data: results.map((r) => ({ x: r.n, y: r.recursiveComparisons })),
          },
          {
            label: 'Iteratif',
            color: CHART_COLORS.iterative,
            pointRadius: 3.4,
            lineWidth: 2.3,
            data: results.map((r) => ({ x: r.n, y: r.iterativeComparisons })),
          },
        ]
      : [];

  const compCanvas = document.getElementById('bench-comp-canvas');
  const compMeta = renderLineChart(compCanvas, {
    series: compSeries,
    yFormat: 'int',
    xLabel: 'Ukuran masukan (n)',
    yLabel: 'Jumlah perbandingan',
    hoverX: hoverCompX,
    emptyMessage: 'Jumlah perbandingan muncul saat uji peramban dijalankan.',
  });
  compCanvas._chartMeta = { meta: compMeta, series: compSeries, unit: 'perbandingan', format: 'int' };

  // Tabel hasil
  const tbody = document.getElementById('bench-table-body');
  if (results.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">Belum ada hasil uji peramban. Tekan “Jalankan uji”.</td></tr>`;
    document.getElementById('bench-model-grid').hidden = true;
    document.getElementById('btn-export-bench').disabled = true;
    return;
  }

  document.getElementById('btn-export-bench').disabled = false;

  tbody.innerHTML = results
    .map((r) => {
      const ratioTime = r.recursiveMs > 0 ? r.iterativeMs / r.recursiveMs : 1;
      const ratioNlogN = r.n > 1 ? comparisonRatio(r.recursiveComparisons, r.n) : 0;
      return `
        <tr>
          <td class="mono" style="font-weight: 600">${formatInt(r.n)}</td>
          <td class="cell-rec">${formatNumber(r.recursiveMs, 4)}</td>
          <td class="cell-iter">${formatNumber(r.iterativeMs, 4)}</td>
          <td class="mono">${formatNumber(ratioTime, 2)}×</td>
          <td class="mono">${formatInt(r.recursiveComparisons)}</td>
          <td class="mono">${formatInt(r.iterativeComparisons)}</td>
          <td class="mono">${r.n > 1 ? formatNumber(ratioNlogN, 3) : '—'}</td>
        </tr>`;
    })
    .join('');

  // Ringkasan kecocokan model R²
  if (results.length >= 4) {
    const recModels = evaluateComplexityModels(results, 'recursiveMs');
    const iterModels = evaluateComplexityModels(results, 'iterativeMs');
    const modelGrid = document.getElementById('bench-model-grid');
    modelGrid.hidden = false;

    const r2Class = (val) => (val >= 0.96 ? 'fit-good' : val < 0.9 ? 'fit-bad' : '');
    modelGrid.innerHTML = `
      <div class="model-box">
        <h4><span class="dot dot-rec"></span>Kecocokan Model R² — Rekursif (${recModels.pointCount} titik)</h4>
        <div class="model-row"><span>f(n) = n</span><strong class="${r2Class(recModels.linear.r2)}">${formatNumber(recModels.linear.r2, 4)}</strong></div>
        <div class="model-row"><span>f(n) = n log₂ n</span><strong class="${r2Class(recModels.nlogn.r2)}">${formatNumber(recModels.nlogn.r2, 4)}</strong></div>
        <div class="model-row"><span>f(n) = n²</span><strong class="${r2Class(recModels.quadratic.r2)}">${formatNumber(recModels.quadratic.r2, 4)}</strong></div>
      </div>
      <div class="model-box">
        <h4><span class="dot dot-iter"></span>Kecocokan Model R² — Iteratif (${iterModels.pointCount} titik)</h4>
        <div class="model-row"><span>f(n) = n</span><strong class="${r2Class(iterModels.linear.r2)}">${formatNumber(iterModels.linear.r2, 4)}</strong></div>
        <div class="model-row"><span>f(n) = n log₂ n</span><strong class="${r2Class(iterModels.nlogn.r2)}">${formatNumber(iterModels.nlogn.r2, 4)}</strong></div>
        <div class="model-row"><span>f(n) = n²</span><strong class="${r2Class(iterModels.quadratic.r2)}">${formatNumber(iterModels.quadratic.r2, 4)}</strong></div>
      </div>`;

    const last = results[results.length - 1];
    const faster = last.recursiveMs <= last.iterativeMs ? 'Rekursif' : 'Iteratif';
    const ratio = last.recursiveMs <= last.iterativeMs
      ? last.iterativeMs / last.recursiveMs
      : last.recursiveMs / last.iterativeMs;
    const nlognRatio = comparisonRatio(last.recursiveComparisons, last.n);

    document.getElementById('bench-insight-bar').innerHTML =
      `Pada ukuran terbesar <strong>n = ${formatInt(last.n)}</strong>: versi <strong>${faster}</strong> lebih cepat ` +
      `<strong>${formatNumber(ratio, 2)}×</strong> (${formatNumber(last.recursiveMs, 3)} ms vs ${formatNumber(last.iterativeMs, 3)} ms). ` +
      `Rasio perbandingan terhadap n log₂ n sebesar <strong>${formatNumber(nlognRatio, 3)}</strong> dan R² model n² hanya ` +
      `<strong>${formatNumber(recModels.quadratic.r2, 3)}</strong>, menegaskan pertumbuhan sesuai <strong>O(n log n)</strong>.`;
  }
}

/**
 * Memasang interaksi tooltip hover pada grafik garis Canvas.
 */
export function attachLineTooltip(canvasId, tooltipId, onHoverX) {
  const canvas = document.getElementById(canvasId);
  const tooltip = document.getElementById(tooltipId);
  if (!canvas || !tooltip) return;

  let lastX = null;

  canvas.addEventListener('mousemove', (event) => {
    const info = canvas._chartMeta;
    if (!info || !info.meta || !info.series || info.series.length === 0) {
      tooltip.classList.remove('is-visible');
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const { pad, plotW, xMax } = info.meta;

    if (mx < pad.left || mx > pad.left + plotW) {
      tooltip.classList.remove('is-visible');
      if (lastX !== null) {
        lastX = null;
        onHoverX(null);
      }
      return;
    }

    const targetX = ((mx - pad.left) / plotW) * xMax;

    // Cari titik n terdekat dari seri utama yang memiliki pointRadius > 0 (atau seri pertama)
    const refSeries = info.series.find((s) => s.pointRadius > 0) || info.series[0];
    let nearest = refSeries.data[0];
    let bestDist = Infinity;
    for (const pt of refSeries.data) {
      const dist = Math.abs(pt.x - targetX);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = pt;
      }
    }

    if (!nearest) return;

    if (nearest.x !== lastX) {
      lastX = nearest.x;
      onHoverX(nearest.x);
    }

    // Bangun konten tooltip untuk semua seri di titik x terdekat
    const rows = info.series
      .filter((s) => !s.label.startsWith('Model'))
      .map((s) => {
        const match = s.data.find((d) => d.x === nearest.x);
        if (!match) return '';
        const valText =
          info.format === 'int'
            ? formatInt(match.y)
            : `${formatNumber(match.y, 4)} ms`;
        return `
          <div class="tooltip-row">
            <span style="display:inline-flex;align-items:center;gap:6px">
              <span class="dot" style="background:${s.color}"></span>
              ${s.label}
            </span>
            <strong>${valText}</strong>
          </div>`;
      })
      .filter(Boolean)
      .join('');

    tooltip.innerHTML = `<div class="tooltip-title">n = ${formatInt(nearest.x)}</div>${rows}`;
    tooltip.classList.add('is-visible');

    const px = info.meta.sx(nearest.x);
    const leftPos = px > rect.width * 0.62 ? px - tooltip.offsetWidth - 12 : px + 14;
    tooltip.style.left = `${Math.max(8, leftPos)}px`;
    tooltip.style.top = '18px';
  });

  canvas.addEventListener('mouseleave', () => {
    tooltip.classList.remove('is-visible');
    if (lastX !== null) {
      lastX = null;
      onHoverX(null);
    }
  });
}

/**
 * Mengisi tab "Analisis & Kode" dengan tabel teoretis, ringkasan laporan, snippet kode, dan anggota.
 */
export function renderAnalysisTab() {
  document.getElementById('theory-table-body').innerHTML = THEORETICAL_TABLE.map(
    (row) => `
      <tr>
        <td class="align-left"><strong>${row.aspect}</strong></td>
        <td class="align-center cell-rec">${row.recursive}</td>
        <td class="align-center cell-iter">${row.iterative}</td>
        <td class="align-left" style="color: var(--text-secondary)">${row.note}</td>
      </tr>`
  ).join('');

  document.getElementById('report-summary-body').innerHTML = REPORT_SUMMARY_10K.map(
    (row) => `
      <tr>
        <td class="align-left"><strong>${row.condition}</strong></td>
        <td class="cell-rec">${formatNumber(row.recMs, 2)}</td>
        <td class="cell-iter">${formatNumber(row.iterMs, 2)}</td>
        <td class="mono">${formatInt(row.recComp)}</td>
        <td class="mono">${formatInt(row.iterComp)}</td>
      </tr>`
  ).join('');

  document.getElementById('code-merge').textContent = SOURCE_SNIPPETS.merge;
  document.getElementById('code-rekursif').textContent = SOURCE_SNIPPETS.rekursif;
  document.getElementById('code-iteratif').textContent = SOURCE_SNIPPETS.iteratif;

  document.getElementById('group-meta-line').textContent =
    `${GROUP_INFO.course} · Dosen: ${GROUP_INFO.lecturer} · ${GROUP_INFO.institution} (${GROUP_INFO.year})`;

  document.getElementById('member-list').innerHTML = GROUP_INFO.members
    .map(
      (m) => `
        <div class="member-item">
          <div class="member-name">${m.name}</div>
          <div class="member-nim">${m.nim}</div>
        </div>`
    )
    .join('');

  document.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const key = btn.dataset.copy;
      const text = SOURCE_SNIPPETS[key] || '';
      try {
        await navigator.clipboard.writeText(text);
        showToast('Kode disalin ke clipboard.');
      } catch {
        showToast('Gagal menyalin kode.', true);
      }
    });
  });
}

/**
 * Mengunduh string teks sebagai berkas CSV di peramban.
 */
export function downloadCSV(content, filename) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Menampilkan notifikasi singkat (toast).
 */
export function showToast(message, isError = false) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = isError ? 'toast is-error' : 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3000);
}
