import { FolderOpen, Play, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormatId } from '../../engine/types';
import { isWatchFolderSupported, LocalWatchFolder, type WatchFolderLog } from '../../engine/watch-folder';

export function WatchFolderPanel() {
  const watcherRef = useRef<LocalWatchFolder | null>(null);
  const [supported] = useState(() => isWatchFolderSupported());
  const [folderName, setFolderName] = useState('');
  const [running, setRunning] = useState(false);
  const [targetFormat, setTargetFormat] = useState<FormatId>('webp');
  const [filterExts, setFilterExts] = useState('png,jpg,jpeg');
  const [logs, setLogs] = useState<WatchFolderLog[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    watcherRef.current = new LocalWatchFolder();
    return () => watcherRef.current?.stop();
  }, []);

  const handlePick = async () => {
    setError('');
    try {
      const name = await watcherRef.current!.pickFolder();
      setFolderName(name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Folder access cancelled.');
    }
  };

  const toggleRun = () => {
    if (!watcherRef.current) return;
    if (running) {
      watcherRef.current.stop();
      setRunning(false);
    } else {
      const exts = filterExts
        .split(',')
        .map((s) => s.trim().toLowerCase().replace(/^\./, ''))
        .filter(Boolean);
      watcherRef.current.start(targetFormat, { quality: 0.85 }, exts, (entry) => {
        setLogs((prev) => [entry, ...prev].slice(0, 12));
      });
      setRunning(true);
    }
  };

  return (
    <div className="nb-card-flat p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-sm flex items-center gap-2 text-[var(--ink)]">
            <span>Local Watch Folder</span>
            <span className="nb-badge">{running ? 'Watching' : 'Idle'}</span>
          </h3>
          <p className="text-xs text-[var(--ink-3)] mt-0.5">
            Automatically converts new files added to a local directory into <code className="font-mono-code">_converted/</code>.
          </p>
        </div>

        {!supported ? (
          <span className="nb-badge">Requires Chrome / Edge</span>
        ) : (
          <div className="flex items-center gap-2">
            <button type="button" onClick={handlePick} disabled={running} className="nb-btn text-xs">
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{folderName ? folderName : 'Pick Folder'}</span>
            </button>
            <button
              type="button"
              disabled={!folderName}
              onClick={toggleRun}
              className={`nb-btn text-xs ${running ? 'text-[var(--danger)]' : 'nb-btn-primary'}`}
            >
              {running ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{running ? 'Stop' : 'Start'}</span>
            </button>
          </div>
        )}
      </div>

      {supported && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label htmlFor="watch-target-format" className="text-xs flex flex-col gap-1">
            <span className="font-medium text-[var(--ink-2)]">Convert New Files To</span>
            <select
              id="watch-target-format"
              name="watchTargetFormat"
              value={targetFormat}
              disabled={running}
              onChange={(e) => setTargetFormat(e.target.value as FormatId)}
              className="nb-select text-xs"
            >
              <option value="webp">WebP (85%)</option>
              <option value="png">PNG</option>
              <option value="jpg">JPG (85%)</option>
              <option value="pdf">PDF</option>
              <option value="json">JSON</option>
              <option value="csv">CSV</option>
              <option value="mp3">MP3</option>
            </select>
          </label>
          <label htmlFor="watch-filter-exts" className="text-xs flex flex-col gap-1">
            <span className="font-medium text-[var(--ink-2)]">Source Extensions (comma-separated)</span>
            <input
              id="watch-filter-exts"
              name="watchFilterExts"
              type="text"
              disabled={running}
              value={filterExts}
              onChange={(e) => setFilterExts(e.target.value)}
              placeholder="png,jpg,jpeg (empty = all)"
              className="nb-input text-xs font-mono-code"
            />
          </label>
        </div>
      )}

      {error && <div className="text-xs font-medium text-[var(--danger)]">{error}</div>}

      {logs.length > 0 && (
        <div className="rounded-xl border border-[var(--line)] p-2.5 bg-[var(--glass-bg-subtle)] max-h-32 overflow-y-auto space-y-1 text-xs font-mono-code">
          {logs.map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-2">
              <span className="truncate">
                <strong className={l.status === 'error' ? 'text-[var(--danger)]' : 'text-[var(--success)]'}>
                  [{l.status.toUpperCase()}]
                </strong>{' '}
                {l.filename} — {l.message}
              </span>
              <span className="text-[10px] text-[var(--ink-4)] shrink-0 tabular-nums">
                {new Date(l.timestamp).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
