export type FormatCategory =
  | 'image'
  | 'pdf'
  | 'media'
  | 'data'
  | 'document'
  | 'subtitle'
  | 'archive'
  | 'geospatial';

export type FormatId =
  | 'png'
  | 'jpg'
  | 'webp'
  | 'avif'
  | 'gif'
  | 'bmp'
  | 'ico'
  | 'svg'
  | 'heic'
  | 'pdf'
  | 'mp4'
  | 'mov'
  | 'mkv'
  | 'webm'
  | 'mp3'
  | 'wav'
  | 'flac'
  | 'ogg'
  | 'm4a'
  | 'json'
  | 'jsonl'
  | 'yaml'
  | 'toml'
  | 'xml'
  | 'csv'
  | 'tsv'
  | 'xlsx'
  | 'vcf'
  | 'ics'
  | 'docx'
  | 'md'
  | 'html'
  | 'txt'
  | 'srt'
  | 'vtt'
  | 'ass'
  | 'lrc'
  | 'zip'
  | 'gz'
  | 'cbz'
  | 'geojson'
  | 'kml'
  | 'gpx';

export type ActionId =
  | 'compress'
  | 'crop'
  | 'resize'
  | 'grayscale'
  | 'pdf-merge'
  | 'pdf-split'
  | 'pdf-rotate'
  | 'archive-extract'
  | 'archive-zip'
  | 'to-base64'
  | 'inspect-hex'
  | 'hash-file'
  | 'aes-encrypt';

export interface FormatMeta {
  id: FormatId;
  label: string;
  extension: string;
  mime: string;
  category: FormatCategory;
  tier: 1 | 2;
  suggestedToolId?: string;
}

export interface ConversionOptions {
  quality?: number; // 0.1..1.0
  maxWidth?: number;
  maxHeight?: number;
  maintainAspect?: boolean;
  grayscale?: boolean;
  cropRect?: { x: number; y: number; width: number; height: number };
  gifFps?: number;
  gifWidth?: number;
  gifSpeed?: number;
  pdfRotateDeg?: 90 | 180 | 270;
  pdfPages?: string;
  videoScale720p?: boolean;
  audioBitrateKbps?: number;
  filenameTemplate?: string;
  presetName?: string;
  aesPassword?: string;
}

export interface ConversionPreset {
  id: string;
  name: string;
  description: string;
  category: FormatCategory;
  targetFormat?: FormatId;
  action?: ActionId;
  options: ConversionOptions;
  builtIn?: boolean;
}

export interface DonutSlice {
  id: string;
  label: string;
  sublabel?: string;
  targetFormat?: FormatId;
  action?: ActionId;
  presetId?: string;
  accentColor?: string;
}

export interface DonutProfile {
  category: FormatCategory | 'universal';
  front: DonutSlice[];
  back: DonutSlice[];
}

export interface ConversionEdge {
  from: FormatId;
  to: FormatId;
  weight: number;
  adapter: 'image' | 'heic' | 'pdf' | 'data' | 'doc' | 'subtitle' | 'archive' | 'geo' | 'ffmpeg';
}

export interface ConversionRoute {
  from: FormatId;
  to: FormatId;
  steps: ConversionEdge[];
  formats: FormatId[];
  totalWeight: number;
  requiresWasm: boolean;
}

export interface ConversionArtifact {
  blob: Blob;
  filename: string;
  format: FormatId | string;
  mime: string;
  route: string[];
  thumbnailDataUrl?: string;
  suggestedToolId?: string;
}

export interface BatchConversionResult {
  artifacts: ConversionArtifact[];
  bundledZip?: ConversionArtifact;
  totalSourceBytes: number;
  totalOutputBytes: number;
  durationMs: number;
}
