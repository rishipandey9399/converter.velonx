import { useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';

export default function TimestampConverterTool() {
  const [unixInput, setUnixInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [isoInput, setIsoInput] = useState(() => new Date().toISOString());

  const parsedUnixMs = (() => {
    const n = Number(unixInput.trim());
    if (!Number.isFinite(n)) return null;
    return Math.abs(n) < 1e12 ? n * 1000 : n;
  })();

  const parsedIsoDate = (() => {
    const d = new Date(isoInput.trim());
    return Number.isNaN(d.getTime()) ? null : d;
  })();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase">Unix Timestamp → Date</span>
          <button
            type="button"
            onClick={() => setUnixInput(String(Math.floor(Date.now() / 1000)))}
            className="nb-btn text-xs py-1"
          >
            Now
          </button>
        </div>
        <input
          type="text"
          value={unixInput}
          onChange={(e) => setUnixInput(e.target.value)}
          className="nb-input w-full font-mono-code text-sm"
          placeholder="Seconds or milliseconds"
        />
        {parsedUnixMs !== null && (
          <div className="space-y-1.5 text-xs font-mono-code">
            <div className="nb-card-flat p-2.5 bg-[var(--paper)] flex justify-between items-center gap-2">
              <span className="truncate">ISO: {new Date(parsedUnixMs).toISOString()}</span>
              <CopyButton text={new Date(parsedUnixMs).toISOString()} />
            </div>
            <div className="nb-card-flat p-2.5 bg-[var(--paper)]">
              Local: {new Date(parsedUnixMs).toLocaleString()}
            </div>
            <div className="nb-card-flat p-2.5 bg-[var(--paper)]">
              UTC: {new Date(parsedUnixMs).toUTCString()}
            </div>
          </div>
        )}
      </div>

      <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase">ISO / Date String → Unix</span>
          <button type="button" onClick={() => setIsoInput(new Date().toISOString())} className="nb-btn text-xs py-1">
            Now
          </button>
        </div>
        <input
          type="text"
          value={isoInput}
          onChange={(e) => setIsoInput(e.target.value)}
          className="nb-input w-full font-mono-code text-sm"
        />
        {parsedIsoDate && (
          <div className="space-y-1.5 text-xs font-mono-code">
            <div className="nb-card-flat p-2.5 bg-[var(--paper)] flex justify-between items-center">
              <span>Seconds: {Math.floor(parsedIsoDate.getTime() / 1000)}</span>
              <CopyButton text={String(Math.floor(parsedIsoDate.getTime() / 1000))} />
            </div>
            <div className="nb-card-flat p-2.5 bg-[var(--paper)] flex justify-between items-center">
              <span>Milliseconds: {parsedIsoDate.getTime()}</span>
              <CopyButton text={String(parsedIsoDate.getTime())} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
