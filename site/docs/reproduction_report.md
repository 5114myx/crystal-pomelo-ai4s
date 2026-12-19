# 水晶蜜柚采后粒化的代谢组与品质证据复现报告

在线交互报告：https://5114myx.github.io/crystal-pomelo-ai4s/  
代码与工作流仓库：https://github.com/5114myx/crystal-pomelo-ai4s

## 摘要

本项目复现 Yang 等（2025）关于“关溪蜜柚花粉异花授粉缓解水晶蜜柚采后汁胞粒化”的核心统计与图表。公开补充材料 S1 包含 0、50、80 d 三个比较的差异代谢物组均峰面积、p 值、VIP 与方向，共 235 行。复算显示：Day 0 与 Day 50 以 T 组峰面积上调为主（15/17、36/42），Day 80 反转为下调为主（106/176）；三时点 log2FC 分布差异显著（Kruskal–Wallis H = 38.006，df = 2，p = 5.585×10⁻⁹）。Day 80 苯丙烷/木质素相关模块以负效应为主（18/23 下调，中位 log2FC = −1.8929），类黄酮与糖类模块以正效应为主（中位 +1.7158、+0.7468）。这些结果与论文报告的木质素相关基因下调和粒化延迟方向一致。

## 1. 数据来源与证据分层

- 论文 DOI：10.1016/j.postharvbio.2025.113831。
- 数据：Supplementary Material S1（`mmc1.docx`），公开 URL 见 `data/source_manifest.json`。
- S1-1：T0d vs CK0d，17 行；S1-2：T50d vs CK50d，42 行；S1-3：T80d vs CK80d，176 行；合计 235 行。
- 公开摘要报告“42 类、235 个差异代谢物”。其中 42 是类别数，42 行是 Day 50 的补充表行数；二者数值相同但统计含义不同。
- 本项目严格区分：论文已报告值、补充表复算值、从公开图栅格近似数字化的值。

## 2. 预处理与质量检查

Word XML 表格被逐单元格解析，去除数字千分位逗号后写入 `data/differential_metabolites.csv`。分析前检查：

- 10 个必需字段齐全；
- `(time_day, metabolite)` 唯一；
- 峰面积均值有限且非负；
- `0 <= p_value <= 1`，`vip >= 1`；
- `direction_reported` 与 T/CK 均值方向逐行一致；
- 各时点行数等于 17 / 42 / 176，总计 235。

输入 CSV 的 SHA-256 为 `e142e578198fd7acf8e0a078d4a7b99db812b9bc91242fdf617d6e79f6b9df35`。完整 QA 见 `analysis/results/qa_report.json`。

## 3. 定量方法

所有峰面积均为正，因此直接计算：

`log2FC = log2(treatment_mean_peak_area / control_mean_peak_area)`

普通倍数变化为 `fold_change = 2^log2FC`。补充表未提供个体重复值，故不重新执行作者原流程中的重复级 t 检验、PCA 或 OPLS-DA；本项目明确把补充表上的 Kruskal–Wallis、Mann–Whitney 与模块汇总标为“二次分析”。Mann–Whitney 使用正态近似、连续性校正、并列秩校正，并对 3 个时点对做 Holm 校正。

## 4. 时间点定量与统计结果

| 比较 | n | 上调 | 下调 | log2FC 中位数 | Q1 | Q3 | 中位 fold change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| T0d vs CK0d | 17 | 15 | 2 | +1.3244 | +1.1082 | +1.5936 | 2.5043 |
| T50d vs CK50d | 42 | 36 | 6 | +1.1242 | +0.5885 | +1.6393 | 2.1798 |
| T80d vs CK80d | 176 | 70 | 106 | −1.1834 | −2.4239 | +1.1379 | 0.4403 |

Kruskal–Wallis：H = 38.006341，df = 2，p = 5.585×10⁻⁹，ε² = 0.1552。

| 时点对 | U | z | 原始 p | Holm p | rank-biserial |
| --- | ---: | ---: | ---: | ---: | ---: |
| Day 0 vs Day 50 | 294 | 1.0460 | 0.29555 | 0.29555 | +0.1765 |
| Day 0 vs Day 80 | 605 | 4.0490 | 5.145×10⁻⁵ | 1.029×10⁻⁴ | +0.5956 |
| Day 50 vs Day 80 | 1817 | 5.1144 | 3.100×10⁻⁷ | 9.300×10⁻⁷ | +0.5084 |

正的 rank-biserial 表示较前时点的 log2FC 分布整体更高。Day 0 与 Day 50 差异不显著；Day 80 相对前两个时点均显著下移。

## 5. Day 80 模块与关键品质标志物

| 模块（关键词探索性归类） | n | 上调 | 下调 | 中位 log2FC |
| --- | ---: | ---: | ---: | ---: |
| 苯丙烷/木质素相关 | 23 | 5 | 18 | −1.8929 |
| 类黄酮相关 | 9 | 6 | 3 | +1.7158 |
| 糖与碳水化合物 | 14 | 9 | 5 | +0.7468 |
| 有机酸相关 | 13 | 5 | 8 | −1.4983 |
| 氨基酸/肽相关 | 46 | 17 | 29 | −1.4125 |
| 核苷酸/含氮代谢物 | 7 | 4 | 3 | +1.3985 |
| 脂质/类脂 | 1 | 0 | 1 | −2.1786 |
| 其他 | 63 | 24 | 39 | −1.1526 |

关键标志物（Day 80，除特别注明外）：

| 代谢物 | log2FC | p | VIP | 方向 | 品质/机制含义 |
| --- | ---: | ---: | ---: | --- | --- |
| Ferulic Acid | −4.4660 | 0.0195 | 1.73 | Down | 木质素单体前体相关 |
| 3-O-p-Coumaroylquinic acid | −4.2924 | 0.0011 | 1.60 | Down | 酚酸/木质素相关分支 |
| Sinapic acid-O-glucoside | −3.5964 | 0.0110 | 1.52 | Down | 芥子酸酚类分支 |
| L-Phenylalanine | +1.5075 | 0.0003 | 1.43 | Up | 上游氨基酸，并非最终木质素表型 |
| Cinnamic Acid | +1.4447 | 0.0057 | 1.44 | Up | 上游中间体，不能单独推断下游通量 |
| Kaempferol 3-O-robinobioside | +2.2731 | 0.0069 | 1.90 | Up | 摘要点名黄酮醇 |
| Lonicerin | +2.2902 | 0.0092 | 1.83 | Up | 摘要点名黄酮（Day 0 也为 +1.5936） |
| D-Glucose | +1.4039 | 0.0392 | 1.75 | Up | 可溶性糖/品质相关 |
| Fructose | +1.7425 | 0.0304 | 1.60 | Up | 可溶性糖/品质相关 |
| D-Glucose 1-phosphate | −0.7292 | 0.0367 | 1.64 | Down | 糖磷酸中间体（Day 0 为 +0.6103） |

解释：上游 L-Phenylalanine 与 Cinnamic Acid 升高并不自动等价于木质素增加；下游 Ferulic Acid、3-O-p-Coumaroylquinic acid、Sinapic acid-O-glucoside 一致下降，并与论文报告的苯丙烷/木质素 DEG 下调和木质素积累受抑更一致。黄酮支路和糖类信号在 T 果实中相对增强，支持“碳流向黄酮等支路、品质相关可溶性糖信号保留”的假设，但仍需 SSC、TA、硬度和感官数据验证。

## 6. 六张图的复现方式

| 图 | 状态 | 本项目产出 | 关键限制 |
| --- | --- | --- | --- |
| Fig. 1 表型 | 描述重绘 | `fig1_granulation_timeline.svg` | 不复制出版社照片 |
| Fig. 2 PCA | 栅格近似数字化 | `fig2_pca_digitized.svg` + 交互版 | ±0.8 得分单位；非原始 PCA |
| Fig. 3 置换检验 | 标注值转绘 | `fig3_oplsda_intercepts.svg` | 完整置换点表未公开 |
| Fig. 4 火山图 | 补充表复算 | `fig4_volcano_235.svg` + 交互版 | 非完整约 2 万特征矩阵的逐点复制 |
| Fig. 5 通路富集 | 模块证据替代 | `fig5_module_heatmap.svg` | 未伪造未公开的 GeneRatio/padj |
| Fig. 6 机制图 | 摘要式重绘 | `fig6_mechanism_summary.svg` | 非 RNA-seq counts 的独立复算 |

从公开 Fig. 4 图例转录的全特征计数为：Day 0 497↑/823↓/18347 NS；Day 50 1200↑/1389↓/17283 NS；Day 80 2251↑/2965↓/14576 NS。这些是论文图面标注值，与补充表 235 行复算分开报告。Fig. 3 的公开截距为 R² = 0.94/0.98/0.94，Q² = −1.78/−1.21/−1.72，观测 R² 均为 1.0。

## 7. 结论与下一步

补充表复算与论文报告形成收敛证据：T 果实中苯丙烷/木质素下游酚类显著降低，黄酮与糖类信号升高，结合文献报告的 49/54 个木质素相关 DEG 下调，支持异花授粉通过抑制木质素积累延缓 80 d 粒化。

获得自己的实验数据后，下一步应使用重复级峰面积矩阵重新执行：QC 样本 RSD、数据归一化、PCA/OPLS-DA 置换检验、VIP 与 FDR 校正差异检验、KEGG 富集、代谢物–SSC/TA/硬度/粒化指数 Spearman 相关与中介/网络分析。模板见 `data/templates/`。

## 8. 可复现性文件

- `skills/crystal-pomelo-metabolomics/SKILL.md`
- `analysis/results/summary.json`
- `analysis/results/cleaned_metabolites.csv`
- `analysis/results/qa_report.json`
- `analysis/results/analysis_run_log.md`
- `workflow/invocation_record.json`
