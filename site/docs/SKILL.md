---
name: crystal-pomelo-metabolomics
description: Analyze Crystal honey pomelo (Citrus maxima) LC-MS peak-area data, reproduce published storage-time differential-metabolite figures, and connect metabolite modules to fruit-quality and granulation evidence. Use for Crystal honey pomelo metabolomics, cross-pollination storage experiments, or the bundled Yang et al. (2025) reproduction dataset.
---

# Crystal Pomelo Metabolomics

Use this skill to turn a validated Crystal honey pomelo peak-area table into traceable statistics, publication-ready figures, a reproducibility report, and an interactive static site. Keep reported paper values separate from values recomputed from supplementary data.

## Evidence Boundary

- Read [references/paper-reproduction.md](references/paper-reproduction.md) before reproducing the bundled Yang et al. (2025) study. It records which figures can be recomputed, which are digitized approximations, and which are summaries of reported conclusions.
- Read [references/data_schema.md](references/data_schema.md) before accepting a new dataset. The current workflow consumes group-level differential peak areas. It does not invent replicate-level measurements, sensory scores, or fruit-quality phenotypes.
- Treat peak areas as relative MS response values. Do not describe them as absolute concentrations or infer soluble solid content, titratable acidity, firmness, or sensory quality unless a matched phenotype file is supplied.
- Treat the keyword module annotation as an exploratory interpretation layer. It does not replace an authoritative chemical taxonomy or a pathway enrichment database.

## Inputs

Required: a UTF-8 CSV with columns `time_day`, `contrast`, `metabolite`, `control_group`, `treatment_group`, `control_mean_peak_area`, `treatment_mean_peak_area`, `p_value`, `vip`, and `direction_reported`.

Optional:

- A local `mmc1.docx` supplementary file for `scripts/extract_supplement.mjs`.
- Replicate-level peak areas using `data/templates/raw_peak_area_matrix_template.csv`.
- Fruit-quality phenotypes using `data/templates/fruit_quality_template.csv`.

When replicate or phenotype files exist, verify sample IDs and group/time keys before merging. Do not treat a template as experimental data.

## Workflow

1. **Establish provenance.** Record DOI or file source, retrieval date, input SHA-256, and whether each value is reported, recomputed, or digitized.
2. **Extract and normalize.** If starting from `mmc1.docx`, run `node skills/crystal-pomelo-metabolomics/scripts/extract_supplement.mjs <mmc1.docx> data/differential_metabolites.csv`. Trim text, remove thousands separators, and preserve one row per metabolite-time comparison.
3. **Run quality gates.** Check required columns, nonnegative finite peak areas, `0 <= p_value <= 1`, `vip >= 1`, unique `(time_day, metabolite)` keys, expected contrasts, and consistency between reported direction and the two group means. Stop on an unexplained failure.
4. **Quantify effects.** Compute `log2FC = log2(treatment_mean_peak_area / control_mean_peak_area)` when both means are positive; otherwise use a documented `+1` pseudocount. Compute ordinary fold change, absolute log2FC, and `-log10(p)`.
5. **Annotate exploratory modules.** Classify each metabolite by transparent name rules into `phenylpropanoid_lignin`, `flavonoid`, `sugar_carbohydrate`, `organic_acid`, `amino_acid_peptide`, `lipid_lipidlike`, or `other`. Preserve unmatched names as `other`; never force a classification without a rule.
6. **Summarize and test.** Report up/down counts, median and IQR of log2FC by time and module, a tie-corrected Kruskal-Wallis test across storage times, and pairwise two-sided Mann-Whitney tests with Holm adjustment. Label these as secondary analyses of the supplied differential table.
7. **Build figures.** Produce a volcano plot from the differential table, a module-effect chart, a granulation timeline schematic, and the validated paper-specific reproductions listed in `references/paper-reproduction.md`. Label digitized and reported values as such.
8. **Write outputs.** Generate `analysis/results/summary.json`, `analysis/results/cleaned_metabolites.csv`, `analysis/results/time_summary.csv`, `analysis/results/marker_summary.csv`, `analysis/results/qa_report.json`, `analysis/results/analysis_run_log.md`, and the interactive site data under `site/data/`.
9. **Verify before delivery.** Run `npm test`, `npm run analyze`, `npm run verify`, validate the skill with the official `skill-creator/scripts/quick_validate.py`, and inspect the built site at desktop and mobile widths.

## Quality Gates

- Required counts for the bundled reproduction: 17 rows at day 0, 42 at day 50, 176 at day 80, totaling 235; no missing or duplicate keys.
- Every reported p-value is numeric and within `[0, 1]`; every VIP is at least 1; every mean peak area is greater than or equal to zero.
- Recomputed direction agrees with `direction_reported` for every row. Any discrepancy is surfaced in `qa_report.json` and blocks publication until resolved.
- Every generated number in prose traces to a JSON field, a published source value, or a documented calculation. Keep paper-reported counts separate from recomputed counts.
- Report medians and distributions when groups are skewed; do not turn group means into individual-replicate evidence.
- State the absence of raw replicates, fruit-quality phenotypes, full untargeted features, and transcriptome tables whenever those layers limit inference.

## Output Contract

- **Reproducible data:** normalized CSV, summary JSON, QA JSON, marker table, run log, and SHA-256 hashes.
- **Figures:** accessible SVG/HTML charts with titles, units, thresholds, legends, and provenance notes.
- **Report:** methods, results, figure mapping, quality checks, limitations, and next steps for the student's own raw data.
- **Interactive site:** filters for storage day, direction, module, and metabolite name; volcano/table linkage; downloadable filtered CSV; mobile layout.
- **Workflow record:** command, skill name, input/output paths, runtime versions, timestamp, QA status, and key results.

## Commands

Run from the repository root:

```text
npm run extract -- <path-to-mmc1.docx> data/differential_metabolites.csv
npm run analyze
npm run build
npm test
npm run verify
```
