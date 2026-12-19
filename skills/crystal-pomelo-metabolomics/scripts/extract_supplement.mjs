#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const inputPath = resolve(process.argv[2] ?? 'work/reference/mmc1.docx');
const outputPath = resolve(process.argv[3] ?? 'data/differential_metabolites.csv');

if (!existsSync(inputPath)) {
  throw new Error(`Supplementary DOCX not found: ${inputPath}`);
}

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');

function decodeXml(value) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function readDocumentXml(docxPath) {
  const tempDir = mkdtempSync(join(tmpdir(), 'pomelo-docx-'));
  try {
    const result = spawnSync(
      'tar',
      ['-xf', docxPath, '-C', tempDir, 'word/document.xml'],
      { encoding: 'utf8' },
    );
    const extracted = join(tempDir, 'word', 'document.xml');
    if (result.status !== 0 || !existsSync(extracted)) {
      throw new Error(
        `Unable to extract word/document.xml with tar: ${result.stderr || result.stdout || 'unknown error'}`,
      );
    }
    return readFileSync(extracted, 'utf8');
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

function textFromCell(cellXml) {
  const textNodes = [...cellXml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)];
  return decodeXml(textNodes.map((match) => match[1]).join('')).replace(/\s+/g, ' ').trim();
}

function parseNumber(value, field, rowLabel) {
  const normalized = String(value).replace(/,/g, '').trim();
  const number = Number(normalized);
  if (!Number.isFinite(number)) {
    throw new Error(`Invalid numeric ${field} for ${rowLabel}: ${JSON.stringify(value)}`);
  }
  return number;
}

function csvEscape(value) {
  const stringValue = String(value ?? '');
  return /[",\r\n]/.test(stringValue)
    ? `"${stringValue.replace(/"/g, '""')}"`
    : stringValue;
}

function extractRows(xml) {
  const tables = [...xml.matchAll(/<w:tbl(?:\s[^>]*)?>([\s\S]*?)<\/w:tbl>/g)];
  if (tables.length !== 3) {
    throw new Error(`Expected 3 supplementary tables, found ${tables.length}`);
  }

  const rows = [];
  const tableCounts = {};

  for (const tableMatch of tables) {
    const tableXml = tableMatch[1];
    const rowMatches = [...tableXml.matchAll(/<w:tr(?:\s[^>]*)?>([\s\S]*?)<\/w:tr>/g)];
    const parsedRows = rowMatches.map((rowMatch) =>
      [...rowMatch[1].matchAll(/<w:tc(?:\s[^>]*)?>([\s\S]*?)<\/w:tc>/g)].map((cellMatch) =>
        textFromCell(cellMatch[1]),
      ),
    );

    const header = parsedRows[0];
    const controlIndex = header.findIndex((cell) => /^CK\d+d$/i.test(cell));
    const treatmentIndex = header.findIndex((cell) => /^T\d+d$/i.test(cell));
    const pIndex = header.findIndex((cell) => /^pvalue$/i.test(cell));
    const vipIndex = header.findIndex((cell) => /^vip$/i.test(cell));
    const directionIndex = header.findIndex((cell) => /^up[.\/]?down$/i.test(cell));

    if ([controlIndex, treatmentIndex, pIndex, vipIndex, directionIndex].some((index) => index < 0)) {
      throw new Error(`Unrecognized supplementary table header: ${JSON.stringify(header)}`);
    }

    const controlGroup = header[controlIndex];
    const treatmentGroup = header[treatmentIndex];
    const timeControl = Number(controlGroup.match(/\d+/)?.[0]);
    const timeTreatment = Number(treatmentGroup.match(/\d+/)?.[0]);
    if (!Number.isFinite(timeControl) || timeControl !== timeTreatment) {
      throw new Error(`Mismatched time-point headers: ${controlGroup} / ${treatmentGroup}`);
    }

    let count = 0;
    for (const parsed of parsedRows.slice(1)) {
      if (parsed.every((cell) => cell === '')) continue;
      const metabolite = parsed[0];
      if (!metabolite) throw new Error(`Missing metabolite name at ${controlGroup}`);

      const direction = parsed[directionIndex].replace(/[^a-z]/gi, '');
      if (!/^(up|down)$/i.test(direction)) {
        throw new Error(`Unexpected direction for ${metabolite} at ${controlGroup}: ${parsed[directionIndex]}`);
      }

      rows.push({
        time_day: timeControl,
        contrast: `T${timeTreatment}d_vs_CK${timeControl}d`,
        metabolite,
        control_group: controlGroup,
        treatment_group: treatmentGroup,
        control_mean_peak_area: parseNumber(parsed[controlIndex], 'control peak area', metabolite),
        treatment_mean_peak_area: parseNumber(parsed[treatmentIndex], 'treatment peak area', metabolite),
        p_value: parseNumber(parsed[pIndex], 'p-value', metabolite),
        vip: parseNumber(parsed[vipIndex], 'VIP', metabolite),
        direction_reported: direction[0].toUpperCase() + direction.slice(1).toLowerCase(),
      });
      count += 1;
    }
    tableCounts[timeControl] = count;
  }

  rows.sort((a, b) => a.time_day - b.time_day);
  return { rows, tableCounts };
}

const columns = [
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

const { rows, tableCounts } = extractRows(readDocumentXml(inputPath));
const csv = [
  columns.join(','),
  ...rows.map((row) => columns.map((column) => csvEscape(row[column])).join(',')),
].join('\n');

writeFileSync(outputPath, `${csv}\n`, 'utf8');

const manifest = {
  extractedAt: new Date().toISOString(),
  sourceFile: 'mmc1.docx',
  sourceUrl: 'https://ars.els-cdn.com/content/image/1-s2.0-S0925521425004430-mmc1.docx',
  sourceSha256: sha256(readFileSync(inputPath)),
  outputFile: 'differential_metabolites.csv',
  outputSha256: sha256(readFileSync(outputPath)),
  tableCounts,
  totalRows: rows.length,
  note: 'Values are group-level mean LC-MS peak areas extracted from Supplementary Material S1.',
};
writeFileSync(
  join(dirname(outputPath), 'source_manifest.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
  'utf8',
);

console.log(JSON.stringify({ outputPath, tableCounts, totalRows: rows.length }, null, 2));

