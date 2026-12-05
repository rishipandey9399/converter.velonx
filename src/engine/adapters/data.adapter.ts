import {
  csvToRecords,
  jsonToXml,
  parseICalToRecords,
  parseVCardToRecords,
  recordsToCsv,
  recordsToICal,
  recordsToVCard,
  xmlToJson,
} from '../../lib/codecs';
import type { FormatId } from '../types';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, '');
}

function toRecords(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) {
    return data.map((item) =>
      item && typeof item === 'object' ? (item as Record<string, unknown>) : { value: item },
    );
  }
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    const firstArray = Object.values(obj).find((v) => Array.isArray(v));
    if (Array.isArray(firstArray)) return toRecords(firstArray);
    return [obj];
  }
  return [{ value: data }];
}

function sanitizeForToml(val: unknown): unknown {
  if (val === null || val === undefined) return '';
  if (Array.isArray(val)) return val.map(sanitizeForToml);
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined && !FORBIDDEN_KEYS.has(k)) out[k] = sanitizeForToml(v);
    }
    return out;
  }
  return val;
}

function recordsToHtmlTable(records: Record<string, unknown>[]): string {
  if (!records.length) return '<table></table>';
  const cols = Array.from(
    records.reduce<Set<string>>((s, r) => {
      Object.keys(r).forEach((k) => {
        if (!FORBIDDEN_KEYS.has(k)) s.add(k);
      });
      return s;
    }, new Set()),
  );
  const esc = (v: unknown) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const th = cols.map((c) => `<th>${esc(c)}</th>`).join('');
  const trs = records
    .map((r) => `<tr>${cols.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`)
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><style>table{border-collapse:collapse;font-family:sans-serif}th,td{border:1px solid #222;padding:6px 10px;text-align:left}th{background:#f4f0e8}</style></head><body><table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></body></html>`;
}

async function readXlsxToRecords(input: Blob): Promise<Record<string, unknown>[]> {
  const { readSheet } = await import('read-excel-file/universal');
  const rows = await readSheet(await input.arrayBuffer());
  if (!rows.length) return [];
  const headers = rows[0].map((cell, i) => {
    const raw = cell !== null && cell !== undefined ? String(cell).trim() : '';
    if (!raw || FORBIDDEN_KEYS.has(raw)) return `col_${i + 1}`;
    return raw;
  });
  return rows.slice(1).map((row) => {
    const rec: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    headers.forEach((h, i) => {
      const val = row[i];
      rec[h] = val === null || val === undefined ? '' : val;
    });
    return { ...rec };
  });
}

async function writeRecordsToXlsx(records: Record<string, unknown>[]): Promise<Blob> {
  const mod = await import('write-excel-file/universal');
  const writeXlsxFile = mod.default;
  type SheetData = import('write-excel-file/universal').SheetData;
  type Cell = import('write-excel-file/universal').Cell;

  const headers = Array.from(
    records.reduce<Set<string>>((set, rec) => {
      Object.keys(rec).forEach((k) => {
        if (!FORBIDDEN_KEYS.has(k)) set.add(k);
      });
      return set;
    }, new Set<string>()),
  );

  const toCell = (val: unknown): Cell => {
    if (val === null || val === undefined) return { value: '' };
    if (typeof val === 'number' && Number.isFinite(val)) return { type: Number, value: val };
    if (typeof val === 'boolean') return { type: Boolean, value: val };
    if (val instanceof Date) return { type: Date, value: val };
    return { type: String, value: typeof val === 'object' ? JSON.stringify(val) : String(val) };
  };

  const sheetData: SheetData = [
    headers.map((h) => ({ type: String, value: h, fontWeight: 'bold' })),
    ...records.map((rec) => headers.map((h) => toCell(rec[h]))),
  ];

  const out = await writeXlsxFile(sheetData);
  const blob = await out.toBlob();
  return new Blob([await blob.arrayBuffer()], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function convertDataBlob(input: Blob, from: FormatId, to: FormatId): Promise<Blob> {
  let data: unknown;

  if (from === 'xlsx') {
    data = await readXlsxToRecords(input);
  } else {
    const text = stripBom(await input.text());
    if (from === 'json') data = JSON.parse(text);
    else if (from === 'jsonl') {
      data = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => JSON.parse(l));
    } else if (from === 'yaml') {
      const yaml = await import('js-yaml');
      data = yaml.load(text);
    } else if (from === 'toml') {
      const toml = await import('smol-toml');
      data = toml.parse(text);
    } else if (from === 'xml') {
      data = xmlToJson(text);
    } else if (from === 'csv') {
      data = csvToRecords(text, ',');
    } else if (from === 'tsv') {
      data = csvToRecords(text, '\t');
    } else if (from === 'vcf') {
      data = parseVCardToRecords(text);
    } else if (from === 'ics') {
      data = parseICalToRecords(text);
    } else {
      throw new Error(`Unsupported data input: ${from}`);
    }
  }

  if (to === 'json') {
    return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  }
  if (to === 'jsonl') {
    const recs = toRecords(data);
    const body = recs.map((r) => JSON.stringify(r)).join('\n');
    return new Blob([body], { type: 'application/x-ndjson;charset=utf-8' });
  }
  if (to === 'yaml') {
    const yaml = await import('js-yaml');
    return new Blob([yaml.dump(data, { lineWidth: 120 })], { type: 'application/yaml;charset=utf-8' });
  }
  if (to === 'toml') {
    const toml = await import('smol-toml');
    const sanitized = sanitizeForToml(data);
    const obj =
      sanitized && typeof sanitized === 'object' && !Array.isArray(sanitized)
        ? (sanitized as Record<string, unknown>)
        : { items: sanitized };
    return new Blob([toml.stringify(obj)], { type: 'application/toml;charset=utf-8' });
  }
  if (to === 'xml') {
    return new Blob([jsonToXml(data)], { type: 'application/xml;charset=utf-8' });
  }
  if (to === 'csv') {
    return new Blob([recordsToCsv(toRecords(data), ',')], { type: 'text/csv;charset=utf-8' });
  }
  if (to === 'tsv') {
    return new Blob([recordsToCsv(toRecords(data), '\t')], { type: 'text/tab-separated-values;charset=utf-8' });
  }
  if (to === 'xlsx') {
    return writeRecordsToXlsx(toRecords(data));
  }
  if (to === 'vcf') {
    return new Blob([recordsToVCard(toRecords(data))], { type: 'text/vcard;charset=utf-8' });
  }
  if (to === 'ics') {
    return new Blob([recordsToICal(toRecords(data))], { type: 'text/calendar;charset=utf-8' });
  }
  if (to === 'html') {
    return new Blob([recordsToHtmlTable(toRecords(data))], { type: 'text/html;charset=utf-8' });
  }

  throw new Error(`Unsupported data output: ${to}`);
}
