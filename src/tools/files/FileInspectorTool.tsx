import { useEffect, useState } from 'react';
import { FileDropZone } from '../../components/common/FileDropZone';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { formatBytes } from '../../lib/format';
import { detectFileFormat, formatHexDump, type DetectionResult, type HexLine } from '../../lib/magic-bytes';

export default function FileInspectorTool() {
  const { consumeHandoff } = useFileHandoff();
  const [file, setFile] = useState<File | null>(null);
  const [detected, setDetected] = useState<DetectionResult | null>(null);
  const [hexLines, setHexLines] = useState<HexLine[]>([]);

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) void inspect(h.files[0]);
  }, []);

  const inspect = async (f: File) => {
    setFile(f);
    setDetected(await detectFileFormat(f));
    const bytes = new Uint8Array(await f.slice(0, 512).arrayBuffer());
    setHexLines(formatHexDump(bytes, 512));
  };

  return (
    <div className="space-y-4">
      <FileDropZone multiple={false} onFiles={(l) => l[0] && void inspect(l[0])} title="Drop any file to inspect metadata, magic signature, and hex header" />
      {file && detected && (
        <div className="space-y-4">
          <div className="nb-card p-4 bg-[var(--surface)] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="font-bold uppercase text-[var(--ink-3)]">Filename</div>
              <div className="font-black truncate mt-0.5">{file.name}</div>
            </div>
            <div>
              <div className="font-bold uppercase text-[var(--ink-3)]">Size</div>
              <div className="font-black mt-0.5">{formatBytes(file.size)} ({file.size.toLocaleString()} B)</div>
            </div>
            <div>
              <div className="font-bold uppercase text-[var(--ink-3)]">Detected Format</div>
              <div className="font-black mt-0.5">{detected.format.toUpperCase()} ({detected.confidence})</div>
            </div>
            <div>
              <div className="font-bold uppercase text-[var(--ink-3)]">Signature</div>
              <div className="font-bold mt-0.5">{detected.details}</div>
            </div>
          </div>

          <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
            <div className="text-xs font-extrabold uppercase">First 512 Bytes (Hex + ASCII)</div>
            <pre className="nb-card-flat p-3 bg-[var(--field)] font-mono-code text-[11px] overflow-x-auto leading-relaxed">
              {hexLines.map((l) => `${l.offset}  ${l.hex}  |${l.ascii}|`).join('\n')}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
