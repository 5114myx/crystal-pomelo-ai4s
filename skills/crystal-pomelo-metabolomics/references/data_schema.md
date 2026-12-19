# Data schema and validation rules

## Differential metabolite table

Path: `data/differential_metabolites.csv`

| Column | Type | Rule |
| --- | --- | --- |
| `time_day` | number | Storage day; bundled dataset uses 0, 50, 80 |
| `contrast` | string | Treatment vs control label, e.g. `T80d_vs_CK80d` |
| `metabolite` | string | Non-empty metabolite name; unique within a time point |
| `control_group` | string | Control label, e.g. `CK80d` |
| `treatment_group` | string | Treatment label, e.g. `T80d` |
| `control_mean_peak_area` | number | Finite and >= 0 |
| `treatment_mean_peak_area` | number | Finite and >= 0 |
| `p_value` | number | `0 <= p_value <= 1` |
| `vip` | number | Must be >= 1 for this bundled differential table |
| `direction_reported` | string | `Up` when treatment mean is greater than control mean; `Down` otherwise |

The bundled file is extracted from Yang et al. (2025), Supplementary Material S1, tables S1-1 to S1-3. Values are group-level mean peak areas, not absolute concentrations.

## Optional replicate peak-area matrix

Template: `data/templates/raw_peak_area_matrix_template.csv`

Required identifiers are `sample_id`, `cultivar`, `pollination_group`, `storage_day`, and `replicate`. Remaining columns are metabolite peak areas. Use an explicit blank or documented missing-value code for undetected peaks.

## Optional fruit-quality table

Template: `data/templates/fruit_quality_template.csv`

Required identifiers are `sample_id`, `storage_day`, and `pollination_group`. Example phenotype columns are `granulation_index`, `juice_yield_pct`, `firmness_n`, `ssc_brix`, `ta_pct`, and `ssc_ta_ratio`. The template is a schema only and contains no experimental observations.

## Derived fields

- `log2fc`: `log2(treatment_mean_peak_area / control_mean_peak_area)` when both values are positive; otherwise `log2((treatment + 1) / (control + 1))`.
- `fold_change`: `2 ** log2fc`.
- `neg_log10_p`: `-log10(p_value)`.
- `direction_recomputed`: `Up` or `Down` from the two peak-area means.
- `module`: exploratory keyword classification described in `SKILL.md`.

