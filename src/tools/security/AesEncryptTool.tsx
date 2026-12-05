import { Download, Lock, Unlock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { FileDropZone } from '../../components/common/FileDropZone';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { aesDecryptBytes, aesDecryptText, aesEncryptBytes, aesEncryptText } from '../../lib/crypto';
import { downloadBlob } from '../../lib/format';

export default function AesEncryptTool() {
  const { consumeHandoff } = useFileHandoff();
  const [password, setPassword] = useState('');
  const [textInput, setTextInput] = useState('Secret local message');
  const [textOutput, setTextOutput] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) setFile(h.files[0]);
  }, []);

  const runText = async (mode: 'encrypt' | 'decrypt') => {
    if (!password) {
      setError('Passphrase is required.');
      return;
    }
    setError('');
    try {
      setTextOutput(mode === 'encrypt' ? await aesEncryptText(textInput, password) : await aesDecryptText(textInput, password));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Decryption failed (wrong passphrase or corrupted payload).');
    }
  };

  const runFile = async (mode: 'encrypt' | 'decrypt') => {
    if (!file || !password) {
      setError('Select a file and enter a passphrase.');
      return;
    }
    setError('');
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (mode === 'encrypt') {
        const enc = await aesEncryptBytes(bytes, password);
        downloadBlob(new Blob([enc.slice().buffer], { type: 'application/octet-stream' }), `${file.name}.vxe`);
      } else {
        const dec = await aesDecryptBytes(bytes, password);
        const origName = file.name.endsWith('.vxe') ? file.name.slice(0, -4) : `decrypted_${file.name}`;
        downloadBlob(new Blob([dec.slice().buffer], { type: 'application/octet-stream' }), origName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File encryption/decryption failed.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
        <label className="text-xs font-extrabold uppercase flex flex-col gap-1">
          <span>Passphrase (PBKDF2-SHA256 + AES-256-GCM)</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter strong passphrase..."
            className="nb-input text-sm"
          />
        </label>
        {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}
      </div>

      <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase">Encrypt / Decrypt Text</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => void runText('encrypt')} className="nb-btn nb-btn-cat text-xs"><Lock className="w-3.5 h-3.5" /><span>Encrypt</span></button>
            <button type="button" onClick={() => void runText('decrypt')} className="nb-btn text-xs"><Unlock className="w-3.5 h-3.5" /><span>Decrypt</span></button>
            <CopyButton text={textOutput} />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea rows={6} value={textInput} onChange={(e) => setTextInput(e.target.value)} className="nb-textarea font-mono-code text-xs" />
          <textarea rows={6} readOnly value={textOutput} className="nb-textarea font-mono-code text-xs" placeholder="Encrypted base64 or decrypted plaintext..." />
        </div>
      </div>

      <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
        <div className="text-xs font-extrabold uppercase">Encrypt / Decrypt File (.vxe)</div>
        <FileDropZone compact multiple={false} onFiles={(l) => l[0] && setFile(l[0])} title={file ? `Selected: ${file.name}` : 'Drop a file to encrypt or a .vxe file to decrypt'} />
        {file && (
          <div className="flex gap-2">
            <button type="button" onClick={() => void runFile('encrypt')} className="nb-btn nb-btn-cat text-xs"><Download className="w-3.5 h-3.5" /><span>Encrypt &amp; Download .vxe</span></button>
            <button type="button" onClick={() => void runFile('decrypt')} className="nb-btn text-xs"><Unlock className="w-3.5 h-3.5" /><span>Decrypt &amp; Download</span></button>
          </div>
        )}
      </div>
    </div>
  );
}
