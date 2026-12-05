export function encodeBase64Utf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

export function decodeBase64Utf8(b64: string): string {
  const cleaned = b64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = cleaned.padEnd(Math.ceil(cleaned.length / 4) * 4, '=');
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeHtmlEntities(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  expired?: boolean;
  expiresAt?: string;
  issuedAt?: string;
}

export function decodeJwt(token: string): DecodedJwt {
  const parts = token.trim().split('.');
  if (parts.length < 2 || parts.length > 3) {
    throw new Error('JWT must contain 2 or 3 dot-separated segments.');
  }
  const header = JSON.parse(decodeBase64Utf8(parts[0])) as Record<string, unknown>;
  const payload = JSON.parse(decodeBase64Utf8(parts[1])) as Record<string, unknown>;
  const exp = typeof payload.exp === 'number' ? payload.exp : undefined;
  const iat = typeof payload.iat === 'number' ? payload.iat : undefined;
  return {
    header,
    payload,
    signature: parts[2] ?? '',
    expired: exp !== undefined ? exp * 1000 < Date.now() : undefined,
    expiresAt: exp !== undefined ? new Date(exp * 1000).toISOString() : undefined,
    issuedAt: iat !== undefined ? new Date(iat * 1000).toISOString() : undefined,
  };
}

export function parseDelimited(text: string, delimiter = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

export function serializeDelimited(rows: string[][], delimiter = ','): string {
  return rows
    .map((r) =>
      r
        .map((cell) => {
          const str = String(cell ?? '');
          if (str.includes(delimiter) || str.includes('"') || str.includes('\n') || str.includes('\r')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        })
        .join(delimiter),
    )
    .join('\n');
}

export function csvToRecords(text: string, delimiter = ','): Record<string, string>[] {
  const rows = parseDelimited(text, delimiter);
  if (rows.length === 0) return [];
  const headers = rows[0].map((h, i) => h.trim() || `col_${i + 1}`);
  return rows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = r[i] ?? '';
    });
    return obj;
  });
}

export function recordsToCsv(records: Record<string, unknown>[], delimiter = ','): string {
  if (!records.length) return '';
  const headers = Array.from(
    records.reduce<Set<string>>((set, rec) => {
      Object.keys(rec).forEach((k) => set.add(k));
      return set;
    }, new Set<string>()),
  );
  const rows = [
    headers,
    ...records.map((rec) =>
      headers.map((h) => {
        const val = rec[h];
        if (val === null || val === undefined) return '';
        return typeof val === 'object' ? JSON.stringify(val) : String(val);
      }),
    ),
  ];
  return serializeDelimited(rows, delimiter);
}

export function jsonToXml(data: unknown, rootName = 'root'): string {
  const escapeXml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const sanitizeTag = (t: string) => t.replace(/[^a-zA-Z0-9_-]/g, '_') || 'item';

  const walk = (node: unknown, tag: string, indent: string): string => {
    const safe = sanitizeTag(tag);
    if (node === null || node === undefined) return `${indent}<${safe} />`;
    if (Array.isArray(node)) {
      return node.map((item) => walk(item, safe === 'root' ? 'item' : safe, indent)).join('\n');
    }
    if (typeof node === 'object') {
      const entries = Object.entries(node as Record<string, unknown>);
      if (!entries.length) return `${indent}<${safe} />`;
      const children = entries.map(([k, v]) => walk(v, k, `${indent}  `)).join('\n');
      return `${indent}<${safe}>\n${children}\n${indent}</${safe}>`;
    }
    return `${indent}<${safe}>${escapeXml(String(node))}</${safe}>`;
  };

  if (Array.isArray(data)) {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<${sanitizeTag(rootName)}>\n${walk(data, 'item', '  ')}\n</${sanitizeTag(rootName)}>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n${walk(data, rootName, '')}`;
}

export function xmlToJson(xml: string): unknown {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml.replace(/^\uFEFF/, '').trim(), 'application/xml');
  const err = doc.querySelector('parsererror');
  if (err) throw new Error('Invalid XML input.');

  const elementToValue = (el: Element): unknown => {
    const children = Array.from(el.children);
    const attrs: Record<string, string> = {};
    for (const attr of Array.from(el.attributes)) {
      attrs[`@${attr.name}`] = attr.value;
    }
    if (children.length === 0) {
      const text = (el.textContent ?? '').trim();
      if (Object.keys(attrs).length === 0) return text;
      return { ...attrs, '#text': text };
    }
    const obj: Record<string, unknown> = { ...attrs };
    for (const child of children) {
      const key = child.tagName;
      const val = elementToValue(child);
      if (key in obj) {
        const cur = obj[key];
        obj[key] = Array.isArray(cur) ? [...cur, val] : [cur, val];
      } else {
        obj[key] = val;
      }
    }
    return obj;
  };

  return { [doc.documentElement.tagName]: elementToValue(doc.documentElement) };
}

export function parseVCardToRecords(text: string): Record<string, string>[] {
  const blocks = text.split(/BEGIN:VCARD/i).slice(1);
  return blocks.map((block) => {
    const rec: Record<string, string> = {};
    for (const rawLine of block.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || /^END:VCARD/i.test(line) || /^VERSION:/i.test(line)) continue;
      const colon = line.indexOf(':');
      if (colon <= 0) continue;
      const key = line.slice(0, colon).split(';')[0].toUpperCase();
      const val = line.slice(colon + 1);
      rec[key] = rec[key] ? `${rec[key]}; ${val}` : val;
    }
    return rec;
  });
}

export function recordsToVCard(records: Record<string, unknown>[]): string {
  return records
    .map((rec) => {
      const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
      const fn = rec.FN ?? rec.NAME ?? rec.name ?? rec.fullName ?? '';
      if (fn) lines.push(`FN:${String(fn)}`);
      for (const [k, v] of Object.entries(rec)) {
        const up = k.toUpperCase();
        if (['FN', 'NAME', 'FULLNAME'].includes(up) || v === undefined || v === '') continue;
        lines.push(`${up}:${String(v)}`);
      }
      lines.push('END:VCARD');
      return lines.join('\r\n');
    })
    .join('\r\n');
}

export function parseICalToRecords(text: string): Record<string, string>[] {
  const blocks = text.split(/BEGIN:VEVENT/i).slice(1);
  return blocks.map((block) => {
    const rec: Record<string, string> = {};
    for (const rawLine of block.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || /^END:VEVENT/i.test(line)) continue;
      const colon = line.indexOf(':');
      if (colon <= 0) continue;
      const key = line.slice(0, colon).split(';')[0].toUpperCase();
      rec[key] = line.slice(colon + 1);
    }
    return rec;
  });
}

export function recordsToICal(records: Record<string, unknown>[]): string {
  const events = records
    .map((rec, i) => {
      const lines = ['BEGIN:VEVENT'];
      lines.push(`UID:${String(rec.UID ?? rec.uid ?? `converter-${Date.now()}-${i}`)}`);
      if (rec.SUMMARY ?? rec.summary ?? rec.title) {
        lines.push(`SUMMARY:${String(rec.SUMMARY ?? rec.summary ?? rec.title)}`);
      }
      if (rec.DTSTART ?? rec.dtstart ?? rec.start) {
        lines.push(`DTSTART:${String(rec.DTSTART ?? rec.dtstart ?? rec.start)}`);
      }
      if (rec.DTEND ?? rec.dtend ?? rec.end) {
        lines.push(`DTEND:${String(rec.DTEND ?? rec.dtend ?? rec.end)}`);
      }
      if (rec.DESCRIPTION ?? rec.description) {
        lines.push(`DESCRIPTION:${String(rec.DESCRIPTION ?? rec.description)}`);
      }
      lines.push('END:VEVENT');
      return lines.join('\r\n');
    })
    .join('\r\n');
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Converter//EN\r\n${events}\r\nEND:VCALENDAR`;
}
