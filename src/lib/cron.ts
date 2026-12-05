export interface CronParseResult {
  valid: boolean;
  summary: string;
  fields?: {
    minute: string;
    hour: string;
    dayOfMonth: string;
    month: string;
    dayOfWeek: string;
  };
  nextRuns: Date[];
  error?: string;
}

const MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function expandField(expr: string, min: number, max: number): Set<number> {
  const out = new Set<number>();
  for (const part of expr.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) throw new Error(`Empty cron segment in "${expr}"`);
    const [rangePart, stepStr] = trimmed.split('/');
    const step = stepStr !== undefined ? Number(stepStr) : 1;
    if (!Number.isInteger(step) || step <= 0) throw new Error(`Invalid step "${stepStr}"`);

    let start = min;
    let end = max;
    if (rangePart !== '*') {
      if (rangePart.includes('-')) {
        const [a, b] = rangePart.split('-').map(Number);
        if (!Number.isInteger(a) || !Number.isInteger(b) || a < min || b > max || a > b) {
          throw new Error(`Invalid range "${rangePart}"`);
        }
        start = a;
        end = b;
      } else {
        const v = Number(rangePart);
        if (!Number.isInteger(v) || v < min || v > max) {
          throw new Error(`Value out of range "${rangePart}"`);
        }
        start = v;
        end = stepStr !== undefined ? max : v;
      }
    }
    for (let v = start; v <= end; v += step) out.add(v);
  }
  return out;
}

function describeField(expr: string, unit: string, names?: string[]): string {
  if (expr === '*') return `every ${unit}`;
  if (expr.startsWith('*/')) return `every ${expr.slice(2)} ${unit}s`;
  if (names) {
    return expr
      .split(',')
      .map((p) => (/^\d+$/.test(p) ? names[Number(p)] ?? p : p))
      .join(', ');
  }
  return `${unit} ${expr}`;
}

export function parseCronExpression(expr: string, count = 5, fromDate = new Date()): CronParseResult {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) {
    return { valid: false, summary: '', nextRuns: [], error: 'Cron must have 5 space-separated fields (min hour dom month dow).' };
  }
  const [minE, hourE, domE, monE, dowE] = parts;
  try {
    const mins = expandField(minE, 0, 59);
    const hours = expandField(hourE, 0, 23);
    const doms = expandField(domE, 1, 31);
    const mons = expandField(monE, 1, 12);
    const dowsRaw = expandField(dowE.replace(/\b7\b/g, '0'), 0, 6);

    const domWild = domE === '*';
    const dowWild = dowE === '*';

    const nextRuns: Date[] = [];
    const cursor = new Date(fromDate.getTime());
    cursor.setSeconds(0, 0);
    cursor.setMinutes(cursor.getMinutes() + 1);

    const maxIter = 525960; // ~1 year in minutes
    for (let i = 0; i < maxIter && nextRuns.length < count; i++) {
      const m = cursor.getMonth() + 1;
      const d = cursor.getDate();
      const dow = cursor.getDay();
      const h = cursor.getHours();
      const min = cursor.getMinutes();

      const domOk = doms.has(d);
      const dowOk = dowsRaw.has(dow);
      const dayMatch = domWild && dowWild ? true : domWild ? dowOk : dowWild ? domOk : domOk || dowOk;

      if (mons.has(m) && dayMatch && hours.has(h) && mins.has(min)) {
        nextRuns.push(new Date(cursor.getTime()));
      }
      cursor.setMinutes(cursor.getMinutes() + 1);
    }

    const summary = [
      `At ${minE === '*' ? 'every minute' : `minute ${minE}`}`,
      hourE === '*' ? 'past every hour' : `of hour ${hourE}`,
      domE !== '*' ? `on day ${domE}` : '',
      monE !== '*' ? `in ${describeField(monE, 'month', MONTHS)}` : '',
      dowE !== '*' ? `on ${describeField(dowE, 'weekday', DAYS)}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    return {
      valid: true,
      summary,
      fields: { minute: minE, hour: hourE, dayOfMonth: domE, month: monE, dayOfWeek: dowE },
      nextRuns,
    };
  } catch (err) {
    return { valid: false, summary: '', nextRuns: [], error: err instanceof Error ? err.message : 'Invalid cron' };
  }
}
