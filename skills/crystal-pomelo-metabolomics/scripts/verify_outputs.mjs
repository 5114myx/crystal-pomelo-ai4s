#!/usr/bin/env node
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './lib.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(SCRIPT_DIR, '..', '..', '..');
const failures = [];

function check(name, callback) {
  try {
    callback();
    console.log(`✓ ${name}`);
  } catch (error) {
    failures.push({ name, message: error.message });
    console.error(`× ${name}: ${error.message}`);
  }
}

function readJson(relative) {
  return JSON.parse(readFileSync(join(ROOT, relative), 'utf8'));
}

const requiredFiles = [
  'README.md',
  'package.json',
  'data/differential_metabolites.csv',
  'data/source_manifest.json',
  'data/reported_paper_values.json',
  'data/digitized_pca_scores.json',
  'data/templates/raw_peak_area_matrix_template.csv',
  'data/templates/fruit_quality_template.csv',
  'skills/crystal-pomelo-metabolomics/SKILL.md',
  'skills/crystal-pomelo-metabolomics/agents/openai.yaml',
  'skills/crystal-pomelo-metabolomics/references/data_schema.md',
  'skills/crystal-pomelo-metabolomics/references/paper-reproduction.md',
  'analysis/results/cleaned_metabolites.csv',
  'analysis/results/summary.json',
  'analysis/results/time_summary.csv',
  'analysis/results/module_summary.csv',
  'analysis/results/marker_summary.csv',
  'analysis/results/qa_report.json',
  'analysis/results/analysis_run_log.md',
  'analysis/figures/fig1_granulation_timeline.svg',
  'analysis/figures/fig2_pca_digitized.svg',
  'analysis/figures/fig3_oplsda_intercepts.svg',
  'analysis/figures/fig4_volcano_235.svg',
  'analysis/figures/fig5_module_heatmap.svg',
  'analysis/figures/fig6_mechanism_summary.svg',
  'workflow/invocation_record.json',
  'docs/reproduction_report.md',
  'docs/SKILL.md',
  'docs/workflow_record.json',
  'site/index.html',
  'site/style.css',
  'site/app.js',
  'site/config.js',
  'site/.nojekyll',
  'site/data/metabolites.json',
  'site/data/summary.json',
  'site/data/qa.json',
  'site/data/pca.json',
  'site/data/cleaned_metabolites.csv',
  'site/assets/figures/fig1_granulation_timeline.svg',
  'site/assets/figures/fig6_mechanism_summary.svg',
  '.github/workflows/pages.yml',
];

check('required repository, analysis, docs, and site files exist', () => {
  const missing = requiredFiles.filter((relative) => !existsSync(join(ROOT, relative)));
  assert.deepEqual(missing, [], `missing files: ${missing.join(', ')}`);
});

const summary = readJson('analysis/results/summary.json');
const qa = readJson('analysis/results/qa_report.json');
const siteRows = readJson('site/data/metabolites.json');
const invocation = readJson('workflow/invocation_record.json');

check('QA report passed without errors', () => {
  assert.equal(qa.status, 'pass');
  assert.deepEqual(qa.errors, []);
  assert.ok(qa.checks.length >= 10);
});

check('bundled differential table has the published 235-row structure', () => {
  const rows = parseCsv(readFileSync(join(ROOT, 'data/differential_metabolites.csv'), 'utf8'));
  assert.equal(rows.length, 235);
  assert.equal(rows.filter((row) => Number(row.time_day) === 0).length, 17);
  assert.equal(rows.filter((row) => Number(row.time_day) === 50).length, 42);
  assert.equal(rows.filter((row) => Number(row.time_day) === 80).length, 176);
  assert.ok(rows.every((row) => Number(row.vip) >= 1));
  assert.ok(rows.every((row) => Number(row.p_value) >= 0 && Number(row.p_value) <= 1));
});

check('summary totals and direction counts are internally consistent', () => {
  assert.equal(summary.totals.metabolites, 235);
  assert.equal(summary.totals.up + summary.totals.down, 235);
  assert.deepEqual(summary.timeSummary.map((row) => row.n), [17, 42, 176]);
  assert.deepEqual(summary.timeSummary.map((row) => row.up), [15, 36, 70]);
  assert.deepEqual(summary.timeSummary.map((row) => row.down), [2, 6, 106]);
  assert.equal(summary.reportedPaper.differentialIndividualMetabolites, 235);
  assert.equal(summary.reportedPaper.downregulatedLigninRelatedDEGs, 49);
  assert.equal(summary.reportedPaper.ligninRelatedDEGs, 54);
});

check('secondary statistics are finite and reported with thresholds', () => {
  assert.ok(summary.statistics.kruskalWallis.h > 0);
  assert.ok(summary.statistics.kruskalWallis.p_value < 0.001);
  assert.equal(summary.statistics.pairwiseMannWhitney.length, 3);
  assert.ok(summary.statistics.pairwiseMannWhitney.every((row) => row.p_adjusted_holm >= 0 && row.p_adjusted_holm <= 1));
});

check('site dataset mirrors the 235 analysis rows', () => {
  assert.equal(siteRows.length, 235);
  assert.equal(siteRows.filter((row) => row.time_day === 0).length, 17);
  assert.equal(siteRows.filter((row) => row.time_day === 50).length, 42);
  assert.equal(siteRows.filter((row) => row.time_day === 80).length, 176);
  assert.ok(siteRows.every((row) => ['Up', 'Down'].includes(row.direction)));
  assert.equal(new Set(siteRows.map((row) => row.metabolite)).size >= 180, true);
});

check('workflow invocation record contains skill, QA, runtime, and key results', () => {
  assert.equal(invocation.skill, 'crystal-pomelo-metabolomics');
  assert.equal(invocation.qaStatus, 'pass');
  assert.ok(invocation.command.includes('analyze.mjs'));
  assert.ok(invocation.runtime.node);
  assert.equal(invocation.keyResults.metabolites, 235);
});

check('SKILL is complete and follows the required frontmatter shape', () => {
  const skill = readFileSync(join(ROOT, 'skills/crystal-pomelo-metabolomics/SKILL.md'), 'utf8');
  assert.match(skill, /^---\nname: crystal-pomelo-metabolomics\ndescription: .+\n---/);
  assert.ok(!skill.includes('[TODO'));
  assert.ok(skill.includes('Quality Gates'));
  assert.ok(skill.includes('Output Contract'));
  assert.ok(skill.includes('references/paper-reproduction.md'));
});

check('site entrypoint references local data, styles, scripts, and six figures', () => {
  const html = readFileSync(join(ROOT, 'site/index.html'), 'utf8');
  assert.ok(html.includes('id="volcano-svg"'));
  assert.ok(html.includes('id="pca-svg"'));
  assert.ok(html.includes('id="marker-chart"'));
  assert.ok(html.includes('style.css'));
  assert.ok(html.includes('app.js'));
  for (let figure = 1; figure <= 6; figure += 1) {
    assert.ok(html.includes(`assets/figures/fig${figure}_`), `missing figure ${figure} in HTML`);
  }
  assert.ok(!html.includes('https://cdn.'));
});

check('GitHub Pages workflow deploys the static site directory', () => {
  const workflow = readFileSync(join(ROOT, '.github/workflows/pages.yml'), 'utf8');
  assert.ok(workflow.includes('actions/upload-pages-artifact'));
  assert.ok(workflow.includes('path: ./site'));
  assert.ok(workflow.includes('actions/deploy-pages'));
});

if (failures.length > 0) {
  console.error(`\nVerification failed: ${failures.length} check(s).`);
  process.exitCode = 1;
} else {
  console.log(`\nVerification passed: ${requiredFiles.length} required files and all data invariants.`);
}

