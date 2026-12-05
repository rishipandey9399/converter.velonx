import type { ComponentType, LazyExoticComponent } from 'react';

export type ToolCategory =
  | 'images'
  | 'pdf'
  | 'media'
  | 'developer'
  | 'data'
  | 'text'
  | 'design'
  | 'security'
  | 'files'
  | 'utilities';

export interface CategoryMeta {
  id: ToolCategory;
  label: string;
  colorVar: string;
  description: string;
}

export const TOOL_CATEGORIES: CategoryMeta[] = [
  { id: 'images', label: 'Images', colorVar: 'var(--blue)', description: 'Convert, crop, resize, SVG & Base64' },
  { id: 'pdf', label: 'PDF', colorVar: 'var(--coral)', description: 'Merge, split, rotate & build PDFs' },
  { id: 'media', label: 'Media & Captions', colorVar: 'var(--magenta)', description: 'Video/Audio/GIF & Subtitle converter' },
  { id: 'developer', label: 'Developer', colorVar: 'var(--lavender)', description: 'JSON, JWT, Regex, Base64, Cron & Time' },
  { id: 'data', label: 'Data', colorVar: 'var(--acid)', description: 'CSV, YAML, Radix & Text Diff' },
  { id: 'text', label: 'Text', colorVar: 'var(--yellow)', description: 'Word count, Case, Cleaner & Markdown' },
  { id: 'design', label: 'Design', colorVar: 'var(--pink)', description: 'Color WCAG, Gradients & Box Shadow' },
  { id: 'security', label: 'Security', colorVar: 'var(--cyan)', description: 'Passwords, Hashes, UUID & AES-256' },
  { id: 'files', label: 'Files', colorVar: 'var(--mint)', description: 'ZIP Studio & Magic-Byte Hex Inspector' },
  { id: 'utilities', label: 'Utilities', colorVar: 'var(--orange)', description: 'QR Codes & Unit Converter' },
];

export interface ToolDefinition {
  id: string;
  title: string;
  summary: string;
  category: ToolCategory;
  keywords: string[];
  acceptsFiles?: boolean;
  component: LazyExoticComponent<ComponentType>;
}
