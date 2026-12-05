export interface RecentConversionRecord {
  id: string;
  sourceName: string;
  sourceFormat: string;
  sourceBytes: number;
  targetName: string;
  targetFormat: string;
  targetBytes: number;
  route: string[];
  createdAt: number;
  thumbnailDataUrl?: string;
  blob: Blob;
  suggestedToolId?: string;
}

export function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeLocalJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

// Pure in-memory session storage for recent conversions (zero database required).
const MAX_RECENTS = 25;
let sessionRecents: RecentConversionRecord[] = [];

export async function saveRecentConversion(record: RecentConversionRecord): Promise<void> {
  sessionRecents = [record, ...sessionRecents.filter((r) => r.id !== record.id)]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_RECENTS);
}

export async function listRecentConversions(): Promise<RecentConversionRecord[]> {
  return [...sessionRecents];
}

export async function clearRecentConversions(): Promise<void> {
  sessionRecents = [];
}
