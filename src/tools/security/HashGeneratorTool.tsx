import { useEffect, useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { FileDropZone } from '../../components/common/FileDropZone';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { hashAllAlgorithms, type HashAlgorithm } from '../../lib/crypto';

export default function HashGeneratorTool() {
  const { consumeHandoff } = useFileHandoff();
  const [text, setText] = useState('Converter');
  const [fileLabel, setFileLabel] = useState('');
  const [hashes, setHashes] = useState<Record<HashAlgorithm, string> | null>(null);

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) void hashFile(h.files[0]);
    else void hashAllAlgorithms(text).then(setHashes);
  }, []);

  const hashText = async (val: string) => {
    setFileLabel('');
    setText(val);
    setHashes(await hashAllAlgorithms(val));
  };

  const hashFile = async (f: File) => {
    setFileLabel(`${f.name} (${f.size} bytes)`);
    const bytes = new Uint8Array(await f.arrayBuffer());
    setHashes(await hashAllAlgorithms(bytes));
  };

  return (
    <div className="space-y-4">
      <FileDropZone compact multiple={false} onFiles={(l) => l[0] && void hashFile(l[0])} title="Drop any file to compute MD5 & SHA digests" />
      <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
        <div className="text-xs font-extrabold uppercase">
          {fileLabel ? `Hashing File: ${fileLabel}` : 'Or Enter Text'}
        </div>
        <textarea rows={4} value={text} onChange={(e) => void hashText(e.target.value)} className="nb-textarea w-full font-mono-code text-xs" />
      </div>

      {hashes && (
        <div className="space-y-2">
          {(Object.entries(hashes) as [HashAlgorithm, string][]).map(([alg, val]) => (
            <div key={alg} className="nb-card p-3 bg-[var(--surface)] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="nb-badge mr-2">{alg}</span>
                {(alg === 'MD5' || alg === 'SHA-1') && (
                  <span className="nb-badge mr-2 text-[10px] text-[var(--ink-3)]" title="Use SHA-256 or SHA-512 for cryptographic integrity">
                    Legacy Checksum
                  </span>
                )}
                <code className="font-mono-code text-xs break-all">{val}</code>
              </div>
              <CopyButton text={val} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
