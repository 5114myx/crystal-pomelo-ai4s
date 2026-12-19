# Paper reproduction protocol

## Source

Yang, J., Duan, M., Zhang, B., Shi, W., Yan, S., Li, X., Long, C., Liu, H., Guo, L., Zhang, H., & Zhou, X. (2025). *Metabolome and transcriptome analyses reveal that pollination with 'Guanxi' honey pomelo pollen alleviates the postharvest fruit granulation of 'crystal' honey pomelo*. Postharvest Biology and Technology, 230, 113831. https://doi.org/10.1016/j.postharvbio.2025.113831

The article is paywalled. The workflow uses the public abstract and highlights, six publisher-hosted figure images, Crossref metadata, and Supplementary Material S1 (`mmc1.docx`). Retrieval date: 2026-12-19.

## Reported facts

- Cross-pollination treatment: Crystal honey pomelo pollinated with Guanxi honey pomelo pollen. Control: self-pollination.
- Sampling: postharvest storage days 0, 50, and 80; LC-MS metabolome and RNA-seq transcriptome on juice sacs.
- Visible granulation was obvious in CK fruit by day 80 and delayed in T fruit.
- The abstract reports 42 classes and 235 individual differential metabolites across the three storage periods.
- The abstract reports 54 lignin-related DEGs, of which 49 (90.7%) were down-regulated, including PAL, C4H, CCR, F5H, and POD.
- Flavonoids such as kaempferol 3-O-robinobioside and lonicerin increased, while phenols in the lignin-accumulation route decreased in T fruit.

## Figure-by-figure reproduction status

| Published figure | Public evidence available | Reproduction method | Required caveat |
| --- | --- | --- | --- |
| Fig. 1 morphology | Publisher image and text snippet | Original SVG/CSS timeline redrawn from the described CK/T observations | Does not redistribute the publisher photograph |
| Fig. 2 PCA score plot | Publisher image | Approximate digitization of 21 labelled sample points from raster axes | Coordinates have digitization uncertainty; not raw PCA input |
| Fig. 3 OPLS-DA permutation validation | Publisher image and printed intercepts | Exact chart of printed R2/Q2 intercepts and observed R2=1.0 | Full permutation point table is unavailable |
| Fig. 4 volcano plots | Publisher image plus supplement values | Recompute volcano of the 235 supplemented differential metabolites; also display published all-feature counts separately | Supplement does not include the full ~20k feature matrix |
| Fig. 5 KEGG enrichment | Publisher image | Module evidence chart computed from supplementary rows | Exact GeneRatio/padj table is unavailable; do not invent bubble coordinates |
| Fig. 6 phenylpropanoid mechanism map | Publisher image plus supplement and reported DEG result | Redrawn mechanism summary with reported gene families and recomputed marker log2FC values | Not an independent transcriptome reanalysis |

## Supplement extraction map

- `S1-1 T0d.vs.CK0d metabolite content`: 17 rows; columns CK0d, T0d, Pvalue, VIP, Up/Down.
- `S1-2 T50d.vs.CK50d metabolite content`: 42 rows; columns CK50d, T50d, Pvalue, VIP, Up.Down.
- `S1-3 T80d.vs.CK80d metabolite content`: 176 rows; columns CK80d, T80d, Pvalue, VIP, Up/Down.
- Total: 235 rows, matching the abstract's individual-metabolite count. The 42-class count is a separate reported statistic and must not be confused with the 42 rows at day 50.

## Published all-feature counts read from Fig. 4

| Contrast | Up | Down | Not significant |
| --- | ---: | ---: | ---: |
| T0d vs CK0d | 497 | 823 | 18347 |
| T50d vs CK50d | 1200 | 1389 | 17283 |
| T80d vs CK80d | 2251 | 2965 | 14576 |

These counts are transcribed from the publisher-hosted Fig. 4 legend and are kept separate from counts recomputed from the 235-row supplementary table.

## Interpretation rules

- Describe the supplement reanalysis as a secondary analysis of selected differential metabolites.
- Describe fruit-quality implications as metabolite-level evidence unless matched SSC, TA, firmness, juice yield, granulation score, or sensory data are supplied.
- Highlight both temporal phases: treatment-enriched metabolites dominate at days 0 and 50 in the supplement, while down-regulated metabolites become the majority at day 80.
- Connect day-80 phenylpropanoid/lignin markers, reported phenylpropanoid gene suppression, and delayed granulation as convergent evidence, not proof from this reanalysis alone.

