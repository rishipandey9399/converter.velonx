import type { ConversionOptions, FormatId } from '../types';

export type FfmpegEngineState = 'idle' | 'loading' | 'ready' | 'error';

type Listener = (state: FfmpegEngineState, detail?: string) => void;

let engineState: FfmpegEngineState = 'idle';
let engineDetail = '';
let ffmpegInstance: import('@ffmpeg/ffmpeg').FFmpeg | null = null;
let loadPromise: Promise<import('@ffmpeg/ffmpeg').FFmpeg> | null = null;
const listeners = new Set<Listener>();

const CORE_CDNS = [
  'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm',
  'https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm',
];

const EXPECTED_SHA384 = {
  coreJs: '9KlAmgHu5wDqdgQvFhQGZOtKdCwGcMppDhM/kBkUpZ5LS7KGuAHbE+NgtJQEf84i',
  coreWasm: 'U1VDhkPYrM3wTCT4/vjSpSsKqG/UjljYrYCI4hBSJ02svbCkxuCi6U6u/peg5vpW',
} as const;

async function sha384Base64(buffer: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-384', buffer);
  const bytes = new Uint8Array(hash);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

async function fetchVerifiedBlobURL(url: string, mime: string, expectedHash: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const buf = await res.arrayBuffer();
  const actualHash = await sha384Base64(buf);
  if (actualHash !== expectedHash) {
    throw new Error(`Integrity check failed for ${url}: SHA-384 mismatch.`);
  }
  return URL.createObjectURL(new Blob([buf], { type: mime }));
}

function notify(state: FfmpegEngineState, detail = '') {
  engineState = state;
  engineDetail = detail;
  listeners.forEach((fn) => fn(state, detail));
}

export function subscribeFfmpegState(fn: Listener): () => void {
  listeners.add(fn);
  fn(engineState, engineDetail);
  return () => listeners.delete(fn);
}

export function getFfmpegState(): { state: FfmpegEngineState; detail: string } {
  return { state: engineState, detail: engineDetail };
}

export async function ensureFfmpegLoaded(): Promise<import('@ffmpeg/ffmpeg').FFmpeg> {
  if (ffmpegInstance && engineState === 'ready') return ffmpegInstance;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      notify('loading', 'Downloading SHA-384 verified FFmpeg.wasm core (~30 MB)...');
      const { FFmpeg } = await import('@ffmpeg/ffmpeg');

      let lastErr: unknown;
      for (const baseURL of CORE_CDNS) {
        try {
          const [coreURL, wasmURL] = await Promise.all([
            fetchVerifiedBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript', EXPECTED_SHA384.coreJs),
            fetchVerifiedBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm', EXPECTED_SHA384.coreWasm),
          ]);
          const ffmpeg = new FFmpeg();
          await ffmpeg.load({ coreURL, wasmURL });
          ffmpegInstance = ffmpeg;
          notify('ready', 'FFmpeg.wasm ready (SHA-384 verified)');
          return ffmpeg;
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr ?? new Error('Failed to load FFmpeg.wasm core.');
    } catch (err) {
      loadPromise = null;
      const msg = err instanceof Error ? err.message : 'Failed to initialize FFmpeg.wasm';
      notify('error', msg);
      throw err;
    }
  })();

  return loadPromise;
}

export async function convertMediaWithFfmpeg(
  input: Blob,
  from: FormatId,
  to: FormatId,
  options: ConversionOptions = {},
  onProgress?: (p: number) => void,
): Promise<Blob> {
  const ffmpeg = await ensureFfmpegLoaded();
  const { fetchFile } = await import('@ffmpeg/util');

  const id = Math.random().toString(36).slice(2, 8);
  const inName = `in_${id}.${from}`;
  const outName = `out_${id}.${to}`;

  const logLines: string[] = [];
  const logHandler = ({ message }: { message: string }) => {
    logLines.push(message);
    if (logLines.length > 30) logLines.shift();
  };
  const progressHandler = ({ progress }: { progress: number }) => {
    if (onProgress && Number.isFinite(progress)) {
      onProgress(Math.max(0.05, Math.min(0.98, progress)));
    }
  };
  ffmpeg.on('log', logHandler);
  ffmpeg.on('progress', progressHandler);

  try {
    await ffmpeg.writeFile(inName, await fetchFile(input));

    const args: string[] = ['-i', inName];

    if (to === 'gif') {
      const fps = options.gifFps ?? 12;
      const width = options.gifWidth ?? 480;
      const speed = options.gifSpeed ?? 1;
      const ptsFilter = speed !== 1 ? `setpts=${(1 / speed).toFixed(3)}*PTS,` : '';
      const vf = `${ptsFilter}fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`;
      args.push('-vf', vf, '-loop', '0', outName);
    } else if (to === 'mp3' || to === 'wav' || to === 'flac' || to === 'ogg' || to === 'm4a') {
      args.push('-vn');
      if (to === 'mp3') args.push('-b:a', `${options.audioBitrateKbps ?? 192}k`);
      if (to === 'm4a') args.push('-c:a', 'aac', '-b:a', `${options.audioBitrateKbps ?? 192}k`);
      args.push(outName);
    } else if (to === 'webm') {
      if (options.videoScale720p) {
        args.push('-vf', 'scale=-2:720');
      }
      args.push('-c:v', 'libvpx', '-b:v', '1M', '-c:a', 'libvorbis', outName);
    } else {
      const scaleFilter = options.videoScale720p ? 'scale=-2:720' : 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
      args.push('-vf', scaleFilter, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-pix_fmt', 'yuv420p', '-c:a', 'aac');
      if (to === 'mp4' || to === 'mov') args.push('-movflags', '+faststart');
      args.push(outName);
    }

    const exitCode = await ffmpeg.exec(args);
    if (exitCode !== 0) {
      const tail = logLines.slice(-5).join(' | ');
      throw new Error(`FFmpeg failed (code ${exitCode}): ${tail || 'Check media codec compatibility.'}`);
    }

    const data = await ffmpeg.readFile(outName);
    const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
    const mimeMap: Partial<Record<FormatId, string>> = {
      mp4: 'video/mp4',
      mov: 'video/quicktime',
      mkv: 'video/x-matroska',
      webm: 'video/webm',
      gif: 'image/gif',
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      flac: 'audio/flac',
      ogg: 'audio/ogg',
      m4a: 'audio/mp4',
    };
    return new Blob([bytes.slice().buffer], { type: mimeMap[to] ?? 'application/octet-stream' });
  } finally {
    ffmpeg.off('log', logHandler);
    ffmpeg.off('progress', progressHandler);
    try {
      await ffmpeg.deleteFile(inName);
    } catch {
      // ignore
    }
    try {
      await ffmpeg.deleteFile(outName);
    } catch {
      // ignore
    }
  }
}
