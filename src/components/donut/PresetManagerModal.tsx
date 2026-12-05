import { Download, Plus, Trash2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { exportPresetsJson, parseImportedPresets } from '../../engine/presets';
import type { ConversionPreset, FormatCategory, FormatId } from '../../engine/types';
import { usePreferences } from '../../hooks/usePreferences';
import { downloadBlob } from '../../lib/format';

interface PresetManagerModalProps {
  onClose: () => void;
}

export function PresetManagerModal({ onClose }: PresetManagerModalProps) {
  const { prefs, addOrUpdatePreset, deletePreset, importPresets } = usePreferences();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<FormatCategory>('image');
  const [targetFormat, setTargetFormat] = useState<FormatId>('webp');
  const [quality, setQuality] = useState(85);
  const [maxWidth, setMaxWidth] = useState('');
  const [gifFps, setGifFps] = useState(12);
  const [gifWidth, setGifWidth] = useState(480);
  const [gifSpeed, setGifSpeed] = useState(1);
  const [template, setTemplate] = useState('{name}_{preset}.{ext}');
  const [error, setError] = useState('');

  const handleCreate = () => {
    if (!name.trim()) {
      setError('Please enter a preset name.');
      return;
    }
    setError('');
    const preset: ConversionPreset = {
      id: `preset-${Date.now()}`,
      name: name.trim(),
      description: `Custom ${category} preset (${targetFormat.toUpperCase()})`,
      category,
      targetFormat,
      options: {
        quality: quality / 100,
        maxWidth: maxWidth ? Number(maxWidth) : undefined,
        maintainAspect: true,
        gifFps: targetFormat === 'gif' ? gifFps : undefined,
        gifWidth: targetFormat === 'gif' ? gifWidth : undefined,
        gifSpeed: targetFormat === 'gif' ? gifSpeed : undefined,
        filenameTemplate: template || '{name}.{ext}',
      },
      builtIn: false,
    };
    addOrUpdatePreset(preset);
    setName('');
  };

  const handleExport = () => {
    const json = exportPresetsJson(prefs.presets);
    downloadBlob(new Blob([json], { type: 'application/json' }), 'converter-presets.json');
  };

  const handleImport = async (file: File) => {
    try {
      const parsed = parseImportedPresets(await file.text());
      importPresets(parsed);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import presets.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="lg-surface-strong rounded-[24px] w-full max-w-3xl p-5 flex flex-col gap-4 my-auto">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-base">Conversion Presets &amp; Gallery</h2>
            <p className="text-xs text-[var(--ink-3)]">
              Create reusable presets for image quality, GIF speed/FPS, resizing, and filename templates, or export/import JSON packs.
            </p>
          </div>
          <button type="button" onClick={onClose} className="nb-btn p-1.5" aria-label="Close presets">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleExport} className="nb-btn text-xs">
            <Download className="w-3.5 h-3.5" />
            <span>Export Presets JSON</span>
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="nb-btn text-xs">
            <Upload className="w-3.5 h-3.5" />
            <span>Import Presets JSON</span>
          </button>
          <input
            ref={fileRef}
            id="preset-import-file"
            name="presetImportFile"
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImport(f);
              e.target.value = '';
            }}
          />
        </div>

        {/* Create Preset */}
        <div className="nb-card-flat p-3.5 bg-[var(--paper)] space-y-3">
          <div className="text-xs font-semibold">New Custom Preset</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              id="preset-name"
              name="presetName"
              aria-label="Preset name"
              type="text"
              placeholder="Preset name (e.g. Blog WebP)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="nb-input text-xs"
            />
            <select
              id="preset-category"
              name="presetCategory"
              aria-label="Preset category"
              value={category}
              onChange={(e) => setCategory(e.target.value as FormatCategory)}
              className="nb-select text-xs"
            >
              <option value="image">Images</option>
              <option value="media">Media / GIF</option>
              <option value="pdf">PDF</option>
              <option value="data">Data</option>
            </select>
            <select
              id="preset-target-format"
              name="presetTargetFormat"
              aria-label="Target format"
              value={targetFormat}
              onChange={(e) => setTargetFormat(e.target.value as FormatId)}
              className="nb-select text-xs"
            >
              <option value="webp">WebP</option>
              <option value="jpg">JPG</option>
              <option value="png">PNG</option>
              <option value="avif">AVIF</option>
              <option value="gif">GIF (Animated)</option>
              <option value="mp4">MP4</option>
              <option value="mp3">MP3</option>
              <option value="pdf">PDF</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label htmlFor="preset-quality" className="text-xs flex flex-col gap-1">
              <span className="font-medium">Quality ({quality}%)</span>
              <input
                id="preset-quality"
                name="presetQuality"
                type="range"
                min={20}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
              />
            </label>
            <label htmlFor="preset-max-width" className="text-xs flex flex-col gap-1">
              <span className="font-medium">Max Width (px)</span>
              <input
                id="preset-max-width"
                name="presetMaxWidth"
                type="number"
                placeholder="Original"
                value={maxWidth}
                onChange={(e) => setMaxWidth(e.target.value)}
                className="nb-input text-xs py-1"
              />
            </label>
            <label htmlFor="preset-template" className="text-xs flex flex-col gap-1 col-span-2">
              <span className="font-medium">Filename Template</span>
              <input
                id="preset-template"
                name="presetTemplate"
                type="text"
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                className="nb-input text-xs py-1 font-mono-code"
              />
            </label>
          </div>

          {targetFormat === 'gif' && (
            <div className="grid grid-cols-3 gap-2.5 pt-1">
              <label htmlFor="preset-gif-fps" className="text-xs flex flex-col gap-1">
                <span className="font-medium">GIF FPS</span>
                <input id="preset-gif-fps" name="presetGifFps" type="number" min={4} max={30} value={gifFps} onChange={(e) => setGifFps(Number(e.target.value))} className="nb-input text-xs py-1" />
              </label>
              <label htmlFor="preset-gif-width" className="text-xs flex flex-col gap-1">
                <span className="font-medium">Max Width</span>
                <input id="preset-gif-width" name="presetGifWidth" type="number" min={160} max={1280} value={gifWidth} onChange={(e) => setGifWidth(Number(e.target.value))} className="nb-input text-xs py-1" />
              </label>
              <label htmlFor="preset-gif-speed" className="text-xs flex flex-col gap-1">
                <span className="font-medium">Playback Speed (x)</span>
                <input id="preset-gif-speed" name="presetGifSpeed" type="number" step="0.25" min={0.5} max={4} value={gifSpeed} onChange={(e) => setGifSpeed(Number(e.target.value))} className="nb-input text-xs py-1" />
              </label>
            </div>
          )}

          {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}
          <button type="button" onClick={handleCreate} className="nb-btn nb-btn-primary text-xs">
            <Plus className="w-3.5 h-3.5" />
            <span>Save Preset</span>
          </button>
        </div>

        {/* Preset List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
          {prefs.presets.map((p) => (
            <div key={p.id} className="nb-card-flat p-3 bg-[var(--paper)] flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold text-sm">{p.name}</span>
                  <span className="nb-badge">{p.targetFormat?.toUpperCase() || p.action}</span>
                  {p.builtIn && <span className="nb-badge bg-[var(--yellow)] text-[#111111]">Built-in</span>}
                </div>
                <p className="text-xs text-[var(--ink-3)] mt-1">{p.description}</p>
              </div>
              {!p.builtIn && (
                <button
                  type="button"
                  onClick={() => deletePreset(p.id)}
                  className="nb-btn p-1 text-[var(--danger)] shrink-0"
                  aria-label={`Delete preset ${p.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
