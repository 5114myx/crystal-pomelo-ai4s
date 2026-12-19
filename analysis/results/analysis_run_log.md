# Crystal Pomelo AI4S 分析运行记录

- SKILL：`$crystal-pomelo-metabolomics`
- 调用时间（UTC）：2026-12-19T12:35:35.732Z
- 运行环境：Node v24.24.0
- 命令：`node skills/crystal-pomelo-metabolomics/scripts/analyze.mjs`
- 输入：`data/differential_metabolites.csv`
- 输入 SHA-256：`e142e578198fd7acf8e0a078d4a7b99db812b9bc91242fdf617d6e79f6b9df35`
- QA 状态：**PASS**
- 耗时：32 ms

## 定量汇总

- CK0d → T0d：17 个，上调 15，下调 2，log2FC 中位数 1.324414（Q1 1.10815，Q3 1.593551）。
- CK50d → T50d：42 个，上调 36，下调 6，log2FC 中位数 1.124172（Q1 0.588517，Q3 1.639316）。
- CK80d → T80d：176 个，上调 70，下调 106，log2FC 中位数 -1.183409（Q1 -2.42391，Q3 1.137889）。

总计 235 行，上调 121，下调 114。效应量为 log2(treatment/control)。

## 二次统计检验

- Kruskal–Wallis：H = 38.0063，df = 2，p = 1e-8，ε² = 0.1552。
- Day 0 vs Day 50：rank-biserial = 0.1765，Holm p = 0.29554523。
- Day 0 vs Day 80：rank-biserial = 0.5956，Holm p = 0.0001029。
- Day 50 vs Day 80：rank-biserial = 0.5084，Holm p = 9.3e-7。

## Day 80 模块中位效应

- 脂质/类脂（n=1）：中位 log2FC -2.178554，上调 0，下调 1。
- 苯丙烷/木质素相关（n=23）：中位 log2FC -1.892886，上调 5，下调 18。
- 有机酸相关（n=13）：中位 log2FC -1.498347，上调 5，下调 8。
- 氨基酸/肽相关（n=46）：中位 log2FC -1.412481，上调 17，下调 29。
- 其他（n=63）：中位 log2FC -1.152602，上调 24，下调 39。
- 糖与碳水化合物（n=14）：中位 log2FC 0.746797，上调 9，下调 5。
- 核苷酸/含氮代谢物（n=7）：中位 log2FC 1.398523，上调 4，下调 3。
- 类黄酮相关（n=9）：中位 log2FC 1.715794，上调 6，下调 3。

## 解释边界

- The supplement provides group means, p-values, VIP values, and directions, not individual replicates; t-tests and OPLS-DA cannot be recomputed from raw replicates.
- The full untargeted feature matrix is unavailable, so the published Fig. 4 all-feature volcano cannot be recreated point-for-point.
- Fruit-quality phenotypes (SSC, TA, firmness, juice yield, granulation score) and replicate-level transcriptome tables are not included; quality interpretation remains metabolite-level.
- The PCA score plot is an approximate raster digitization retained for visual pattern reproduction, not a substitute for raw PCA scores.
- Module classification uses name-based keyword rules and is exploratory, not an authoritative chemical ontology or KEGG enrichment analysis.
- LC-MS peak areas are relative responses and should not be reported as absolute concentrations.
