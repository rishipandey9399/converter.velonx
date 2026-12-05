import {
  Code2,
  FileText,
  Film,
  FolderArchive,
  Image,
  Palette,
  Shield,
  Table2,
  Type,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { TOOL_CATEGORIES, type ToolCategory } from '../types/tool';

export const CATEGORY_ICONS: Record<ToolCategory, LucideIcon> = {
  images: Image,
  pdf: FileText,
  media: Film,
  developer: Code2,
  data: Table2,
  text: Type,
  design: Palette,
  security: Shield,
  files: FolderArchive,
  utilities: Wrench,
};

export function getCategoryIcon(category: ToolCategory): LucideIcon {
  return CATEGORY_ICONS[category] ?? Wrench;
}

export function getCategoryLabel(category: ToolCategory): string {
  return TOOL_CATEGORIES.find((c) => c.id === category)?.label ?? category;
}
