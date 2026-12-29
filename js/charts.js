/**
 * Modul Visualisasi Grafik (Canvas High-DPI) — SortirTani
 *
 * Merender tiga grafik interaktif tajam tanpa ketergantungan library eksternal:
 *   1. renderLineChart()     — Grafik garis running time & jumlah perbandingan
 *                              dengan dukungan overlay kurva referensi Node.js
 *                              dan kurva model kompleksitas (c·n, c·n log n, c·n²).
 *   2. renderCropRangeChart() — Grafik horizontal rentang kondisi (Min–Q1–Median–Q3–Max)
 *                              seluruh 22 jenis tanaman untuk melihat pola dominan.
 *   3. attachLineTooltip()   — Tooltip interaktif saat kursor melayang di atas grafik.
 */

import { formatNumber, formatInt } from './analytics.js';

export const CHART_COLORS = {
  recursive: '#1E6B7B',
  recursiveSoft: 'rgba(30, 107, 123, 0.14)',
  iterative: '#C96A2B',
  iterativeSoft: 'rgba(201, 106, 43, 0.14)',
  nodeRec: 'rgba(30, 107, 123, 0.55)',
  nodeIter: 'rgba(201, 106, 43, 0.55)',
  modelLine: '#2F6F4E',
  modelQuad: '#9A3D3D',
  grid: '#E6EAE2',
  axis: '#BFC7BA',
  text: '#516056',
  textStrong: '#1D2B22',
  rangeLow: '#C96A2B',
  rangeMid: '#2F6F4E',
  rangeHigh: '#1E6B7B',
};

/**
 * Menyesuaikan ukuran Canvas untuk layar Retina / High-DPI.
 * @param {HTMLCanvasElement} canvas
 * @param {number} heightCss
 * @returns {{ ctx: CanvasRenderingContext2D, width: number, height: number }}
 */
function setupCanvas(canvas, heightCss) {
  const parentWidth = canvas.parentElement ? canvas.parentElement.clientWidth : 640;
  const width = Math.max(280, parentWidth);
  const height = heightCss;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  return { ctx, width, height };
}

/**
 * Memilih batas maksimum sumbu Y yang "rapi" agar label sumbu mudah dibaca.
 * @param {number} rawMax
 * @returns {number}
 */
function niceMax(rawMax) {
  if (rawMax <= 0) return 1;
  const exp = Math.floor(Math.log10(rawMax));
  const frac = rawMax / Math.pow(10, exp);
  let niceFrac = 10;
  if (frac <= 1) niceFrac = 1;
  else if (frac <= 2) niceFrac = 2;
  else if (frac <= 2.5) niceFrac = 2.5;
  else if (frac <= 5) niceFrac = 5;
  else if (frac <= 7.5) niceFrac = 7.5;
  return niceFrac * Math.pow(10, exp);
}

/**
 * Menggambar grafik garis multi-seri pada Canvas dengan titik hover interaktif.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {object} config
 * @param {Array<{label: string, color: string, data: Array<{x:number,y:number}>, dashed?: boolean, pointRadius?: number, lineWidth?: number}>} config.series
 * @param {string} [config.yUnit='ms']
 * @param {'ms'|'int'} [config.yFormat='ms']
 * @param {string} [config.xLabel='Ukuran masukan (n)']
 * @param {string} [config.yLabel='Waktu (ms)']
 * @param {number} [config.height=300]
 * @param {number|null} [config.hoverX=null]
 */
export function renderLineChart(canvas, config) {
  if (!canvas) return null;
  const {
    series = [],
    yFormat = 'ms',
    xLabel = 'Ukuran masukan (n)',
    yLabel = 'Waktu (ms)',
    height = 310,
    hoverX = null,
    emptyMessage = 'Jalankan pengujian untuk menampilkan grafik.',
  } = config;

  const { ctx, width } = setupCanvas(canvas, height);

  const nonEmpty = series.filter((s) => s.data && s.data.length > 0);
  if (nonEmpty.length === 0) {
    ctx.fillStyle = CHART_COLORS.text;
    ctx.font = '500 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emptyMessage, width / 2, height / 2);
    return null;
  }

  const pad = { top: 20, right: 24, bottom: 48, left: yFormat === 'int' ? 72 : 68 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  let maxX = 1;
  let maxY = 0;
  for (const s of nonEmpty) {
    for (const pt of s.data) {
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
  }

  const xMax = maxX <= 10 ? 10 : Math.ceil(maxX / 1000) * 1000;
  const yMax = niceMax(maxY * 1.12);

  const sx = (x) => pad.left + (x / xMax) * plotW;
  const sy = (y) => pad.top + plotH - (y / yMax) * plotH;

  // Grid horizontal & label sumbu Y
  const yTicks = 5;
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  for (let i = 0; i <= yTicks; i++) {
    const val = (yMax / yTicks) * i;
    const py = sy(val);

    ctx.strokeStyle = i === 0 ? CHART_COLORS.axis : CHART_COLORS.grid;
    ctx.lineWidth = i === 0 ? 1.2 : 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, py);
    ctx.lineTo(pad.left + plotW, py);
    ctx.stroke();

    ctx.fillStyle = CHART_COLORS.text;
    const labelText =
      yFormat === 'int'
        ? val >= 1000
          ? `${Math.round(val / 1000)}k`
          : `${Math.round(val)}`
        : val >= 1
          ? formatNumber(val, 2)
          : formatNumber(val, 3);
    ctx.fillText(labelText, pad.left - 10, py);
  }

  // Label sumbu X
  const xTicks = 5;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let i = 0; i <= xTicks; i++) {
    const val = Math.round((xMax / xTicks) * i);
    const px = sx(val);

    ctx.strokeStyle = i === 0 ? CHART_COLORS.axis : CHART_COLORS.grid;
    ctx.lineWidth = i === 0 ? 1.2 : 1;
    ctx.beginPath();
    ctx.moveTo(px, pad.top);
    ctx.lineTo(px, pad.top + plotH);
    ctx.stroke();

    ctx.fillStyle = CHART_COLORS.text;
    ctx.fillText(formatInt(val), px, pad.top + plotH + 8);
  }

  // Judul sumbu
  ctx.fillStyle = CHART_COLORS.textStrong;
  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(xLabel, pad.left + plotW / 2, height - 18);

  ctx.save();
  ctx.translate(13, pad.top + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(yLabel, 0, 0);
  ctx.restore();

  // Garis panduan hover
  if (hoverX !== null && Number.isFinite(hoverX)) {
    const hx = sx(hoverX);
    ctx.strokeStyle = 'rgba(24, 58, 44, 0.28)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(hx, pad.top);
    ctx.lineTo(hx, pad.top + plotH);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Gambar seri data
  for (const s of nonEmpty) {
    ctx.save();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.lineWidth || 2.3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (s.dashed) {
      ctx.setLineDash(Array.isArray(s.dashed) ? s.dashed : [6, 5]);
    }

    ctx.beginPath();
    s.data.forEach((pt, idx) => {
      const px = sx(pt.x);
      const py = sy(pt.y);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();

    const radius = s.pointRadius !== undefined ? s.pointRadius : 3.4;
    if (radius > 0) {
      for (const pt of s.data) {
        const px = sx(pt.x);
        const py = sy(pt.y);
        const isActive = hoverX !== null && pt.x === hoverX;

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px, py, isActive ? radius + 2.4 : radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = s.color;
        ctx.lineWidth = isActive ? 2.6 : 1.8;
        ctx.beginPath();
        ctx.arc(px, py, isActive ? radius + 2.4 : radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  return { pad, plotW, plotH, xMax, yMax, sx, sy };
}

/**
 * Menggambar grafik rentang horizontal (Min — Q1–Q3 box — Median — Max)
 * untuk seluruh label tanaman.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {Array<object>} summaries - Hasil computeCropConditionRanges()
 * @param {{ unit?: string, selectedCrop?: string|null, onHover?: Function }} options
 */
export function renderCropRangeChart(canvas, summaries, options = {}) {
  if (!canvas || !summaries || summaries.length === 0) return;

  const { unit = 'mm', selectedCrop = null } = options;
  const rowHeight = 26;
  const pad = { top: 24, right: 28, bottom: 42, left: 112 };
  const height = pad.top + summaries.length * rowHeight + pad.bottom;

  const { ctx, width } = setupCanvas(canvas, height);
  const plotW = width - pad.left - pad.right;

  let minVal = Infinity;
  let maxVal = -Infinity;
  for (const s of summaries) {
    if (s.primary.min < minVal) minVal = s.primary.min;
    if (s.primary.max > maxVal) maxVal = s.primary.max;
  }

  const rangePad = (maxVal - minVal) * 0.06 || 1;
  const xMin = Math.max(0, Math.floor((minVal - rangePad) / 5) * 5);
  const xMax = Math.ceil((maxVal + rangePad) / 5) * 5;
  const sx = (v) => pad.left + ((v - xMin) / (xMax - xMin)) * plotW;

  // Grid vertikal
  const ticks = 6;
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  for (let i = 0; i <= ticks; i++) {
    const val = xMin + ((xMax - xMin) / ticks) * i;
    const px = sx(val);

    ctx.strokeStyle = CHART_COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, pad.top);
    ctx.lineTo(px, height - pad.bottom);
    ctx.stroke();

    ctx.fillStyle = CHART_COLORS.text;
    ctx.fillText(formatNumber(val, 0), px, height - pad.bottom + 8);
  }

  ctx.fillStyle = CHART_COLORS.textStrong;
  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`Rentang Nilai (${unit})`, pad.left + plotW / 2, height - 16);

  // Gambar tiap baris tanaman
  summaries.forEach((s, idx) => {
    const cy = pad.top + idx * rowHeight + rowHeight / 2;
    const isSelected = selectedCrop && selectedCrop === s.label;

    if (isSelected) {
      ctx.fillStyle = 'rgba(47, 111, 78, 0.10)';
      ctx.fillRect(0, pad.top + idx * rowHeight, width, rowHeight);
    } else if (idx % 2 === 1) {
      ctx.fillStyle = 'rgba(24, 58, 44, 0.025)';
      ctx.fillRect(pad.left, pad.top + idx * rowHeight, plotW, rowHeight);
    }

    const tierColor =
      s.tier === 'Rendah'
        ? CHART_COLORS.rangeLow
        : s.tier === 'Tinggi'
          ? CHART_COLORS.rangeHigh
          : CHART_COLORS.rangeMid;

    // Label nama tanaman di kiri
    ctx.font = isSelected
      ? '700 12px "Plus Jakarta Sans", system-ui, sans-serif'
      : '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = isSelected ? CHART_COLORS.textStrong : CHART_COLORS.text;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(capitalizeLabel(s.label), pad.left - 12, cy);

    // Garis whisker min → max
    const x1 = sx(s.primary.min);
    const x2 = sx(s.primary.max);
    ctx.strokeStyle = 'rgba(29, 43, 34, 0.30)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x1, cy);
    ctx.lineTo(x2, cy);
    ctx.stroke();

    // Ticks ujung min & max
    ctx.beginPath();
    ctx.moveTo(x1, cy - 4);
    ctx.lineTo(x1, cy + 4);
    ctx.moveTo(x2, cy - 4);
    ctx.lineTo(x2, cy + 4);
    ctx.stroke();

    // Kotak IQR (Q1 → Q3)
    const q1x = sx(s.primary.q1);
    const q3x = sx(s.primary.q3);
    const boxW = Math.max(4, q3x - q1x);
    ctx.fillStyle = tierColor;
    ctx.globalAlpha = isSelected ? 0.92 : 0.72;
    roundRect(ctx, q1x, cy - 6, boxW, 12, 3);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Titik median
    const mx = sx(s.primary.median);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(mx, cy, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#183A2C';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(mx, cy, 3.6, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Simpan metadata untuk interaksi klik/hover
  canvas._cropMeta = { summaries, pad, rowHeight, xMin, xMax };
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function capitalizeLabel(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}
