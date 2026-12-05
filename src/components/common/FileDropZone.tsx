import { UploadConvertPill } from './UploadConvertPill';

interface FileDropZoneProps {
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

export function FileDropZone({
  onFiles,
  accept,
  multiple = true,
  title = 'Drop file to upload',
  subtitle = 'Processed locally in your browser — zero uploads.',
  compact = false,
}: FileDropZoneProps) {
  return (
    <div
      className={`rounded-[20px] lg-surface border border-dashed border-[var(--line-mid)] flex items-center justify-center ${
        compact ? 'p-3.5' : 'p-6'
      }`}
    >
      <UploadConvertPill
        accept={accept}
        multiple={multiple}
        compact={compact}
        idleLabel={title}
        subtitle={subtitle}
        onFiles={(list) => onFiles(list)}
      />
    </div>
  );
}
