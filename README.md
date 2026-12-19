# 水晶蜜柚 AI4S：代谢组、峰面积与果实品质复现工作流

面向真实科研任务的可追溯复现项目：以 Yang 等（2025）水晶蜜柚异花授粉缓解采后汁胞粒化的论文为对象，从公开补充材料提取 235 个差异代谢物的组均 LC-MS 峰面积，完成定量、统计检验、模块解释、6 张核心图复现，并发布为可交互的静态网站。

- **GitHub 仓库**：https://github.com/5114myx/crystal-pomelo-ai4s
- **GitHub Pages 在线站点**：https://5114myx.github.io/crystal-pomelo-ai4s/

**论文**：Yang, J., Duan, M., Zhang, B., Shi, W., Yan, S., Li, X., Long, C., Liu, H., Guo, L., Zhang, H., & Zhou, X. (2025). *Metabolome and transcriptome analyses reveal that pollination with 'Guanxi' honey pomelo pollen alleviates the postharvest fruit granulation of 'crystal' honey pomelo*. Postharvest Biology and Technology, 230, 113831. [DOI](https://doi.org/10.1016/j.postharvbio.2025.113831)

## 项目成果

- 自建 Codex SKILL：`skills/crystal-pomelo-metabolomics/`，按官方 `skill-creator` 初始化器生成并通过 `quick_validate.py` 校验。
- 235 行可审计数据：17（Day 0）+ 42（Day 50）+ 176（Day 80），每行含两组平均峰面积、p 值、VIP 与方向。
- 补充表复算结论：Day 0 为 15↑/2↓，Day 50 为 36↑/6↓，Day 80 为 70↑/106↓；三时点 log2FC 分布 Kruskal–Wallis H = 38.006，p = 5.585×10⁻⁹。
- 品质相关证据：Day 80 苯丙烷/木质素模块 18/23 下调（中位 log2FC −1.89），类黄酮模块 6/9 上调（+1.72），糖类模块 9/14 上调（+0.75）；Ferulic Acid 为 −4.47，Kaempferol 3-O-robinobioside 为 +2.27，Lonicerin 为 +2.29。
- 6 张图：表型时间线、PCA 近似数字化、OPLS-DA 截距摘要、235 点火山图复算、模块证据热图、苯丙烷–木质素机制摘要。
- 交互网站：`site/`，支持时间/方向/模块/关键词筛选、火山图联动表格、当前结果 CSV 下载、PCA 分组切换与关键标志物跳转。
- GitHub Pages：`.github/workflows/pages.yml` 自动部署 `site/`。

## 仓库结构

```text
.
├─ data/                         # 提取后的 235 行数据、来源清单、模板与公开标注值
├─ skills/crystal-pomelo-metabolomics/
│  ├─ SKILL.md                   # 任务目标、输入规范、步骤、质控与输出
│  ├─ agents/openai.yaml         # 官方初始化器生成的界面元数据
│  ├─ scripts/                   # 解析、统计、测试与输出校验
│  └─ references/                # 数据字典与论文复现协议
├─ analysis/results/             # 清洗表、汇总 JSON、QA、运行日志
├─ analysis/figures/             # 6 张复现 SVG
├─ workflow/invocation_record.json
├─ docs/                         # 复现报告、SKILL 副本与运行记录副本
├─ scripts/build_site_data.mjs   # 图表与静态数据构建
└─ site/                         # GitHub Pages 静态站点（无外部 CDN 依赖）
```

## 本地复现

环境要求：Node.js ≥ 20。项目运行分析不需要安装任何 npm 依赖。

```bash
npm run extract -- work/reference/mmc1.docx data/differential_metabolites.csv
npm run analyze
npm run build
npm test
npm run verify
```

仓库已经提交 `data/differential_metabolites.csv`，因此通常可从 `npm run analyze` 开始；只有重新抓取并解析补充 DOCX 时才需要先运行 `extract`。

本地预览：

```bash
python -m http.server 8765 -d site
# 浏览器打开 http://localhost:8765/
```

## SKILL 的使用与校验

自建 SKILL 的入口是 `skills/crystal-pomelo-metabolomics/SKILL.md`。在 Codex 中可直接以 `$crystal-pomelo-metabolomics` 调用。其执行记录保存在 `workflow/invocation_record.json` 和 `analysis/results/analysis_run_log.md`。

官方校验命令：

```bash
python <path-to-skill-creator>/scripts/quick_validate.py skills/crystal-pomelo-metabolomics
```

## 证据分层与边界

1. **论文已报告**：80 d 时 CK 明显粒化、T 粒化延迟；42 类共 235 个差异代谢物；54 个木质素相关 DEG 中 49 个（90.7%）下调；Fig. 4 全特征计数；Fig. 3 截距。
2. **补充表复算**：上下调计数、log2FC、fold change、模块中位效应、Kruskal–Wallis 与 Holm 校正 Mann–Whitney。
3. **栅格近似数字化**：Fig. 2 的 21 个样点坐标，仅用于复现分组格局，读数不确定性约 ±0.8 个得分单位。
4. **不得推断**：原补充表没有个体重复样本、完整约 2 万特征矩阵、SSC/TA/硬度/出汁率/感官表型或原始 RNA-seq counts。峰面积是相对响应，不是绝对浓度。

## 接入自己的水晶蜜柚原始数据

- 重复级峰面积表模板：`data/templates/raw_peak_area_matrix_template.csv`
- 果实品质表模板：`data/templates/fruit_quality_template.csv`
- 先用 `sample_id` 对齐两张表，再按四个群体/处理层级重新归一化与 QC；不要用当前组均数据替代自己的重复级矩阵。

## 引用与版权

代码与自绘图采用 MIT 风格开放复用；论文文字、图与补充材料版权归原作者及 Elsevier 所有。本仓库仅保存从公开补充表提取的事实数据、公开数值的转绘/重绘与来源链接，不在公开站点再分发出版社原始图照。
