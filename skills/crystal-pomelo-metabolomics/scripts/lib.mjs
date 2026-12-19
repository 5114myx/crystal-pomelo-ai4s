export const MODULE_LABELS = {
  phenylpropanoid_lignin: '苯丙烷/木质素相关',
  flavonoid: '类黄酮相关',
  sugar_carbohydrate: '糖与碳水化合物',
  organic_acid: '有机酸相关',
  amino_acid_peptide: '氨基酸/肽相关',
  lipid_lipidlike: '脂质/类脂',
  nucleotide_nitrogen: '核苷酸/含氮代谢物',
  other: '其他',
};

export function round(value, digits = 6) {
  if (!Number.isFinite(value)) return null;
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function csvEscape(value) {
  const stringValue = String(value ?? '');
  return /[",\r\n]/.test(stringValue)
    ? `"${stringValue.replace(/"/g, '""')}"`
    : stringValue;
}

export function parseCsv(text) {
  const source = text.replace(/^\uFEFF/, '');
  const matrix = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1;
      row.push(field);
      field = '';
      if (row.some((cell) => cell !== '')) matrix.push(row);
      row = [];
    } else {
      field += char;
    }
  }

  row.push(field);
  if (row.some((cell) => cell !== '')) matrix.push(row);
  if (matrix.length === 0) return [];

  const header = matrix[0].map((cell) => cell.trim());
  return matrix.slice(1).map((cells) => {
    if (cells.length !== header.length) {
      throw new Error(`CSV row has ${cells.length} fields; expected ${header.length}: ${cells.join(' | ')}`);
    }
    return Object.fromEntries(header.map((column, index) => [column, cells[index].trim()]));
  });
}

export function stringifyCsv(rows, columns) {
  return [
    columns.join(','),
    ...rows.map((row) => columns.map((column) => csvEscape(row[column])).join(',')),
  ].join('\n');
}

export function mean(values) {
  if (values.length === 0) return NaN;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

export function quantile(values, probability) {
  if (values.length === 0) return NaN;
  if (!(probability >= 0 && probability <= 1)) {
    throw new RangeError(`Quantile probability must be in [0, 1], received ${probability}`);
  }
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * probability;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  const fraction = position - lower;
  return sorted[lower] + (sorted[upper] - sorted[lower]) * fraction;
}

export function describe(values) {
  const clean = values.filter(Number.isFinite);
  return {
    n: clean.length,
    mean: mean(clean),
    median: quantile(clean, 0.5),
    q1: quantile(clean, 0.25),
    q3: quantile(clean, 0.75),
    min: Math.min(...clean),
    max: Math.max(...clean),
  };
}

export function computeEffect(controlMean, treatmentMean) {
  const control = Number(controlMean);
  const treatment = Number(treatmentMean);
  if (!Number.isFinite(control) || !Number.isFinite(treatment) || control < 0 || treatment < 0) {
    throw new Error(`Peak areas must be finite and nonnegative: ${controlMean}, ${treatmentMean}`);
  }
  const usesPseudocount = control === 0 || treatment === 0;
  const log2fc = usesPseudocount
    ? Math.log2((treatment + 1) / (control + 1))
    : Math.log2(treatment / control);
  return {
    log2fc,
    foldChange: 2 ** log2fc,
    direction: treatment > control ? 'Up' : 'Down',
    formula: usesPseudocount ? 'log2((treatment+1)/(control+1))' : 'log2(treatment/control)',
  };
}

export function classifyModule(name) {
  const value = String(name);
  if (/alanyl-l-phenylalanine/i.test(value)) {
    return 'amino_acid_peptide';
  }
  if (/(phenylalanine|cinnam|coumar|ferul|caffe|sinap|galloyl|rosmarinic|chlorogenic|chicoric|vanillic|coniferyl|syring|guaiacyl|p-hydroxy|phloretic|lig)/i.test(value)) {
    return 'phenylpropanoid_lignin';
  }
  if (/(flavon|kaempferol|lonicerin|apigenin|quercetin|rutin|orientin|vitexin|isovitexin|isoorientin|hesperidin|neohesperidin|eriocitrin|chrysoeriol|cyanidin|delphinidin|catechin|epicatechin|tricin|hemiphloin|anthocyan)/i.test(value)) {
    return 'flavonoid';
  }
  if (/(glucose|fructose|tagatose|galactose|rhamnose|xylulose|sucrose|malt|inositol|ribose|sorbitol|erythritol|arabinose|xylose|mannose|trehalose|sugar|s7p|hexose|pentosyl|sacchar)/i.test(value)) {
    return 'sugar_carbohydrate';
  }
  if (/(lyso|lyso)P?[CE]|octadec|hexadec|pentadec|fatty|lipid|cholesterol|ergosterol/i.test(value)) {
    return 'lipid_lipidlike';
  }
  if (/(amino|peptide|glutam|aspar|alan|glycin|serin|threon|valin|leucin|isoleucin|lysine|arginin|histidin|prolin|cystein|methion|tyrosin|homoserin|pipecol|azetidine|ureidoisobutyric|sibiricose|(^|[^a-z])(ala|arg|asn|asp|cys|gln|glu|gly|his|ile|leu|lys|met|phe|pro|ser|thr|trp|tyr|val)-)/i.test(value)) {
    return 'amino_acid_peptide';
  }
  if (/(guanine|adenine|cytidine|uridine|orotic|nucleotide|purine|pyrimidine)/i.test(value)) {
    return 'nucleotide_nitrogen';
  }
  if (/(acid|malate|succin|ketoglutar|pyruvate|lactate|citrate|malic|quinic|shikim|malon|adip|glutar)/i.test(value)) {
    return 'organic_acid';
  }
  return 'other';
}

export function rankValues(values) {
  const ordered = values
    .map((value, index) => ({ value, index }))
    .sort((a, b) => a.value - b.value);
  const ranks = new Array(values.length);
  const tieSizes = [];

  for (let start = 0; start < ordered.length;) {
    let end = start + 1;
    while (end < ordered.length && ordered[end].value === ordered[start].value) end += 1;
    const averageRank = (start + 1 + end) / 2;
    for (let position = start; position < end; position += 1) {
      ranks[ordered[position].index] = averageRank;
    }
    const tieSize = end - start;
    if (tieSize > 1) tieSizes.push(tieSize);
    start = end;
  }
  return { ranks, tieSizes };
}

function lnGamma(value) {
  const coefficients = [
    76.18009172947146,
    -86.50532032941677,
    24.01409824083091,
    -1.231739572450155,
    0.1208650973866179e-2,
    -0.5395239384953e-5,
  ];
  let x = value;
  let y = value;
  let temp = x + 5.5;
  temp -= (x + 0.5) * Math.log(temp);
  let series = 1.000000000190015;
  for (const coefficient of coefficients) {
    y += 1;
    series += coefficient / y;
  }
  return -temp + Math.log((2.5066282746310005 * series) / x);
}

function gammaQ(a, x) {
  if (x <= 0) return 1;
  const epsilon = 1e-12;
  const tiny = 1e-300;
  if (x < a + 1) {
    let ap = a;
    let sum = 1 / a;
    let delta = sum;
    for (let iteration = 0; iteration < 10000; iteration += 1) {
      ap += 1;
      delta *= x / ap;
      sum += delta;
      if (Math.abs(delta) < Math.abs(sum) * epsilon) break;
    }
    const p = sum * Math.exp(-x + a * Math.log(x) - lnGamma(a));
    return Math.max(0, Math.min(1, 1 - p));
  }

  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let iteration = 1; iteration < 10000; iteration += 1) {
    const an = -iteration * (iteration - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < epsilon) break;
  }
  return Math.max(0, Math.min(1, Math.exp(-x + a * Math.log(x) - lnGamma(a)) * h));
}

export function erfc(x) {
  const z = Math.abs(x);
  const t = 2 / (2 + z);
  const tau = t * Math.exp(
    -z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418
      + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587
      + t * (-0.82215223 + t * 0.17087277)))))))),
  );
  return x >= 0 ? tau : 2 - tau;
}

export function kruskalWallis(groups) {
  const arrays = groups.map((group) => group.values);
  const combined = arrays.flat();
  const totalN = combined.length;
  if (arrays.length < 2 || totalN === 0) throw new Error('Kruskal-Wallis requires at least two groups');
  const { ranks, tieSizes } = rankValues(combined);
  let offset = 0;
  let rankTerm = 0;
  for (const values of arrays) {
    const rankSum = ranks.slice(offset, offset + values.length).reduce((sum, rank) => sum + rank, 0);
    rankTerm += (rankSum * rankSum) / values.length;
    offset += values.length;
  }
  const rawH = (12 / (totalN * (totalN + 1))) * rankTerm - 3 * (totalN + 1);
  const tieSum = tieSizes.reduce((sum, size) => sum + size ** 3 - size, 0);
  const correction = totalN > 1 ? 1 - tieSum / (totalN ** 3 - totalN) : 1;
  const h = correction > 0 ? rawH / correction : rawH;
  const df = arrays.length - 1;
  const pValue = gammaQ(df / 2, h / 2);
  const epsilonSquared = totalN > arrays.length
    ? Math.max(0, (h - arrays.length + 1) / (totalN - arrays.length))
    : 0;
  return {
    h,
    rawH,
    tieCorrection: correction,
    df,
    pValue,
    epsilonSquared,
  };
}

export function mannWhitney(first, second) {
  const values = [...first, ...second];
  const n1 = first.length;
  const n2 = second.length;
  const totalN = values.length;
  if (n1 === 0 || n2 === 0) throw new Error('Mann-Whitney requires non-empty groups');
  const { ranks, tieSizes } = rankValues(values);
  const rankSum1 = ranks.slice(0, n1).reduce((sum, rank) => sum + rank, 0);
  const u1 = rankSum1 - (n1 * (n1 + 1)) / 2;
  const u2 = n1 * n2 - u1;
  const tieSum = tieSizes.reduce((sum, size) => sum + size ** 3 - size, 0);
  const tieTerm = tieSum / (totalN * (totalN - 1));
  const variance = (n1 * n2 / 12) * (totalN + 1 - tieTerm);
  const standardized = variance > 0
    ? Math.max(0, Math.abs(u1 - (n1 * n2) / 2) - 0.5) / Math.sqrt(variance)
    : 0;
  const pValue = variance > 0 ? erfc(standardized / Math.SQRT2) : 1;
  const rankBiserial = (2 * u1) / (n1 * n2) - 1;
  return {
    u1,
    u2,
    u: Math.min(u1, u2),
    z: standardized,
    pValue,
    rankBiserial,
    commonLanguageEffect: u1 / (n1 * n2),
  };
}

export function holmAdjust(pValues) {
  const indexed = pValues.map((pValue, index) => ({ pValue, index })).sort((a, b) => a.pValue - b.pValue);
  const adjusted = new Array(pValues.length);
  let runningMax = 0;
  for (let position = 0; position < indexed.length; position += 1) {
    const candidate = Math.min(1, indexed[position].pValue * (indexed.length - position));
    runningMax = Math.max(runningMax, candidate);
    adjusted[indexed[position].index] = runningMax;
  }
  return adjusted;
}
