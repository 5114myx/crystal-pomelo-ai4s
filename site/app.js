(() => {
  const COLORS = {
    ink: '#102a2e',
    muted: '#63777b',
    grid: '#dce7e5',
    teal: '#0f766e',
    coral: '#e35d4f',
    blue: '#168aad',
    gold: '#d89000',
  };

  const MODULE_ORDER = [
    'phenylpropanoid_lignin',
    'flavonoid',
    'sugar_carbohydrate',
    'organic_acid',
    'amino_acid_peptide',
    'lipid_lipidlike',
    'nucleotide_nitrogen',
    'other',
  ];

  const QUALITY_READINGS = {
    phenylpropanoid_lignin: '酚类/木质素前体整体减弱',
    flavonoid: '黄酮分支相对增强',
    sugar_carbohydrate: '糖类峰面积整体偏高',
    organic_acid: '总体偏弱，需 TA 实测验证',
    amino_acid_peptide: '氨基酸/肽总体偏弱',
    lipid_lipidlike: '仅 1 项，证据有限',
    nucleotide_nitrogen: '3 上调 / 3 下调，方向混合',
    other: '未归类，仅作参考',
  };

  const LIMITATIONS_ZH = [
    '补充表只有组均值、p 值、VIP 和方向，没有个体重复峰面积；因此不能复算原始 t 检验或 OPLS-DA 全流程。',
    '完整非靶向特征矩阵未公开，无法逐点重绘原文图 4 中约 2 万个特征的全景火山图。',
    '没有同时提供 SSC、TA、硬度、出汁率、粒化评分和重复级转录组表，品质结论停留在代谢物证据层。',
    'Fig. 2 的 PCA 得分图是从公开栅格图近似数字化，只用于复现分组格局，不能代替原始得分矩阵。',
    '代谢模块由透明的名称关键词规则生成，属于探索性解释，不是权威化学本体或 KEGG 富集分析。',
    'LC-MS 峰面积是相对响应，不能直接写成绝对浓度，也不能直接等同于甜度或可溶性固形物。',
  ];

  const state = {
    time: 80,
    direction: 'all',
    module: 'all',
    search: '',
    keyOnly: false,
    sortKey: 'p_value',
    sortDir: 'asc',
    selectedId: null,
    pcaGroups: new Set(),
  };

  const app = {
    summary: null,
    metabolites: [],
    pca: null,
    qa: null,
    reported: null,
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const esc = (value) => String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

  const fmtSigned = (value, digits = 2) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return '—';
    return `${numeric > 0 ? '+' : ''}${numeric.toFixed(digits)}`;
  };

  const fmtFold = (value) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return '—';
    if (numeric >= 100 || numeric < 0.01) return numeric.toExponential(2);
    return numeric.toFixed(numeric >= 10 ? 1 : 2);
  };

  const fmtP = (value) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return '—';
    if (numeric === 0) return '<1e−300';
    if (numeric < 0.001) {
      const [mantissa, exponent] = numeric.toExponential(2).split('e');
      return `${mantissa}×10${superscript(Number(exponent))}`;
    }
    return numeric.toFixed(4);
  };

  const superscript = (value) => String(value)
    .replaceAll('-', '⁻')
    .replaceAll('0', '⁰')
    .replaceAll('1', '¹')
    .replaceAll('2', '²')
    .replaceAll('3', '³')
    .replaceAll('4', '⁴')
    .replaceAll('5', '⁵')
    .replaceAll('6', '⁶')
    .replaceAll('7', '⁷')
    .replaceAll('8', '⁸')
    .replaceAll('9', '⁹');

  const fmtSci = (value) => {
    if (!Number.isFinite(value) || value === 0) return '—';
    if (value >= 0.001) return value.toPrecision(3);
    const [mantissa, exponent] = value.toExponential(2).split('e');
    return `${Number(mantissa).toFixed(2)}×10${superscript(Number(exponent))}`;
  };

  const fmtArea = (value) => Number(value).toLocaleString('en-US');

  async function fetchJson(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.json();
  }

  function applyConfig() {
    const config = window.SITE_CONFIG ?? {};
    $$('[data-repo-link]').forEach((link) => {
      if (config.repoUrl) {
        link.href = config.repoUrl;
        link.target = '_blank';
        link.rel = 'noreferrer';
      } else {
        link.href = '#methods';
      }
    });
  }

  function bindStaticUI() {
    $('#time-tabs').addEventListener('click', (event) => {
      const button = event.target.closest('button[data-time]');
      if (!button) return;
      state.time = Number(button.dataset.time);
      state.selectedId = null;
      $$('#time-tabs button').forEach((item) => item.classList.toggle('active', item === button));
      renderExplorer();
    });

    $('#direction-tabs').addEventListener('click', (event) => {
      const button = event.target.closest('button[data-direction]');
      if (!button) return;
      state.direction = button.dataset.direction;
      $$('#direction-tabs button').forEach((item) => item.classList.toggle('active', item === button));
      renderExplorer();
    });

    $('#module-filter').addEventListener('change', (event) => {
      state.module = event.target.value;
      renderExplorer();
    });

    $('#metabolite-search').addEventListener('input', (event) => {
      state.search = event.target.value.trim();
      renderExplorer();
    });

    $('#key-only').addEventListener('change', (event) => {
      state.keyOnly = event.target.checked;
      renderExplorer();
    });

    $('#reset-filters').addEventListener('click', () => {
      state.direction = 'all';
      state.module = 'all';
      state.search = '';
      state.keyOnly = false;
      state.selectedId = null;
      $('#metabolite-search').value = '';
      $('#module-filter').value = 'all';
      $('#key-only').checked = false;
      $$('#direction-tabs button').forEach((button) => button.classList.toggle('active', button.dataset.direction === 'all'));
      renderExplorer();
    });

    $$('.data-table th button[data-sort]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.sort;
        if (state.sortKey === key) {
          state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          state.sortKey = key;
          state.sortDir = key === 'metabolite' || key === 'module_label' ? 'asc' : 'desc';
        }
        renderTable();
      });
    });

    $('#download-filtered').addEventListener('click', downloadFilteredCsv);
    setupLightbox();
  }

  function populateStaticContent() {
    const { summary, qa } = app;
    const counts = summary.totals.countsByTime;
    const timeCountText = summary.totals.times.map((time) => counts[String(time)]).join(' / ');
    $('#hero-total').textContent = summary.totals.metabolites;
    $('#hero-time-counts').textContent = timeCountText;
    $('#hero-kw-p').textContent = fmtSci(summary.statistics.kruskalWallis.p_value);
    $('#hero-deg').textContent = `${summary.reportedPaper.downregulatedLigninRelatedDEGs} / ${summary.reportedPaper.ligninRelatedDEGs}`;
    $('#finding-kw-p').textContent = fmtSci(summary.statistics.kruskalWallis.p_value);

    const markers80 = new Map(summary.markerSummary.filter((row) => row.time_day === 80).map((row) => [row.metabolite, row]));
    const module80 = new Map(summary.moduleSummary.filter((row) => row.time_day === 80).map((row) => [row.module, row]));
    const ferulic = markers80.get('Ferulic Acid');
    const cqa = markers80.get('3-O-p-Coumaroylquinic acid');
    const kaempferol = markers80.get('Kaempferol 3-O-robinobioside');
    const lonicerin = markers80.get('Lonicerin');
    const glucose = markers80.get('D-Glucose');
    const fructose = markers80.get('Fructose');
    const flavonoid = module80.get('flavonoid');
    const sugar = module80.get('sugar_carbohydrate');

    $('#finding-ferulic').textContent = fmtSigned(ferulic?.log2fc ?? -4.47);
    $('#finding-cqa').textContent = fmtSigned(cqa?.log2fc ?? -4.29);
    $('#finding-flavonoid').textContent = fmtSigned(flavonoid?.median_log2fc ?? 1.72);
    $('#finding-sugar').textContent = fmtSigned(sugar?.median_log2fc ?? 0.75);
    $('#mechanism-ferulic').textContent = fmtSigned(ferulic?.log2fc ?? -4.47);
    $('#mechanism-cqa').textContent = fmtSigned(cqa?.log2fc ?? -4.29);
    $('#mechanism-kaempferol').textContent = fmtSigned(kaempferol?.log2fc ?? 2.27);
    $('#mechanism-lonicerin').textContent = fmtSigned(lonicerin?.log2fc ?? 2.29);
    $('#mechanism-glucose').textContent = fmtSigned(glucose?.log2fc ?? 1.40);
    $('#mechanism-fructose').textContent = fmtSigned(fructose?.log2fc ?? 1.74);

    summary.totals.times.forEach((time) => {
      const button = $(`#time-tabs button[data-time="${time}"]`);
      if (button) button.innerHTML = `${time} d <small>${counts[String(time)]}</small>`;
    });

    populateModuleFilter();
    populateQualityTable();
    populateQa(qa);
    populateLimitations();
    renderMarkerChart();
  }

  function populateModuleFilter() {
    const select = $('#module-filter');
    const modules = [...new Map(app.metabolites.map((row) => [row.module, row.module_label])).entries()]
      .sort((a, b) => MODULE_ORDER.indexOf(a[0]) - MODULE_ORDER.indexOf(b[0]));
    select.innerHTML = '<option value="all">全部模块</option>' + modules
      .map(([value, label]) => `<option value="${esc(value)}">${esc(label)}</option>`)
      .join('');
  }

  function populateQualityTable() {
    const rows = app.summary.moduleSummary
      .filter((row) => row.time_day === 80)
      .sort((a, b) => MODULE_ORDER.indexOf(a.module) - MODULE_ORDER.indexOf(b.module));
    $('#quality-table-body').innerHTML = rows.map((row) => `
      <tr>
        <td><strong>${esc(row.module_label)}</strong></td>
        <td>${row.n}</td>
        <td><span class="dir-badge up">↑${row.up}</span> <span class="dir-badge down">↓${row.down}</span></td>
        <td style="color:${row.median_log2fc >= 0 ? '#b42318' : '#075c75'}">${fmtSigned(row.median_log2fc)}</td>
        <td>${esc(QUALITY_READINGS[row.module] ?? '探索性模块')}</td>
      </tr>
    `).join('');
  }

  function populateQa(qa) {
    const status = $('#qa-status');
    status.textContent = qa.status.toUpperCase();
    status.style.background = qa.status === 'pass' ? '#78ecd9' : '#ffd3cb';
    $('#qa-rows').textContent = app.summary.totals.metabolites;
    const directionCheck = qa.checks.find((check) => check.name === 'valid_values_and_directions');
    $('#qa-direction').textContent = directionCheck?.pass ? '100%' : '需检查';
    const numericPass = !qa.checks.some((check) => ['valid_values_and_directions', 'unique_time_metabolite_keys'].includes(check.name) && !check.pass);
    $('#qa-thresholds').textContent = numericPass ? '全部通过' : '存在异常';
    $('#qa-hash').textContent = `${qa.inputSha256.slice(0, 8)}…`;
    const visibleChecks = [
      ['字段完整性', qa.checks.filter((check) => check.name.startsWith('column:')).every((check) => check.pass)],
      ['唯一键', qa.checks.find((check) => check.name === 'unique_time_metabolite_keys')?.pass],
      ['数值与方向', directionCheck?.pass],
      ['Day 0 = 17', qa.checks.find((check) => check.name === 'expected_rows_day_0')?.pass],
      ['Day 50 = 42', qa.checks.find((check) => check.name === 'expected_rows_day_50')?.pass],
      ['Day 80 = 176', qa.checks.find((check) => check.name === 'expected_rows_day_80')?.pass],
      ['总计 235', qa.checks.find((check) => check.name === 'expected_total_rows')?.pass],
    ];
    $('#qa-checks').innerHTML = visibleChecks
      .map(([label, pass]) => `<span class="qa-check">${pass ? '✓' : '×'} ${esc(label)}</span>`)
      .join('');
  }

  function populateLimitations() {
    $('#limitations-list').innerHTML = LIMITATIONS_ZH.map((text, index) => `
      <article class="limitation-card"><span>${String(index + 1).padStart(2, '0')}</span><p>${esc(text)}</p></article>
    `).join('');
  }

  function filteredRows() {
    const query = state.search.toLowerCase();
    return app.metabolites.filter((row) => {
      if (Number(row.time_day) !== state.time) return false;
      if (state.direction !== 'all' && row.direction !== state.direction) return false;
      if (state.module !== 'all' && row.module !== state.module) return false;
      if (state.keyOnly && !row.is_key_marker) return false;
      if (query && !`${row.metabolite} ${row.module_label} ${row.contrast}`.toLowerCase().includes(query)) return false;
      return true;
    });
  }

  function sortedRows(rows) {
    const multiplier = state.sortDir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const first = a[state.sortKey];
      const second = b[state.sortKey];
      if (typeof first === 'number' && typeof second === 'number') return (first - second) * multiplier;
      return String(first ?? '').localeCompare(String(second ?? ''), 'en', { numeric: true }) * multiplier;
    });
  }

  function renderExplorer() {
    renderVolcano();
    renderTable();
    renderDetail();
  }

  function volcanoSvg(rows) {
    const W = 920;
    const H = 500;
    const plot = { left: 70, top: 36, width: 810, height: 392 };
    const xMin = -6;
    const xMax = 4.5;
    const yMax = 4.1;
    const sx = (value) => plot.left + ((value - xMin) / (xMax - xMin)) * plot.width;
    const sy = (value) => plot.top + plot.height - (Math.min(Math.max(value, 0), yMax) / yMax) * plot.height;
    const meta = app.summary.timeSummary.find((item) => item.time_day === state.time);
    $('#explorer-title').textContent = `Day ${state.time} · ${meta.treatment_group} vs ${meta.control_group}`;

    let svg = `<rect x="0" y="0" width="${W}" height="${H}" rx="18" fill="#ffffff"/>`;
    svg += `<rect x="${plot.left}" y="${plot.top}" width="${plot.width}" height="${plot.height}" rx="4" fill="#fbfdfc" stroke="#cbdad7"/>`;

    for (let tick = 0; tick <= 4; tick += 1) {
      const y = sy(tick);
      svg += `<line x1="${plot.left}" y1="${y}" x2="${plot.left + plot.width}" y2="${y}" stroke="${tick === 0 ? '#8ca0a4' : COLORS.grid}" stroke-width="${tick === 0 ? 1.6 : 1}"/>`;
      svg += `<text x="${plot.left - 10}" y="${y + 4}" text-anchor="end" font-size="11.5" fill="${COLORS.muted}">${tick}</text>`;
    }
    for (const tick of [-6, -4, -2, 0, 2, 4]) {
      const x = sx(tick);
      svg += `<line x1="${x}" y1="${plot.top}" x2="${x}" y2="${plot.top + plot.height}" stroke="${tick === 0 ? '#8ca0a4' : COLORS.grid}" stroke-width="${tick === 0 ? 1.5 : .9}" stroke-dasharray="${tick === 0 ? '5 5' : '0'}"/>`;
      svg += `<text x="${x}" y="${plot.top + plot.height + 22}" text-anchor="middle" font-size="11.5" fill="${COLORS.muted}">${tick}</text>`;
    }

    const yThreshold = sy(-Math.log10(0.05));
    svg += `<line x1="${plot.left}" y1="${yThreshold}" x2="${plot.left + plot.width}" y2="${yThreshold}" stroke="#667b7f" stroke-width="1.25" stroke-dasharray="6 6"/>`;
    svg += `<text x="${plot.left + plot.width - 6}" y="${yThreshold - 7}" text-anchor="end" font-size="10.5" fill="#667b7f">p = 0.05</text>`;
    svg += `<text x="${plot.left + plot.width / 2}" y="${H - 22}" text-anchor="middle" font-size="13" font-weight="800" fill="${COLORS.ink}">log2FC（T / CK 峰面积）</text>`;
    svg += `<text x="19" y="${plot.top + plot.height / 2}" text-anchor="middle" font-size="13" font-weight="800" fill="${COLORS.ink}" transform="rotate(-90 19 ${plot.top + plot.height / 2})">−log10(p)</text>`;

    if (rows.length === 0) {
      svg += `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="18" font-weight="800" fill="${COLORS.muted}">没有符合当前筛选条件的代谢物</text>`;
      return svg;
    }

    const drawOrder = [...rows].sort((a, b) => Number(a.is_key_marker) - Number(b.is_key_marker));
    for (const row of drawOrder) {
      const x = sx(row.log2fc);
      const y = sy(row.neg_log10_p);
      const radius = 2.6 + (Number(row.vip) - 1) * 2.8;
      const color = row.direction === 'Up' ? COLORS.coral : COLORS.blue;
      const id = `${row.time_day}::${row.metabolite}`;
      const selected = state.selectedId === id;
      svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(1)}" fill="${color}" fill-opacity="${selected ? 1 : .72}" stroke="${selected ? COLORS.ink : row.is_key_marker ? '#ffffff' : 'none'}" stroke-width="${selected ? 3 : row.is_key_marker ? 1.5 : 0}" data-id="${esc(id)}" style="cursor:pointer"/>`;
    }
    return svg;
  }

  function renderVolcano() {
    const rows = filteredRows();
    const svg = $('#volcano-svg');
    $('#volcano-tooltip').hidden = true;
    svg.innerHTML = volcanoSvg(rows);
    const byId = new Map(app.metabolites.map((row) => [`${row.time_day}::${row.metabolite}`, row]));
    const tooltip = $('#volcano-tooltip');
    const wrap = $('.volcano-wrap');
    const hideTooltip = () => { tooltip.hidden = true; };
    const moveTooltip = (event) => {
      const rect = wrap.getBoundingClientRect();
      const width = tooltip.offsetWidth || 230;
      const left = Math.min(Math.max(event.clientX - rect.left + 14, 8), rect.width - width - 8);
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${Math.max(8, event.clientY - rect.top - 68)}px`;
    };
    $$('circle[data-id]', svg).forEach((circle) => {
      const row = byId.get(circle.dataset.id);
      if (!row) return;
      circle.addEventListener('mouseenter', (event) => {
        tooltip.innerHTML = `<strong>${esc(row.metabolite)}</strong><span>${row.direction === 'Up' ? '↑ 上调' : '↓ 下调'} · log2FC ${fmtSigned(row.log2fc)} · FC ${fmtFold(row.fold_change)}</span><span>p = ${fmtP(row.p_value)} · VIP = ${row.vip}</span><span>${esc(row.module_label)}</span>`;
        tooltip.hidden = false;
        moveTooltip(event);
      });
      circle.addEventListener('mousemove', moveTooltip);
      circle.addEventListener('mouseleave', hideTooltip);
      circle.addEventListener('click', () => selectMetabolite(row));
    });

    const up = rows.filter((row) => row.direction === 'Up').length;
    const down = rows.length - up;
    const values = rows.map((row) => row.log2fc).sort((a, b) => a - b);
    const median = values.length
      ? values.length % 2 ? values[(values.length - 1) / 2] : (values[values.length / 2 - 1] + values[values.length / 2]) / 2
      : NaN;
    $('#filter-summary').innerHTML = [
      ['当前', `${rows.length} 条`],
      ['上调', `${up}`],
      ['下调', `${down}`],
      ['中位 log2FC', Number.isFinite(median) ? fmtSigned(median) : '—'],
      ['中位 FC', Number.isFinite(median) ? fmtFold(2 ** median) : '—'],
    ].map(([label, value]) => `<span class="summary-chip">${label}<strong>${value}</strong></span>`).join('');
  }

  function renderTable() {
    const rows = sortedRows(filteredRows());
    const tbody = $('#metabolite-table-body');
    $('#table-count').textContent = `显示 ${rows.length} / ${app.metabolites.length} 条`;
    $$('.data-table th button[data-sort]').forEach((button) => {
      button.classList.toggle('sorted-asc', button.dataset.sort === state.sortKey && state.sortDir === 'asc');
      button.classList.toggle('sorted-desc', button.dataset.sort === state.sortKey && state.sortDir === 'desc');
    });
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="padding:34px;text-align:center;color:#63777b">没有符合条件的记录，请调整筛选器。</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map((row) => {
      const id = `${row.time_day}::${row.metabolite}`;
      const selected = state.selectedId === id;
      return `<tr data-id="${esc(id)}" class="${selected ? 'selected' : ''}">
        <td>${esc(row.metabolite)}${row.is_key_marker ? ' <span class="status-pill status-gold" style="min-height:18px;padding:0 6px">KEY</span>' : ''}</td>
        <td><span class="module-tag">${esc(row.module_label)}</span></td>
        <td><span class="dir-badge ${row.direction === 'Up' ? 'up' : 'down'}">${row.direction === 'Up' ? '↑ Up' : '↓ Down'}</span></td>
        <td style="color:${row.log2fc >= 0 ? '#b42318' : '#075c75'};font-weight:800">${fmtSigned(row.log2fc)}</td>
        <td>${fmtFold(row.fold_change)}</td>
        <td>${fmtP(row.p_value)}</td>
        <td>${Number(row.vip).toFixed(2)}</td>
        <td>${fmtArea(row.control_mean_peak_area)}</td>
        <td>${fmtArea(row.treatment_mean_peak_area)}</td>
      </tr>`;
    }).join('');
    $$('tr[data-id]', tbody).forEach((tr) => {
      tr.addEventListener('click', () => {
        const row = app.metabolites.find((item) => `${item.time_day}::${item.metabolite}` === tr.dataset.id);
        if (row) selectMetabolite(row);
      });
    });
  }

  function selectedRow() {
    return app.metabolites.find((row) => `${row.time_day}::${row.metabolite}` === state.selectedId);
  }

  function renderDetail() {
    const row = selectedRow();
    const card = $('#metabolite-detail');
    if (!row || Number(row.time_day) !== state.time) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    card.innerHTML = `
      <div class="detail-main">
        <strong>${esc(row.metabolite)}</strong>
        <span>Day ${row.time_day} · ${esc(row.contrast)} · ${esc(row.module_label)}</span>
      </div>
      <div class="detail-stats">
        <div class="detail-stat"><b style="color:${row.log2fc >= 0 ? '#b42318' : '#075c75'}">${fmtSigned(row.log2fc)}</b><small>log2FC</small></div>
        <div class="detail-stat"><b>${fmtFold(row.fold_change)}</b><small>FC</small></div>
        <div class="detail-stat"><b>${fmtP(row.p_value)}</b><small>p value</small></div>
        <div class="detail-stat"><b>${Number(row.vip).toFixed(2)}</b><small>VIP</small></div>
        <div class="detail-stat"><b>${fmtArea(row.control_mean_peak_area)}</b><small>CK area</small></div>
        <div class="detail-stat"><b>${fmtArea(row.treatment_mean_peak_area)}</b><small>T area</small></div>
      </div>`;
  }

  function selectMetabolite(row) {
    state.selectedId = `${row.time_day}::${row.metabolite}`;
    if (Number(row.time_day) !== state.time) {
      state.time = Number(row.time_day);
      $$('#time-tabs button').forEach((button) => button.classList.toggle('active', Number(button.dataset.time) === state.time));
    }
    renderExplorer();
  }

  function csvCell(value) {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  }

  function downloadFilteredCsv() {
    const rows = sortedRows(filteredRows());
    const columns = [
      ['time_day', 'time_day'],
      ['contrast', 'contrast'],
      ['metabolite', 'metabolite'],
      ['module_label', 'module'],
      ['direction', 'direction'],
      ['log2fc', 'log2fc'],
      ['fold_change', 'fold_change'],
      ['p_value', 'p_value'],
      ['vip', 'vip'],
      ['control_mean_peak_area', 'control_mean_peak_area'],
      ['treatment_mean_peak_area', 'treatment_mean_peak_area'],
    ];
    const csv = `\uFEFF${columns.map(([, label]) => label).join(',')}\n${rows.map((row) => columns.map(([key]) => csvCell(row[key])).join(',')).join('\n')}\n`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `crystal-pomelo-day${state.time}-${state.direction.toLowerCase()}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function renderMarkerChart() {
    const rows = app.summary.markerSummary
      .filter((row) => row.time_day === 80)
      .sort((a, b) => a.log2fc - b.log2fc);
    const W = 720;
    const H = 470;
    const left = 230;
    const right = 74;
    const top = 24;
    const rowH = 40;
    const xMin = -5.2;
    const xMax = 3.2;
    const sx = (value) => left + ((value - xMin) / (xMax - xMin)) * (W - left - right);
    const zero = sx(0);
    let svg = `<rect width="${W}" height="${H}" rx="16" fill="#ffffff"/>`;
    svg += `<line x1="${zero}" y1="${top}" x2="${zero}" y2="${H - 52}" stroke="#8ca0a4" stroke-width="1.4"/>`;
    [-5, -4, -3, -2, -1, 0, 1, 2, 3].forEach((tick) => {
      const x = sx(tick);
      svg += `<line x1="${x}" y1="${top}" x2="${x}" y2="${H - 48}" stroke="${tick === 0 ? '#8ca0a4' : COLORS.grid}" stroke-width="${tick === 0 ? 1.4 : .9}"/>`;
      svg += `<text x="${x}" y="${H - 26}" text-anchor="middle" font-size="10.5" fill="${COLORS.muted}">${tick}</text>`;
    });
    rows.forEach((row, index) => {
      const y = top + 16 + index * rowH;
      const valueX = sx(row.log2fc);
      const color = row.log2fc >= 0 ? COLORS.coral : COLORS.blue;
      const x = Math.min(zero, valueX);
      const width = Math.max(2, Math.abs(valueX - zero));
      const shortName = row.metabolite.length > 29 ? `${row.metabolite.slice(0, 27)}…` : row.metabolite;
      svg += `<g data-marker="${esc(row.metabolite)}" tabindex="0" role="button" style="cursor:pointer" aria-label="${esc(`${row.metabolite} log2FC ${fmtSigned(row.log2fc)}，点击筛选`)}">`;
      svg += `<title>${esc(`${row.metabolite} | log2FC ${fmtSigned(row.log2fc)} | p=${row.p_value} | VIP=${row.vip}`)}</title>`;
      svg += `<rect x="0" y="${y - 15}" width="${W}" height="34" rx="8" fill="transparent"/>`;
      svg += `<text x="${left - 14}" y="${y + 6}" text-anchor="end" font-size="11.5" font-weight="700" fill="${COLORS.ink}">${esc(shortName)}</text>`;
      svg += `<rect x="${x}" y="${y - 8}" width="${width}" height="20" rx="7" fill="${color}" opacity=".86"/>`;
      svg += `<text x="${row.log2fc >= 0 ? valueX + 8 : valueX - 8}" y="${y + 6}" text-anchor="${row.log2fc >= 0 ? 'start' : 'end'}" font-size="11.5" font-weight="900" fill="${color}">${fmtSigned(row.log2fc)}</text>`;
      svg += '</g>';
    });
    svg += `<text x="${(left + W - right) / 2}" y="${H - 6}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${COLORS.ink}">log2FC（T 80 d / CK 80 d 峰面积）</text>`;
    const chart = $('#marker-chart');
    chart.innerHTML = svg;
    $$('g[data-marker]', chart).forEach((group) => {
      const activate = () => jumpToMarker(group.dataset.marker);
      group.addEventListener('click', activate);
      group.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          activate();
        }
      });
    });
  }

  function jumpToMarker(name) {
    state.time = 80;
    state.direction = 'all';
    state.module = 'all';
    state.search = name;
    state.keyOnly = false;
    state.selectedId = `80::${name}`;
    $('#metabolite-search').value = name;
    $('#module-filter').value = 'all';
    $('#key-only').checked = false;
    $$('#time-tabs button').forEach((button) => button.classList.toggle('active', Number(button.dataset.time) === 80));
    $$('#direction-tabs button').forEach((button) => button.classList.toggle('active', button.dataset.direction === 'all'));
    renderExplorer();
    $('#explorer').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function setupPca() {
    state.pcaGroups = new Set(app.pca.groups.map((group) => group.id));
    const container = $('#pca-groups');
    container.innerHTML = app.pca.groups.map((group) => `
      <button type="button" class="pca-group-toggle" data-group="${esc(group.id)}"><i style="background:${group.color}"></i>${esc(group.label)}</button>
    `).join('');
    $$('button', container).forEach((button) => {
      button.addEventListener('click', () => {
        const group = button.dataset.group;
        if (state.pcaGroups.has(group)) state.pcaGroups.delete(group);
        else state.pcaGroups.add(group);
        button.classList.toggle('off', !state.pcaGroups.has(group));
        renderPca();
      });
    });
    renderPca();
  }

  function renderPca() {
    const W = 860;
    const H = 470;
    const plot = { left: 68, top: 34, width: 640, height: 360 };
    const xDomain = [-18, 38];
    const yDomain = [-55, 30];
    const sx = (value) => plot.left + ((value - xDomain[0]) / (xDomain[1] - xDomain[0])) * plot.width;
    const sy = (value) => plot.top + plot.height - ((value - yDomain[0]) / (yDomain[1] - yDomain[0])) * plot.height;
    const groups = new Map(app.pca.groups.map((group) => [group.id, group]));
    let svg = `<rect width="${W}" height="${H}" rx="16" fill="#ffffff"/>`;
    svg += `<rect x="${plot.left}" y="${plot.top}" width="${plot.width}" height="${plot.height}" fill="#fcfefd" stroke="#b9cac7"/>`;
    [25, 0, -25, -50].forEach((tick) => {
      const y = sy(tick);
      svg += `<line x1="${plot.left}" y1="${y}" x2="${plot.left + plot.width}" y2="${y}" stroke="${tick === 0 ? '#8ca0a4' : COLORS.grid}" stroke-width="${tick === 0 ? 1.5 : 1}"/>`;
      svg += `<text x="${plot.left - 10}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="${COLORS.muted}">${tick}</text>`;
    });
    [-10, 0, 10, 20, 30].forEach((tick) => {
      const x = sx(tick);
      svg += `<line x1="${x}" y1="${plot.top}" x2="${x}" y2="${plot.top + plot.height}" stroke="${tick === 0 ? '#8ca0a4' : COLORS.grid}" stroke-width="${tick === 0 ? 1.5 : 1}"/>`;
      svg += `<text x="${x}" y="${plot.top + plot.height + 22}" text-anchor="middle" font-size="10.5" fill="${COLORS.muted}">${tick}</text>`;
    });
    svg += `<text x="${plot.left + plot.width / 2}" y="${H - 18}" text-anchor="middle" font-size="12" font-weight="800" fill="${COLORS.ink}">PC1（24.23%）</text>`;
    svg += `<text x="18" y="${plot.top + plot.height / 2}" text-anchor="middle" font-size="12" font-weight="800" fill="${COLORS.ink}" transform="rotate(-90 18 ${plot.top + plot.height / 2})">PC2（22.00%）</text>`;

    app.pca.points.filter((point) => state.pcaGroups.has(point.group)).forEach((point) => {
      const group = groups.get(point.group);
      const x = sx(point.pc1);
      const y = sy(point.pc2);
      svg += `<circle cx="${x}" cy="${y}" r="6.5" fill="${group.color}" stroke="#ffffff" stroke-width="1.5" data-sample="${point.sample}" style="cursor:pointer"/>`;
      svg += `<text x="${x + 9}" y="${y - 8}" font-size="11" font-weight="900" fill="${group.color}" pointer-events="none">${point.sample}</text>`;
    });

    const legendX = 744;
    svg += `<rect x="${legendX - 18}" y="52" width="122" height="258" rx="14" fill="#f7fbfa" stroke="${COLORS.grid}"/>`;
    app.pca.groups.forEach((group, index) => {
      const y = 82 + index * 32;
      const active = state.pcaGroups.has(group.id);
      svg += `<circle cx="${legendX + 3}" cy="${y - 4}" r="6" fill="${active ? group.color : '#d7e1df'}"/>`;
      svg += `<text x="${legendX + 16}" y="${y}" font-size="11" font-weight="800" fill="${active ? COLORS.ink : '#a1b0b1'}">${esc(group.label)}</text>`;
    });

    const chart = $('#pca-svg');
    chart.innerHTML = svg;
    const tooltip = $('#pca-tooltip');
    const wrap = $('.pca-wrap');
    const move = (event) => {
      const rect = wrap.getBoundingClientRect();
      const width = tooltip.offsetWidth || 180;
      tooltip.style.left = `${Math.min(Math.max(event.clientX - rect.left + 12, 8), rect.width - width - 8)}px`;
      tooltip.style.top = `${Math.max(8, event.clientY - rect.top - 58)}px`;
    };
    $$('circle[data-sample]', chart).forEach((circle) => {
      const point = app.pca.points.find((item) => item.sample === Number(circle.dataset.sample));
      const group = groups.get(point.group);
      circle.addEventListener('mouseenter', (event) => {
        tooltip.innerHTML = `<strong>${esc(group.label)} · 样点 ${point.sample}</strong><span>PC1 ${fmtSigned(point.pc1, 1)} · PC2 ${fmtSigned(point.pc2, 1)}</span><span>近似数字化读数</span>`;
        tooltip.hidden = false;
        move(event);
      });
      circle.addEventListener('mousemove', move);
      circle.addEventListener('mouseleave', () => { tooltip.hidden = true; });
    });
  }

  function setupLightbox() {
    const dialog = $('#figure-dialog');
    const image = $('#dialog-image');
    const title = $('#dialog-title');
    const caption = $('#dialog-caption');
    const close = () => dialog.close();
    $$('[data-lightbox]').forEach((button) => {
      button.addEventListener('click', () => {
        image.src = button.dataset.lightbox;
        image.alt = button.querySelector('img')?.alt ?? button.dataset.title ?? '复现图';
        title.textContent = button.dataset.title ?? '';
        caption.textContent = button.dataset.caption ?? '';
        dialog.showModal();
      });
    });
    $('.dialog-close', dialog).addEventListener('click', close);
    dialog.addEventListener('click', (event) => { if (event.target === dialog) close(); });
  }

  async function init() {
    applyConfig();
    bindStaticUI();
    try {
      const [summary, metabolites, pca, qa, reported] = await Promise.all([
        fetchJson('data/summary.json'),
        fetchJson('data/metabolites.json'),
        fetchJson('data/pca.json'),
        fetchJson('data/qa.json'),
        fetchJson('data/reported.json'),
      ]);
      Object.assign(app, { summary, metabolites, pca, qa, reported });
      populateStaticContent();
      setupPca();
      renderExplorer();
    } catch (error) {
      console.error(error);
      document.body.insertAdjacentHTML('afterbegin', `<div style="padding:14px 20px;background:#ffe4df;color:#7a1f17;font-weight:800">页面数据加载失败：${esc(error.message)}。请通过 HTTP 服务打开站点，不要直接双击 index.html。</div>`);
    }
  }

  init();
})();
