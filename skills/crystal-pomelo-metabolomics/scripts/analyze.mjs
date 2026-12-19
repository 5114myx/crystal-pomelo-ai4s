#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MODULE_LABELS,
  classifyModule,
  computeEffect,
  describe,
  holmAdjust,
  kruskalWallis,
  mannWhitney,
  parseCsv,
  round,
  stringifyCsv,
} from './lib.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, '..', '..', '..');
const INPUT_PATH = resolve(process.argv[2] ?? join(REPO_ROOT, 'data', 'differential_metabolites.csv'));
const REPORTED_PATH = join(REPO_ROOT, 'data', 'reported_paper_values.json');
const RESULTS_DIR = join(REPO_ROOT, 'analysis', 'results');
const SITE_DATA_DIR = join(REPO_ROOT, 'site', 'data');
const WORKFLOW_DIR = join(REPO_ROOT, 'workflow');
const SKILL_PATH = 'skills/crystal-pomelo-metabolomics/SKILL.md';

const REQUIRED_COLUMNS = [
  'time_day',
  'contrast',
  'metabolite',
  'control_group',
  'treatment_group',
  'control_mean_peak_area',
  'treatment_mean_peak_area',
  'p_value',
  'vip',
  'direction_reported',
];

const KEY_MARKERS = [
  ['L-Phenylalanine', '苯丙烷途径起始氨基酸'],
  ['Cinnamic Acid', '肉桂酸中间体'],
  ['3-O-p-Coumaroylquinic acid', '酚酸/木质素相关分支'],
  ['Ferulic Acid', '木质素单体前体相关'],
  ['Sinapic acid-O-glucoside', '芥子酸酚类分支'],
  ['Kaempferol 3-O-robinobioside', '摘要点名的上调黄酮醇'],
  ['Lonicerin', '摘要点名的上调黄酮'],
  ['D-Glucose', '可溶性糖/品质相关'],
  ['Fructose', '可溶性糖/品质相关'],
  ['D-Glucose 1-phosphate', '糖磷酸中间体'],
];

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function writeText(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, 'utf8');
}

function writeJson(path, value) {
  writeText(path, `${JSON.stringify(value, null, 2)}\n`);
}

async function main() {
  const startedAt = new Date();
  if (!existsSync(INPUT_PATH)) throw new Error(`Input table not found: ${INPUT_PATH}`);
  if (!existsSync(REPORTED_PATH)) throw new Error(`Reported-values file not found: ${REPORTED_PATH}`);

  const reported = JSON.parse(readFileSync(REPORTED_PATH, 'utf8'));
  const rawRows = parseCsv(readFileSync(INPUT_PATH, 'utf8'));
  const header = Object.keys(rawRows[0] ?? {});
  const errors = [];
  const warnings = [];
  const checks = [];

  const addCheck = (name, pass, details) => {
    checks.push({ name, pass: Boolean(pass), details });
    if (!pass) errors.push(`${name}: ${details}`);
  };

  for (const column of REQUIRED_COLUMNS) {
    addCheck(`column:${column}`, header.includes(column), header.includes(column) ? 'present' : 'missing');
  }

  if (errors.length > 0) throw new Error(errors.join('\n'));

  const keySeen = new Map();
  const normalized = rawRows.map((raw, index) => {
    const rowNumber = index + 2;
    const timeDay = Number(raw.time_day);
    const control = Number(raw.control_mean_peak_area);
    const treatment = Number(raw.treatment_mean_peak_area);
    const pValue = Number(raw.p_value);
    const vip = Number(raw.vip);
    const metabolite = raw.metabolite.trim();

    if (!Number.isFinite(timeDay)) errors.push(`row ${rowNumber}: invalid time_day`);
    if (!metabolite) errors.push(`row ${rowNumber}: empty metabolite`);
    if (!Number.isFinite(control) || control < 0) errors.push(`row ${rowNumber}: invalid control peak area`);
    if (!Number.isFinite(treatment) || treatment < 0) errors.push(`row ${rowNumber}: invalid treatment peak area`);
    if (!Number.isFinite(pValue) || pValue < 0 || pValue > 1) errors.push(`row ${rowNumber}: p_value outside [0,1]`);
    if (!Number.isFinite(vip) || vip < 1) errors.push(`row ${rowNumber}: VIP below 1`);

    const key = `${timeDay}::${metabolite.toLowerCase()}`;
    keySeen.set(key, (keySeen.get(key) ?? 0) + 1);

    const effect = computeEffect(control, treatment);
    const directionReported = raw.direction_reported.trim();
    if (effect.direction !== directionReported) {
      errors.push(`row ${rowNumber} ${metabolite}: reported ${directionReported}, recomputed ${effect.direction}`);
    }

    return {
      rowNumber,
      time_day: timeDay,
      contrast: raw.contrast.trim(),
      metabolite,
      control_group: raw.control_group.trim(),
      treatment_group: raw.treatment_group.trim(),
      control_mean_peak_area: control,
      treatment_mean_peak_area: treatment,
      fold_change: effect.foldChange,
      log2fc: effect.log2fc,
      abs_log2fc: Math.abs(effect.log2fc),
      neg_log10_p: pValue > 0 ? -Math.log10(pValue) : 350,
      p_value: pValue,
      vip,
      direction_reported: directionReported,
      direction_recomputed: effect.direction,
      effect_formula: effect.formula,
      module: classifyModule(metabolite),
      module_label: MODULE_LABELS[classifyModule(metabolite)] ?? MODULE_LABELS.other,
      is_key_marker: KEY_MARKERS.some(([name]) => name.toLowerCase() === metabolite.toLowerCase()),
    };
  });

  const duplicateKeys = [...keySeen.entries()].filter(([, count]) => count > 1);
  addCheck('unique_time_metabolite_keys', duplicateKeys.length === 0, `${duplicateKeys.length} duplicates`);
  addCheck('valid_values_and_directions', errors.length === 0, errors.length === 0 ? 'all numeric and direction checks passed' : `${errors.length} issues`);

  const countsByTime = Object.fromEntries(
    [...new Set(normalized.map((row) => row.time_day))]
      .sort((a, b) => a - b)
      .map((time) => [String(time), normalized.filter((row) => row.time_day === time).length]),
  );

  const expectedCounts = reported.supplementTableCounts;
  for (const [time, count] of Object.entries(countsByTime)) {
    addCheck(`expected_rows_day_${time}`, count === expectedCounts[time], `expected ${expectedCounts[time]}, found ${count}`);
  }
  addCheck('expected_total_rows', normalized.length === expectedCounts.total, `expected ${expectedCounts.total}, found ${normalized.length}`);
  addCheck('no_zero_peak_area_pseudocount_used', normalized.every((row) => row.control_mean_peak_area > 0 && row.treatment_mean_peak_area > 0), 'all peak-area means are positive; direct ratio used');

  if (errors.length > 0) {
    const failedQa = {
      status: 'fail',
      generatedAt: new Date().toISOString(),
      inputPath: 'data/differential_metabolites.csv',
      inputSha256: sha256(INPUT_PATH),
      checks,
      errors,
      warnings,
    };
    writeJson(join(RESULTS_DIR, 'qa_report.json'), failedQa);
    throw new Error(`Quality gates failed (${errors.length}):\n${errors.join('\n')}`);
  }

  const times = [...new Set(normalized.map((row) => row.time_day))].sort((a, b) => a - b);
  const timeSummary = times.map((time) => {
    const rows = normalized.filter((row) => row.time_day === time);
    const effects = rows.map((row) => row.log2fc);
    const stats = describe(effects);
    return {
      time_day: time,
      contrast: rows[0].contrast,
      control_group: rows[0].control_group,
      treatment_group: rows[0].treatment_group,
      n: rows.length,
      up: rows.filter((row) => row.direction_recomputed === 'Up').length,
      down: rows.filter((row) => row.direction_recomputed === 'Down').length,
      mean_log2fc: round(stats.mean),
      median_log2fc: round(stats.median),
      q1_log2fc: round(stats.q1),
      q3_log2fc: round(stats.q3),
      median_fold_change: round(2 ** stats.median),
      min_log2fc: round(stats.min),
      max_log2fc: round(stats.max),
      max_abs_log2fc: round(Math.max(...effects.map(Math.abs))),
    };
  });

  const groups = times.map((time) => ({
    time_day: time,
    values: normalized.filter((row) => row.time_day === time).map((row) => row.log2fc),
  }));
  const kw = kruskalWallis(groups);
  const pairwiseRaw = [];
  for (let first = 0; first < groups.length; first += 1) {
    for (let second = first + 1; second < groups.length; second += 1) {
      const test = mannWhitney(groups[first].values, groups[second].values);
      pairwiseRaw.push({
        first_time_day: groups[first].time_day,
        second_time_day: groups[second].time_day,
        contrast: `day_${groups[first].time_day}_vs_day_${groups[second].time_day}`,
        n_first: groups[first].values.length,
        n_second: groups[second].values.length,
        u: round(test.u, 4),
        z: round(test.z, 4),
        p_value: round(test.pValue, 8),
        rank_biserial: round(test.rankBiserial, 4),
        common_language_effect: round(test.commonLanguageEffect, 4),
        interpretation: `positive rank-biserial means day ${groups[first].time_day} log2FC tends to exceed day ${groups[second].time_day}`,
      });
    }
  }
  const adjusted = holmAdjust(pairwiseRaw.map((item) => item.p_value));
  const pairwise = pairwiseRaw.map((item, index) => ({ ...item, p_adjusted_holm: round(adjusted[index], 8) }));

  const modules = [...new Set(normalized.map((row) => row.module))];
  const moduleSummary = [];
  for (const time of times) {
    for (const module of modules) {
      const rows = normalized.filter((row) => row.time_day === time && row.module === module);
      if (rows.length === 0) continue;
      const stats = describe(rows.map((row) => row.log2fc));
      moduleSummary.push({
        time_day: time,
        module,
        module_label: MODULE_LABELS[module] ?? MODULE_LABELS.other,
        n: rows.length,
        up: rows.filter((row) => row.direction_recomputed === 'Up').length,
        down: rows.filter((row) => row.direction_recomputed === 'Down').length,
        median_log2fc: round(stats.median),
        q1_log2fc: round(stats.q1),
        q3_log2fc: round(stats.q3),
        mean_log2fc: round(stats.mean),
      });
    }
  }

  const markerRole = new Map(KEY_MARKERS.map(([name, role]) => [name.toLowerCase(), role]));
  const markerSummary = normalized
    .filter((row) => markerRole.has(row.metabolite.toLowerCase()))
    .map((row) => ({
      time_day: row.time_day,
      metabolite: row.metabolite,
      role: markerRole.get(row.metabolite.toLowerCase()),
      module: row.module,
      module_label: row.module_label,
      control_mean_peak_area: row.control_mean_peak_area,
      treatment_mean_peak_area: row.treatment_mean_peak_area,
      fold_change: round(row.fold_change),
      log2fc: round(row.log2fc),
      p_value: row.p_value,
      vip: row.vip,
      direction: row.direction_recomputed,
    }));

  const totalUp = normalized.filter((row) => row.direction_recomputed === 'Up').length;
  const totalDown = normalized.length - totalUp;
  const formulaSet = [...new Set(normalized.map((row) => row.effect_formula))];
  const qaStatus = checks.every((check) => check.pass) ? 'pass' : 'fail';

  const summary = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    skill: {
      name: 'crystal-pomelo-metabolomics',
      path: SKILL_PATH,
      invocation: 'Used $crystal-pomelo-metabolomics to extract, validate, quantify, plot, and interpret the Yang et al. (2025) supplementary peak-area table.',
    },
    citation: reported.citation,
    retrievalDate: reported.retrievalDate,
    source: {
      inputFile: 'data/differential_metabolites.csv',
      inputSha256: sha256(INPUT_PATH),
      supplementaryUrl: 'https://ars.els-cdn.com/content/image/1-s2.0-S0925521425004430-mmc1.docx',
      dataLevel: 'group-level mean LC-MS peak area',
    },
    totals: {
      metabolites: normalized.length,
      up: totalUp,
      down: totalDown,
      times,
      countsByTime,
      keyMarkers: new Set(normalized.filter((row) => row.is_key_marker).map((row) => row.metabolite)).size,
    },
    methods: {
      effectFormula: formulaSet,
      thresholds: { reportedPValue: 'p < 0.05', reportedVip: 'VIP >= 1', direction: 'treatment mean compared with control mean' },
      moduleAnnotation: 'Transparent keyword rules in scripts/lib.mjs; exploratory only.',
      kruskalWallis: 'Tie-corrected H statistic across storage-time log2FC distributions.',
      pairwise: 'Two-sided Mann-Whitney normal approximation with continuity and tie correction; Holm adjustment across 3 pairs.',
    },
    timeSummary,
    statistics: {
      kruskalWallis: {
        h: round(kw.h, 6),
        raw_h: round(kw.rawH, 6),
        tie_correction: round(kw.tieCorrection, 6),
        df: kw.df,
        p_value: round(kw.pValue, 12),
        epsilon_squared: round(kw.epsilonSquared, 6),
        interpretation: 'Storage-time distributions of differential-metabolite log2FC differ if p < 0.05.',
      },
      pairwiseMannWhitney: pairwise,
    },
    moduleSummary,
    markerSummary,
    reportedPaper: reported.abstractReported,
    publishedFigure3Intercepts: reported.publishedFigure3Intercepts,
    publishedFigure4FeatureCounts: reported.publishedFigure4FeatureCounts,
    figureReproduction: [
      { figure: 'Fig. 1', status: 'redrawn_schematic', title: '果实与汁胞粒化表型时间线' },
      { figure: 'Fig. 2', status: 'digitized_approximation', title: 'PCA 得分平面近似数字化' },
      { figure: 'Fig. 3', status: 'reported_intercepts', title: 'OPLS-DA 置换检验截距摘要' },
      { figure: 'Fig. 4', status: 'reanalyzed_supplement', title: '235 个补充差异代谢物火山图复算' },
      { figure: 'Fig. 5', status: 'module_evidence_only', title: '代谢模块证据图（无未公开 GeneRatio 表）' },
      { figure: 'Fig. 6', status: 'mechanism_summary', title: '苯丙烷/木质素机制图重绘' },
    ],
    limitations: [
      'The supplement provides group means, p-values, VIP values, and directions, not individual replicates; t-tests and OPLS-DA cannot be recomputed from raw replicates.',
      'The full untargeted feature matrix is unavailable, so the published Fig. 4 all-feature volcano cannot be recreated point-for-point.',
      'Fruit-quality phenotypes (SSC, TA, firmness, juice yield, granulation score) and replicate-level transcriptome tables are not included; quality interpretation remains metabolite-level.',
      'The PCA score plot is an approximate raster digitization retained for visual pattern reproduction, not a substitute for raw PCA scores.',
      'Module classification uses name-based keyword rules and is exploratory, not an authoritative chemical ontology or KEGG enrichment analysis.',
      'LC-MS peak areas are relative responses and should not be reported as absolute concentrations.',
    ],
  };

  const cleanedColumns = [
    'time_day',
    'contrast',
    'metabolite',
    'control_group',
    'treatment_group',
    'control_mean_peak_area',
    'treatment_mean_peak_area',
    'fold_change',
    'log2fc',
    'abs_log2fc',
    'neg_log10_p',
    'p_value',
    'vip',
    'direction_reported',
    'direction_recomputed',
    'module',
    'module_label',
    'is_key_marker',
  ];
  const cleanedRows = normalized.map((row) => ({
    ...row,
    fold_change: round(row.fold_change, 8),
    log2fc: round(row.log2fc, 8),
    abs_log2fc: round(row.abs_log2fc, 8),
    neg_log10_p: round(row.neg_log10_p, 8),
  }));

  writeText(join(RESULTS_DIR, 'cleaned_metabolites.csv'), `${stringifyCsv(cleanedRows, cleanedColumns)}\n`);
  writeText(join(RESULTS_DIR, 'time_summary.csv'), `${stringifyCsv(timeSummary, Object.keys(timeSummary[0]))}\n`);
  writeText(join(RESULTS_DIR, 'module_summary.csv'), `${stringifyCsv(moduleSummary, Object.keys(moduleSummary[0]))}\n`);
  writeText(join(RESULTS_DIR, 'marker_summary.csv'), `${stringifyCsv(markerSummary, Object.keys(markerSummary[0]))}\n`);
  writeJson(join(RESULTS_DIR, 'summary.json'), summary);

  const siteRows = cleanedRows.map((row) => ({
    time_day: row.time_day,
    contrast: row.contrast,
    metabolite: row.metabolite,
    control_group: row.control_group,
    treatment_group: row.treatment_group,
    control_mean_peak_area: row.control_mean_peak_area,
    treatment_mean_peak_area: row.treatment_mean_peak_area,
    fold_change: round(row.fold_change, 5),
    log2fc: round(row.log2fc, 5),
    neg_log10_p: round(row.neg_log10_p, 5),
    p_value: row.p_value,
    vip: row.vip,
    direction: row.direction_recomputed,
    module: row.module,
    module_label: row.module_label,
    is_key_marker: row.is_key_marker,
  }));
  writeJson(join(SITE_DATA_DIR, 'metabolites.json'), siteRows);
  writeJson(join(SITE_DATA_DIR, 'summary.json'), summary);

  const outputHashes = {};
  for (const relative of [
    'analysis/results/cleaned_metabolites.csv',
    'analysis/results/time_summary.csv',
    'analysis/results/module_summary.csv',
    'analysis/results/marker_summary.csv',
    'analysis/results/summary.json',
    'site/data/metabolites.json',
    'site/data/summary.json',
  ]) {
    outputHashes[relative] = sha256(join(REPO_ROOT, relative));
  }

  const completedAt = new Date();
  const durationMs = completedAt.getTime() - startedAt.getTime();
  const qa = {
    status: qaStatus,
    generatedAt: completedAt.toISOString(),
    inputPath: 'data/differential_metabolites.csv',
    inputSha256: sha256(INPUT_PATH),
    expectedCounts,
    actualCounts: countsByTime,
    checks,
    errors,
    warnings,
    outputHashes,
  };
  writeJson(join(RESULTS_DIR, 'qa_report.json'), qa);
  writeJson(join(SITE_DATA_DIR, 'qa.json'), qa);

  const dayLines = timeSummary
    .map((item) => `- ${item.control_group} → ${item.treatment_group}：${item.n} 个，上调 ${item.up}，下调 ${item.down}，log2FC 中位数 ${item.median_log2fc}（Q1 ${item.q1_log2fc}，Q3 ${item.q3_log2fc}）。`)
    .join('\n');
  const pairLines = pairwise
    .map((item) => `- Day ${item.first_time_day} vs Day ${item.second_time_day}：rank-biserial = ${item.rank_biserial}，Holm p = ${item.p_adjusted_holm}。`)
    .join('\n');
  const moduleAt80 = moduleSummary
    .filter((item) => item.time_day === Math.max(...times))
    .sort((a, b) => a.median_log2fc - b.median_log2fc)
    .map((item) => `- ${item.module_label}（n=${item.n}）：中位 log2FC ${item.median_log2fc}，上调 ${item.up}，下调 ${item.down}。`)
    .join('\n');
  const runLog = `# Crystal Pomelo AI4S 分析运行记录\n\n- SKILL：\`$crystal-pomelo-metabolomics\`\n- 调用时间（UTC）：${completedAt.toISOString()}\n- 运行环境：Node ${process.version}\n- 命令：\`node skills/crystal-pomelo-metabolomics/scripts/analyze.mjs\`\n- 输入：\`data/differential_metabolites.csv\`\n- 输入 SHA-256：\`${sha256(INPUT_PATH)}\`\n- QA 状态：**${qaStatus.toUpperCase()}**\n- 耗时：${durationMs} ms\n\n## 定量汇总\n\n${dayLines}\n\n总计 ${normalized.length} 行，上调 ${totalUp}，下调 ${totalDown}。效应量为 ${formulaSet.join(' / ')}。\n\n## 二次统计检验\n\n- Kruskal–Wallis：H = ${round(kw.h, 4)}，df = ${kw.df}，p = ${round(kw.pValue, 8)}，ε² = ${round(kw.epsilonSquared, 4)}。\n${pairLines}\n\n## Day ${Math.max(...times)} 模块中位效应\n\n${moduleAt80}\n\n## 解释边界\n\n${summary.limitations.map((item) => `- ${item}`).join('\n')}\n`;
  writeText(join(RESULTS_DIR, 'analysis_run_log.md'), runLog);

  const invocation = {
    skill: 'crystal-pomelo-metabolomics',
    skillFile: SKILL_PATH,
    invokedBy: 'Codex AI4S workflow',
    command: 'node skills/crystal-pomelo-metabolomics/scripts/analyze.mjs',
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    durationMs,
    runtime: { node: process.version, platform: process.platform },
    input: { path: 'data/differential_metabolites.csv', sha256: sha256(INPUT_PATH) },
    outputs: Object.keys(outputHashes),
    qaStatus,
    keyResults: {
      metabolites: normalized.length,
      up: totalUp,
      down: totalDown,
      timeSummary,
      kruskalWallis: summary.statistics.kruskalWallis,
      pairwiseMannWhitney: pairwise,
    },
  };
  writeJson(join(WORKFLOW_DIR, 'invocation_record.json'), invocation);

  console.log(JSON.stringify({ qaStatus, totals: summary.totals, kruskalWallis: summary.statistics.kruskalWallis }, null, 2));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}

