#!/usr/bin/env node
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, round } from '../skills/crystal-pomelo-metabolomics/scripts/lib.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SUMMARY_PATH = join(ROOT, 'analysis', 'results', 'summary.json');
const CLEANED_PATH = join(ROOT, 'analysis', 'results', 'cleaned_metabolites.csv');
const DIGITIZED_PATH = join(ROOT, 'data', 'digitized_pca_scores.json');
const REPORTED_PATH = join(ROOT, 'data', 'reported_paper_values.json');
const FIGURE_DIR = join(ROOT, 'analysis', 'figures');
const SITE_DATA_DIR = join(ROOT, 'site', 'data');
const SITE_FIGURE_DIR = join(ROOT, 'site', 'assets', 'figures');
const SITE_DOCS_DIR = join(ROOT, 'site', 'docs');
const DOCS_DIR = join(ROOT, 'docs');

const summary = JSON.parse(readFileSync(SUMMARY_PATH, 'utf8'));
const digitized = JSON.parse(readFileSync(DIGITIZED_PATH, 'utf8'));
const reported = JSON.parse(readFileSync(REPORTED_PATH, 'utf8'));
const rows = parseCsv(readFileSync(CLEANED_PATH, 'utf8'));

const PALETTE = {
  ink: '#102a2e',
  muted: '#61757a',
  grid: '#dce7e7',
  paper: '#fbfdfc',
  up: '#e35d4f',
  down: '#168aad',
  teal: '#0f766e',
  gold: '#d89000',
  violet: '#6d5bd0',
  dark: '#153e43',
};

const FONT = "'Microsoft YaHei','Noto Sans SC','PingFang SC','Hiragino Sans GB',sans-serif";

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function svg(width, height, body, title = '') {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
<style>
  text { font-family: ${FONT}; fill: ${PALETTE.ink}; }
  .title { font-size: 25px; font-weight: 800; letter-spacing: .2px; }
  .subtitle { font-size: 14px; fill: ${PALETTE.muted}; }
  .axis-label { font-size: 14px; font-weight: 700; fill: ${PALETTE.ink}; }
  .tick { font-size: 12px; fill: ${PALETTE.muted}; }
  .small { font-size: 12px; fill: ${PALETTE.muted}; }
  .note { font-size: 12.5px; fill: ${PALETTE.muted}; }
  .panel-title { font-size: 16px; font-weight: 800; }
  .value { font-size: 13px; font-weight: 700; }
</style>
${body}
</svg>`;
}

function text(x, y, value, cls = '', anchor = 'start', extra = '') {
  return `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}" ${extra}>${esc(value)}</text>`;
}

function buildTimeline() {
  const width = 1240;
  const height = 540;
  let body = `<rect width="${width}" height="${height}" rx="24" fill="${PALETTE.paper}"/>
<rect x="0" y="0" width="1240" height="86" rx="24" fill="url(#hero)"/>
<defs><linearGradient id="hero" x1="0" x2="1"><stop stop-color="#0f766e"/><stop offset="1" stop-color="#155e75"/></linearGradient></defs>`;
  body += text(36, 38, '图 1｜果实与汁胞粒化表型时间线', 'title', 'start', 'style="fill:white"');
  body += text(36, 64, '依据 Yang 等（2025）公开摘要与原文图 1 描述重绘；不复制出版社照片', 'subtitle', 'start', 'style="fill:#d7f4ef"');

  const centers = [240, 620, 1000];
  const times = [0, 50, 80];
  const drawFruit = (cx, cy, treatment, day) => {
    const base = treatment === 'T' ? '#dff5ec' : '#fae8d8';
    const rind = treatment === 'T' ? '#0f766e' : '#b85c2d';
    const pulp = day === 80 && treatment === 'CK' ? '#b9875f' : treatment === 'T' ? '#f4d78d' : '#e9b974';
    return `
      <circle cx="${cx}" cy="${cy}" r="56" fill="${base}" stroke="${rind}" stroke-width="4"/>
      <path d="M ${cx} ${cy - 46} C ${cx - 34} ${cy - 28}, ${cx - 34} ${cy + 28}, ${cx} ${cy + 46} C ${cx + 34} ${cy + 28}, ${cx + 34} ${cy - 28}, ${cx} ${cy - 46} Z" fill="${pulp}" opacity="0.95"/>
      <path d="M ${cx} ${cy - 40} L ${cx} ${cy + 40}" stroke="#fff8ec" stroke-width="4" opacity="0.75"/>
      <circle cx="${cx - 18}" cy="${cy - 6}" r="5" fill="${day === 80 && treatment === 'CK' ? '#7f5137' : '#f7f2d0'}" opacity="0.85"/>
      <circle cx="${cx + 18}" cy="${cy + 9}" r="5" fill="${day === 80 && treatment === 'CK' ? '#7f5137' : '#f7f2d0'}" opacity="0.85"/>
      <circle cx="${cx - 7}" cy="${cy + 23}" r="4" fill="${day === 80 && treatment === 'CK' ? '#7f5137' : '#f7f2d0'}" opacity="0.8"/>
      ${treatment === 'T' && day === 80 ? `<path d="M ${cx + 39} ${cy - 40} q 19 12 9 37" fill="none" stroke="#10b981" stroke-width="5" stroke-linecap="round"/><path d="M ${cx + 43} ${cy - 10} l 8 10 l 9 -13" fill="none" stroke="#10b981" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      ${treatment === 'CK' && day === 80 ? `<path d="M ${cx - 10} ${cy - 18} l 20 20 m 0 -20 l -20 20" stroke="#b42318" stroke-width="5" stroke-linecap="round"/>` : ''}
    `;
  };

  body += `<rect x="34" y="106" width="1172" height="150" rx="18" fill="#effaf6" stroke="#b9e3d6"/>
<rect x="34" y="278" width="1172" height="150" rx="18" fill="#fff7ef" stroke="#f0d4bd"/>`;
  body += text(58, 138, 'T 处理', 'panel-title');
  body += text(58, 162, 'Guanxi 蜜柚花粉异花授粉', 'small');
  body += text(58, 310, 'CK 对照', 'panel-title');
  body += text(58, 334, '水晶蜜柚自花授粉', 'small');

  centers.forEach((cx, index) => {
    const day = times[index];
    body += drawFruit(cx, 182, 'T', day);
    body += drawFruit(cx, 354, 'CK', day);
    body += text(cx, 254, `T ${day} d`, 'axis-label', 'middle');
    body += text(cx, 426, `CK ${day} d`, 'axis-label', 'middle');
  });

  body += `<path d="M 96 452 H 670" stroke="${PALETTE.grid}" stroke-width="4" stroke-linecap="round"/>
<circle cx="96" cy="452" r="8" fill="${PALETTE.teal}"/><circle cx="383" cy="452" r="8" fill="${PALETTE.gold}"/><circle cx="670" cy="452" r="8" fill="#b42318"/>
${text(96, 482, '0 d：成熟采后', 'small', 'middle')}${text(383, 482, '50 d：处理间差异积累', 'small', 'middle')}${text(670, 482, '80 d：CK 明显粒化；T 粒化延迟', 'value', 'middle')}`;
  body += text(36, 520, '原文结论：异花授粉在 80 d 时仍延缓汁胞粒化；本图为机制阅读用示意，不用于定量表型评分。', 'note');
  return svg(width, height, body, 'Fig. 1 granulation timeline redrawn from reported observations');
}

function buildPca() {
  const width = 1040;
  const height = 760;
  const plot = { x: 88, y: 72, w: 680, h: 574 };
  const xDomain = [-18, 38];
  const yDomain = [-55, 30];
  const sx = (value) => plot.x + ((value - xDomain[0]) / (xDomain[1] - xDomain[0])) * plot.w;
  const sy = (value) => plot.y + plot.h - ((value - yDomain[0]) / (yDomain[1] - yDomain[0])) * plot.h;
  let body = `<rect width="${width}" height="${height}" rx="24" fill="${PALETTE.paper}"/>`;
  body += text(34, 40, '图 2｜PCA 得分平面（原文图 2 近似数字化）', 'title');
  body += text(34, 63, 'PC1 解释率 24.23%，PC2 解释率 22.00%；坐标约 ±0.8 个得分单位的读数不确定性', 'subtitle');
  body += `<rect x="${plot.x}" y="${plot.y}" width="${plot.w}" height="${plot.h}" fill="white" stroke="${PALETTE.ink}" stroke-width="1.5"/>`;

  for (const tick of [-10, 0, 10, 20, 30]) {
    const x = sx(tick);
    body += `<line x1="${x}" y1="${plot.y}" x2="${x}" y2="${plot.y + plot.h}" stroke="${tick === 0 ? '#8aa0a4' : PALETTE.grid}" stroke-width="${tick === 0 ? 1.6 : 1}"/>`;
    body += text(x, plot.y + plot.h + 24, String(tick), 'tick', 'middle');
  }
  for (const tick of [-50, -25, 0, 25]) {
    const y = sy(tick);
    body += `<line x1="${plot.x}" y1="${y}" x2="${plot.x + plot.w}" y2="${y}" stroke="${tick === 0 ? '#8aa0a4' : PALETTE.grid}" stroke-width="${tick === 0 ? 1.6 : 1}"/>`;
    body += text(plot.x - 12, y + 4, String(tick), 'tick', 'end');
  }

  const groupMap = new Map(digitized.groups.map((group) => [group.id, group]));
  for (const point of digitized.points) {
    const group = groupMap.get(point.group);
    const x = sx(point.pc1);
    const y = sy(point.pc2);
    body += `<circle cx="${x}" cy="${y}" r="7.2" fill="${group.color}" stroke="white" stroke-width="1.7"><title>${esc(`${group.label} | 样点 ${point.sample} | PC1=${point.pc1}, PC2=${point.pc2}`)}</title></circle>`;
    body += text(x + 10, y - 9, String(point.sample), 'value', 'start', `style="fill:${group.color}"`);
  }

  body += text(plot.x + plot.w / 2, 716, 'PC1（24.23%）', 'axis-label', 'middle');
  body += text(24, plot.y + plot.h / 2, 'PC2（22.00%）', 'axis-label', 'middle', `transform="rotate(-90 24 ${plot.y + plot.h / 2})"`);

  body += `<rect x="806" y="90" width="200" height="322" rx="18" fill="white" stroke="${PALETTE.grid}"/>`;
  body += text(826, 124, '组别', 'panel-title');
  digitized.groups.forEach((group, index) => {
    const y = 158 + index * 34;
    body += `<circle cx="838" cy="${y - 4}" r="7" fill="${group.color}"/>`;
    body += text(856, y, group.label, 'value');
  });
  body += `<rect x="806" y="436" width="200" height="210" rx="18" fill="#f0f9f7" stroke="#c7e5df"/>`;
  body += text(826, 470, '如何阅读', 'panel-title');
  body += text(826, 500, '• 近似数字化仅复现样点格局', 'small');
  body += text(826, 526, '• QC 聚集提示检测稳定性', 'small');
  body += text(826, 552, '• 80 d CK 样点右移更分散', 'small');
  body += text(826, 578, '• 不可替代原始 PCA 得分', 'small');
  body += text(826, 616, '来源：出版社公开图 2', 'note');
  return svg(width, height, body, 'Fig. 2 PCA score plane approximate digitization');
}

function buildIntercepts() {
  const width = 1200;
  const height = 490;
  const data = reported.publishedFigure3Intercepts;
  const panelW = 322;
  const xs = [58, 439, 820];
  const top = 110;
  const bottom = 372;
  const yMin = -2;
  const yMax = 1.2;
  const sy = (value) => bottom - ((value - yMin) / (yMax - yMin)) * (bottom - top);
  let body = `<rect width="${width}" height="${height}" rx="24" fill="${PALETTE.paper}"/>`;
  body += text(32, 40, '图 3｜OPLS-DA 置换检验摘要（据原文图 3 标注值）', 'title');
  body += text(32, 64, '原文图中三组比较的观测 R² 均为 1.0；完整置换点表未随补充材料公开', 'subtitle');

  data.forEach((item, index) => {
    const x = xs[index];
    body += `<rect x="${x}" y="88" width="${panelW}" height="324" rx="15" fill="white" stroke="${PALETTE.grid}"/>`;
    body += text(x + panelW / 2, 116, item.contrast, 'panel-title', 'middle');
    const zeroY = sy(0);
    body += `<line x1="${x + 26}" y1="${zeroY}" x2="${x + panelW - 26}" y2="${zeroY}" stroke="#9cb0b3" stroke-width="1.3"/>`;
    for (const tick of [-2, -1, 0, 1]) {
      const y = sy(tick);
      body += `<line x1="${x + 26}" y1="${y}" x2="${x + panelW - 26}" y2="${y}" stroke="${tick === 0 ? '#9cb0b3' : PALETTE.grid}" stroke-width="1"/>`;
      body += text(x + 20, y + 4, String(tick), 'tick', 'end');
    }
    const cx = x + panelW / 2;
    const drawPoint = (value, color, label, dx = 0) => {
      const y = sy(value);
      return `<circle cx="${cx + dx}" cy="${y}" r="8" fill="${color}" stroke="white" stroke-width="2"/>${text(cx + dx + 13, y + 4, label, 'value', 'start', `style="fill:${color}"`)}`;
    };
    body += drawPoint(item.r2Intercept, '#2563eb', `R²₀ ${item.r2Intercept.toFixed(2)}`, -12);
    body += drawPoint(item.q2Intercept, '#dc2626', `Q²₀ ${item.q2Intercept.toFixed(2)}`, -12);
    body += drawPoint(item.observedR2, PALETTE.teal, `R² ${item.observedR2.toFixed(2)}`, 8);
  });

  body += `<circle cx="102" cy="447" r="7" fill="#2563eb"/>${text(116, 452, 'R² 截距', 'small')}`;
  body += `<circle cx="252" cy="447" r="7" fill="#dc2626"/>${text(266, 452, 'Q² 截距', 'small')}`;
  body += `<circle cx="402" cy="447" r="7" fill="${PALETTE.teal}"/>${text(416, 452, '观测 R²', 'small')}`;
  body += text(520, 452, '本图仅转绘图 3 已公开标注值；完整置换点表未公开。', 'note');
  return svg(width, height, body, 'Fig. 3 OPLS-DA permutation intercepts');
}

function buildVolcano() {
  const width = 1520;
  const height = 560;
  const times = summary.totals.times;
  const panelW = 430;
  const xs = [68, 545, 1022];
  const top = 104;
  const bottom = 462;
  const xMin = -5.6;
  const xMax = 4.3;
  const yMax = 4.1;
  const sx = (x, offset) => offset + ((x - xMin) / (xMax - xMin)) * panelW;
  const sy = (y) => bottom - (y / yMax) * (bottom - top);
  let body = `<rect width="${width}" height="${height}" rx="24" fill="${PALETTE.paper}"/>`;
  body += text(32, 40, '图 4｜235 个差异代谢物火山图复算（补充表 S1-1 至 S1-3）', 'title');
  body += text(32, 64, '点大小对应 VIP；虚线为 p = 0.05（−log10 p = 1.301）。本图不是原文约 2 万特征的全矩阵逐点复制。', 'subtitle');

  times.forEach((time, index) => {
    const x0 = xs[index];
    const timeRows = rows.filter((row) => Number(row.time_day) === time);
    const meta = summary.timeSummary.find((item) => item.time_day === time);
    body += `<rect x="${x0 - 36}" y="86" width="${panelW + 56}" height="410" rx="15" fill="white" stroke="${PALETTE.grid}"/>`;
    body += text(x0, 114, `${meta.treatment_group} vs ${meta.control_group}｜n=${meta.n}，上调 ${meta.up}，下调 ${meta.down}`, 'panel-title');
    const yThreshold = sy(-Math.log10(0.05));
    body += `<line x1="${x0}" y1="${sy(0)}" x2="${x0 + panelW}" y2="${sy(0)}" stroke="#8ca0a4" stroke-width="1.4"/>`;
    body += `<line x1="${x0}" y1="${yThreshold}" x2="${x0 + panelW}" y2="${yThreshold}" stroke="#6b7d80" stroke-width="1.2" stroke-dasharray="6 5"/>`;
    body += `<line x1="${sx(0, x0)}" y1="${top}" x2="${sx(0, x0)}" y2="${bottom}" stroke="#6b7d80" stroke-width="1.2" stroke-dasharray="6 5"/>`;
    for (const tick of [-5, -3, -1, 1, 3]) {
      const x = sx(tick, x0);
      body += `<line x1="${x}" y1="${bottom}" x2="${x}" y2="${bottom + 5}" stroke="#6b7d80"/>`;
      body += text(x, bottom + 22, String(tick), 'tick', 'middle');
    }
    for (const tick of [0, 1, 2, 3, 4]) {
      const y = sy(tick);
      body += `<line x1="${x0}" y1="${y}" x2="${x0 + panelW}" y2="${y}" stroke="${PALETTE.grid}" stroke-width="0.8"/>`;
      body += text(x0 - 8, y + 4, String(tick), 'tick', 'end');
    }
    for (const row of timeRows) {
      const x = sx(Number(row.log2fc), x0);
      const y = sy(Math.min(Number(row.neg_log10_p), yMax));
      const radius = 2.4 + (Number(row.vip) - 1) * 2.8;
      const color = row.direction_recomputed === 'Up' ? PALETTE.up : PALETTE.down;
      body += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(1)}" fill="${color}" opacity="0.68"><title>${esc(`${row.metabolite} | log2FC=${Number(row.log2fc).toFixed(2)} | p=${row.p_value} | VIP=${row.vip}`)}</title></circle>`;
    }
    body += text(x0 + panelW / 2, bottom + 48, 'log2FC（T / CK）', 'axis-label', 'middle');
    if (index === 0) body += text(x0 - 50, 280, '−log10(p)', 'axis-label', 'middle', `transform="rotate(-90 ${x0 - 50} 280)"`);
  });

  body += `<circle cx="92" cy="530" r="7" fill="${PALETTE.up}"/>${text(106, 535, '上调', 'small')}`;
  body += `<circle cx="207" cy="530" r="7" fill="${PALETTE.down}"/>${text(221, 535, '下调', 'small')}`;
  body += text(390, 535, '效应量由两组平均峰面积比计算；未获得原始重复样本，因此不复算 t 检验或 OPLS-DA。', 'note');
  return svg(width, height, body, 'Fig. 4 volcano reanalysis of 235 supplemented differential metabolites');
}

function interpolateColor(value, limit = 3) {
  const clamped = Math.max(-limit, Math.min(limit, value));
  const t = Math.abs(clamped) / limit;
  const from = clamped >= 0 ? [227, 93, 79] : [22, 138, 173];
  const to = [248, 250, 249];
  const rgb = from.map((channel, index) => Math.round(channel * t + to[index] * (1 - t)));
  return `rgb(${rgb.join(',')})`;
}

function buildModuleHeatmap() {
  const width = 1160;
  const height = 570;
  const order = [
    'phenylpropanoid_lignin',
    'flavonoid',
    'sugar_carbohydrate',
    'organic_acid',
    'amino_acid_peptide',
    'lipid_lipidlike',
    'nucleotide_nitrogen',
    'other',
  ];
  const labels = {
    phenylpropanoid_lignin: '苯丙烷 / 木质素',
    flavonoid: '类黄酮',
    sugar_carbohydrate: '糖与碳水化合物',
    organic_acid: '有机酸',
    amino_acid_peptide: '氨基酸 / 肽',
    lipid_lipidlike: '脂质 / 类脂',
    nucleotide_nitrogen: '核苷酸 / 含氮',
    other: '其他',
  };
  const times = summary.totals.times;
  const cellW = 205;
  const cellH = 49;
  const startX = 300;
  const startY = 128;
  let body = `<rect width="${width}" height="${height}" rx="24" fill="${PALETTE.paper}"/>`;
  body += text(32, 40, '图 5｜代谢模块证据热图（替代未公开的 KEGG 气泡坐标）', 'title');
  body += text(32, 64, '每格：中位 log2FC（上行）与代谢物数 n（下行）；蓝色下调、红色上调。模块由透明关键词规则注释。', 'subtitle');
  body += text(108, 108, '模块（探索性归类）', 'axis-label');
  times.forEach((time, index) => {
    body += text(startX + index * cellW + cellW / 2, 108, `Day ${time} · T vs CK`, 'axis-label', 'middle');
  });

  order.forEach((module, rowIndex) => {
    const y = startY + rowIndex * cellH;
    body += text(32, y + 30, labels[module], 'value');
    times.forEach((time, colIndex) => {
      const x = startX + colIndex * cellW;
      const item = summary.moduleSummary.find((entry) => entry.module === module && entry.time_day === time);
      if (!item) {
        body += `<rect x="${x + 3}" y="${y + 3}" width="${cellW - 6}" height="${cellH - 6}" rx="8" fill="#edf1f1"/>`;
        body += text(x + cellW / 2, y + 29, '—', 'value', 'middle', 'style="fill:#96a6a8"');
      } else {
        const fill = interpolateColor(item.median_log2fc);
        const ink = Math.abs(item.median_log2fc) > 2.1 ? 'white' : PALETTE.ink;
        body += `<rect x="${x + 3}" y="${y + 3}" width="${cellW - 6}" height="${cellH - 6}" rx="8" fill="${fill}"/>`;
        body += text(x + cellW / 2, y + 21, `${item.median_log2fc > 0 ? '+' : ''}${item.median_log2fc.toFixed(2)}`, 'value', 'middle', `style="fill:${ink}"`);
        body += text(x + cellW / 2, y + 38, `n=${item.n} · ↑${item.up} ↓${item.down}`, 'small', 'middle', `style="fill:${ink}"`);
      }
    });
  });

  const legendY = 540;
  body += `<defs><linearGradient id="div"><stop stop-color="${PALETTE.down}"/><stop offset="0.5" stop-color="#f8faf9"/><stop offset="1" stop-color="${PALETTE.up}"/></linearGradient></defs>`;
  body += `<rect x="520" y="${legendY - 12}" width="240" height="12" rx="6" fill="url(#div)"/>`;
  body += text(470, legendY, '−3', 'small', 'end') + text(770, legendY, '+3', 'small');
  body += text(800, legendY, '中位 log2FC', 'small');
  body += text(32, 542, 'Day 80：苯丙烷/木质素模块中位效应为负，黄酮与糖模块中位效应为正。', 'note');
  return svg(width, height, body, 'Fig. 5 module evidence heatmap');
}

function buildMechanism() {
  const width = 1440;
  const height = 800;
  const markerMap = new Map(
    summary.markerSummary
      .filter((item) => item.time_day === 80)
      .map((item) => [item.metabolite.toLowerCase(), item]),
  );
  const markerChip = (name, x, y, width = 270) => {
    const item = markerMap.get(name.toLowerCase());
    if (!item) return '';
    const positive = item.log2fc > 0;
    const fill = positive ? '#fff0ed' : '#ebf7fb';
    const stroke = positive ? '#ef9c92' : '#74bdd1';
    const color = positive ? '#b42318' : '#075c75';
    return `<rect x="${x}" y="${y}" width="${width}" height="50" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
      <text x="${x + 14}" y="${y + 21}" style="font-size:13px;font-weight:700;fill:${color}">${esc(name)}</text>
      <text x="${x + 14}" y="${y + 40}" style="font-size:12px;fill:${color}">${item.direction === 'Up' ? '↑' : '↓'} log2FC ${item.log2fc > 0 ? '+' : ''}${item.log2fc.toFixed(2)} · p=${item.p_value} · VIP=${item.vip}</text>`;
  };
  let body = `<defs>
    <marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 Z" fill="#4b686d"/></marker>
    <linearGradient id="conclusion" x1="0" x2="1"><stop stop-color="#0f766e"/><stop offset="1" stop-color="#155e75"/></linearGradient>
  </defs><rect width="${width}" height="${height}" rx="24" fill="${PALETTE.paper}"/>`;
  body += text(32, 40, '图 6｜异花授粉缓解水晶蜜柚汁胞粒化的机制证据图', 'title');
  body += text(32, 64, '文献转录组结论 + 本次补充表复算；仅摘要标注和公开补充表可核验，不替代完整转录组原始数据', 'subtitle');

  body += `<rect x="34" y="92" width="840" height="300" rx="20" fill="white" stroke="${PALETTE.grid}"/>`;
  body += text(58, 124, 'A｜苯丙烷 / 木质素生物合成：文献报告基因整体受抑', 'panel-title');
  const genes = ['PAL', 'C4H', '4CL', 'CCR', 'F5H', 'CAD', 'POD'];
  genes.forEach((gene, index) => {
    const x = 64 + index * 112;
    body += `<rect x="${x}" y="151" width="88" height="62" rx="13" fill="#ebf7fb" stroke="#8bc4d4" stroke-width="1.5"/>`;
    body += text(x + 44, 178, gene, 'value', 'middle', 'style="fill:#075c75"');
    body += text(x + 44, 200, '↓ 下调', 'value', 'middle', 'style="fill:#075c75"');
    if (index < genes.length - 1) body += `<line x1="${x + 91}" y1="182" x2="${x + 108}" y2="182" stroke="#4b686d" stroke-width="2" marker-end="url(#arrow)"/>`;
  });
  body += `<rect x="64" y="239" width="760" height="58" rx="14" fill="#f0f9f7" stroke="#b8ded6"/>`;
  body += text(84, 263, '文献报告：54 个木质素相关 DEG 中 49 个（90.7%）在 T 果实中显著下调，尤其 PAL、C4H、CCR、F5H、POD。', 'value');
  body += text(84, 284, '原文结论还报告 T 果实木质素积累下降，与 80 d 粒化延迟方向一致。', 'small');
  body += text(64, 330, '证据来源：公开摘要 / Highlights（REPORTED）', 'note');
  body += text(64, 355, '注意：本仓库不含原始 RNA-seq counts，不重建 Fig. 6 的逐基因热图。', 'note');

  body += `<rect x="900" y="92" width="506" height="300" rx="20" fill="white" stroke="${PALETTE.grid}"/>`;
  body += text(924, 124, 'B｜Day 80 补充表差异代谢物（RECOMPUTED）', 'panel-title');
  body += text(924, 151, '木质素 / 酚类前体整体下降', 'value', 'start', 'style="fill:#075c75"');
  body += markerChip('Ferulic Acid', 924, 164, 455);
  body += markerChip('3-O-p-Coumaroylquinic acid', 924, 220, 455);
  body += markerChip('Sinapic acid-O-glucoside', 924, 276, 455);
  body += text(924, 350, '提示：苯丙烷下游酚类供给减弱，与基因下调结论收敛。', 'note');

  body += `<rect x="34" y="420" width="640" height="336" rx="20" fill="white" stroke="${PALETTE.grid}"/>`;
  body += text(58, 452, 'C｜黄酮分支在 T 果实中增强（RECOMPUTED）', 'panel-title');
  body += markerChip('Kaempferol 3-O-robinobioside', 58, 470, 590);
  body += markerChip('Lonicerin', 58, 528, 590);
  body += text(58, 612, '文献摘要同样点名两类黄酮上调；', 'small');
  body += text(58, 636, '与苯丙烷流向木质素单体受抑的假设一致。', 'small');
  body += text(58, 688, '模块证据：Day 80 类黄酮模块 6/9 上调，中位 log2FC = +1.72。', 'value', 'start', 'style="fill:#b42318"');
  body += text(58, 722, '来源：补充表 S1-3；关键词归类为探索性解释。', 'note');

  body += `<rect x="700" y="420" width="706" height="336" rx="20" fill="white" stroke="${PALETTE.grid}"/>`;
  body += text(724, 452, 'D｜糖与品质相关信号及最终表型', 'panel-title');
  body += markerChip('D-Glucose', 724, 470, 320);
  body += markerChip('Fructose', 1060, 470, 320);
  body += text(724, 552, '可溶性糖峰面积在 T 80 d 更高；但未获得 SSC/TA/感官表型，不能等同为甜度测定。', 'small');
  body += `<rect x="724" y="583" width="656" height="136" rx="18" fill="url(#conclusion)"/>`;
  body += text(752, 620, '综合机制链', 'title', 'start', 'style="fill:white"');
  body += text(752, 652, 'T 授粉 → 苯丙烷基因下调 → 酚类/木质素前体减少 → 木质素积累受抑', 'value', 'start', 'style="fill:#e8fffb"');
  body += text(752, 680, '→ 80 d 汁胞粒化延迟；黄酮与糖类相对富集', 'value', 'start', 'style="fill:#e8fffb"');
  body += text(752, 704, '证据层级：文献转录组结论 + 补充表代谢物复算', 'small', 'start', 'style="fill:#bfeee8"');
  return svg(width, height, body, 'Fig. 6 mechanism evidence map');
}

function writeFigure(name, content) {
  mkdirSync(FIGURE_DIR, { recursive: true });
  mkdirSync(SITE_FIGURE_DIR, { recursive: true });
  writeFileSync(join(FIGURE_DIR, name), content, 'utf8');
  writeFileSync(join(SITE_FIGURE_DIR, name), content, 'utf8');
}

mkdirSync(SITE_DATA_DIR, { recursive: true });
writeFileSync(join(SITE_DATA_DIR, 'pca.json'), `${JSON.stringify(digitized, null, 2)}\n`, 'utf8');
writeFileSync(join(SITE_DATA_DIR, 'reported.json'), `${JSON.stringify(reported, null, 2)}\n`, 'utf8');
copyFileSync(CLEANED_PATH, join(SITE_DATA_DIR, 'cleaned_metabolites.csv'));
mkdirSync(SITE_DOCS_DIR, { recursive: true });
copyFileSync(
  join(ROOT, 'skills', 'crystal-pomelo-metabolomics', 'SKILL.md'),
  join(SITE_DOCS_DIR, 'SKILL.md'),
);
mkdirSync(DOCS_DIR, { recursive: true });
copyFileSync(
  join(ROOT, 'skills', 'crystal-pomelo-metabolomics', 'SKILL.md'),
  join(DOCS_DIR, 'SKILL.md'),
);
copyFileSync(join(ROOT, 'docs', 'reproduction_report.md'), join(SITE_DOCS_DIR, 'reproduction_report.md'));
copyFileSync(join(ROOT, 'workflow', 'invocation_record.json'), join(SITE_DOCS_DIR, 'workflow_record.json'));
copyFileSync(join(ROOT, 'workflow', 'invocation_record.json'), join(DOCS_DIR, 'workflow_record.json'));

writeFigure('fig1_granulation_timeline.svg', buildTimeline());
writeFigure('fig2_pca_digitized.svg', buildPca());
writeFigure('fig3_oplsda_intercepts.svg', buildIntercepts());
writeFigure('fig4_volcano_235.svg', buildVolcano());
writeFigure('fig5_module_heatmap.svg', buildModuleHeatmap());
writeFigure('fig6_mechanism_summary.svg', buildMechanism());

const figureManifest = {
  generatedAt: new Date().toISOString(),
  figures: [
    { id: 'fig1', file: 'assets/figures/fig1_granulation_timeline.svg', status: 'redrawn_schematic' },
    { id: 'fig2', file: 'assets/figures/fig2_pca_digitized.svg', status: 'digitized_approximation' },
    { id: 'fig3', file: 'assets/figures/fig3_oplsda_intercepts.svg', status: 'reported_intercepts' },
    { id: 'fig4', file: 'assets/figures/fig4_volcano_235.svg', status: 'reanalyzed_supplement' },
    { id: 'fig5', file: 'assets/figures/fig5_module_heatmap.svg', status: 'module_evidence_only' },
    { id: 'fig6', file: 'assets/figures/fig6_mechanism_summary.svg', status: 'mechanism_summary' },
  ],
};
writeFileSync(join(SITE_FIGURE_DIR, 'manifest.json'), `${JSON.stringify(figureManifest, null, 2)}\n`, 'utf8');
writeFileSync(join(FIGURE_DIR, 'manifest.json'), `${JSON.stringify(figureManifest, null, 2)}\n`, 'utf8');

console.log(JSON.stringify({ figures: figureManifest.figures.length, rows: rows.length }, null, 2));
