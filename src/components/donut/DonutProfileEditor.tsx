import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { FORMAT_META } from '../../engine/registry';
import type { ActionId, DonutProfile, DonutSlice, FormatCategory, FormatId } from '../../engine/types';
import { usePreferences } from '../../hooks/usePreferences';
import { DonutWheel } from './DonutWheel';

interface DonutProfileEditorProps {
  onClose: () => void;
}

const PROFILE_CATS: (FormatCategory | 'universal')[] = [
  'image',
  'pdf',
  'media',
  'data',
  'document',
  'subtitle',
  'archive',
  'geospatial',
  'universal',
];

const ACTIONS: { id: ActionId; label: string }[] = [
  { id: 'crop', label: 'Crop Before Convert' },
  { id: 'compress', label: 'Compress' },
  { id: 'resize', label: 'Resize (800px)' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'pdf-merge', label: 'PDF Merge' },
  { id: 'pdf-split', label: 'PDF Split' },
  { id: 'pdf-rotate', label: 'PDF Rotate 90°' },
  { id: 'archive-zip', label: 'Pack to ZIP' },
  { id: 'archive-extract', label: 'Extract Archive' },
  { id: 'to-base64', label: 'To Base64' },
  { id: 'hash-file', label: 'File Hashes' },
  { id: 'inspect-hex', label: 'Hex Inspect' },
  { id: 'aes-encrypt', label: 'AES-256 Encrypt' },
];

export function DonutProfileEditor({ onClose }: DonutProfileEditorProps) {
  const { prefs, updateDonutProfile, resetDonutProfile } = usePreferences();
  const [cat, setCat] = useState<FormatCategory | 'universal'>('image');
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [hovered, setHovered] = useState<string | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const [newMode, setNewMode] = useState<'format' | 'action'>('format');
  const [newFormat, setNewFormat] = useState<FormatId>('webp');
  const [newAction, setNewAction] = useState<ActionId>('compress');
  const [newLabel, setNewLabel] = useState('');
  const [newSublabel, setNewSublabel] = useState('');

  const profile: DonutProfile = prefs.donutProfiles[cat];
  const list = side === 'front' ? profile.front : profile.back;

  const setList = (nextList: DonutSlice[]) => {
    updateDonutProfile(cat, {
      ...profile,
      [side]: nextList,
    });
  };

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= list.length) return;
    const copy = [...list];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    setList(copy);
  };

  const addSlice = () => {
    if (list.length >= 10) return;
    const label =
      newLabel.trim() ||
      (newMode === 'format'
        ? FORMAT_META[newFormat].label
        : ACTIONS.find((a) => a.id === newAction)?.label || newAction);
    const slice: DonutSlice = {
      id: `custom-${Date.now()}`,
      label,
      sublabel: newSublabel.trim() || undefined,
      ...(newMode === 'format' ? { targetFormat: newFormat } : { action: newAction }),
    };
    setList([...list, slice]);
    setNewLabel('');
    setNewSublabel('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="lg-surface-strong rounded-[24px] w-full max-w-4xl p-5 flex flex-col gap-4 my-auto">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-base">Donut Toolbar Editor</h2>
            <p className="text-xs text-[var(--ink-3)]">
              Arrange slices by drag &amp; drop for each file category (Front = primary formats, Back = tools &amp; secondary formats).
            </p>
          </div>
          <button type="button" onClick={onClose} className="nb-btn p-1.5" aria-label="Close editor">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {PROFILE_CATS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`nb-btn text-xs py-1 px-2.5 capitalize ${cat === c ? 'nb-btn-primary' : ''}`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[340px_1fr] gap-5 items-start">
          {/* Live Donut Preview */}
          <div className="flex flex-col items-center gap-3 bg-[var(--paper)] border border-[var(--line)] rounded-xl p-4">
            <DonutWheel
              profile={profile}
              side={side}
              hoveredSliceId={hovered}
              progress={null}
              statusLabel={cat.toUpperCase()}
              subStatus={side === 'front' ? 'Front Side' : 'Back Side'}
              onHoverSlice={setHovered}
              onSelectSlice={() => {}}
              onFlip={() => setSide((s) => (s === 'front' ? 'back' : 'front'))}
            />
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={() => setSide('front')}
                className={`nb-btn text-xs py-1 ${side === 'front' ? 'nb-btn-primary' : ''}`}
              >
                Front ({profile.front.length})
              </button>
              <button
                type="button"
                onClick={() => setSide('back')}
                className={`nb-btn text-xs py-1 ${side === 'back' ? 'nb-btn-primary' : ''}`}
              >
                Back ({profile.back.length})
              </button>
              <button
                type="button"
                onClick={() => resetDonutProfile(cat)}
                className="nb-btn text-xs py-1"
                title="Reset category slices to defaults"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Slice list + Add form */}
          <div className="flex flex-col gap-3">
            <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
              {list.map((slice, idx) => (
                <div
                  key={slice.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx !== null && dragIdx !== idx) moveItem(dragIdx, idx);
                    setDragIdx(null);
                  }}
                  onMouseEnter={() => setHovered(slice.id)}
                  onMouseLeave={() => setHovered(null)}
                  className="nb-card-flat px-3 py-2 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing bg-[var(--paper)]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="nb-badge">{idx + 1}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{slice.label}</div>
                      <div className="text-[11px] text-[var(--ink-3)] truncate">
                        {slice.targetFormat ? `Format: ${slice.targetFormat.toUpperCase()}` : `Action: ${slice.action}`}
                        {slice.sublabel ? ` · ${slice.sublabel}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveItem(idx, idx - 1)}
                      className="nb-btn p-1"
                      aria-label="Move slice up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === list.length - 1}
                      onClick={() => moveItem(idx, idx + 1)}
                      className="nb-btn p-1"
                      aria-label="Move slice down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={list.length <= 2}
                      onClick={() => setList(list.filter((_, i) => i !== idx))}
                      className="nb-btn p-1 text-[var(--danger)]"
                      aria-label="Delete slice"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Slice */}
            <div className="nb-card-flat p-3 bg-[var(--paper)] space-y-2.5">
              <div className="text-xs font-semibold">Add slice to {side} side</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  id="donut-new-mode"
                  name="donutNewMode"
                  aria-label="Slice type"
                  value={newMode}
                  onChange={(e) => setNewMode(e.target.value as 'format' | 'action')}
                  className="nb-select text-xs"
                >
                  <option value="format">Target Format</option>
                  <option value="action">Tool Action</option>
                </select>

                {newMode === 'format' ? (
                  <select
                    id="donut-new-format"
                    name="donutNewFormat"
                    aria-label="Target format"
                    value={newFormat}
                    onChange={(e) => setNewFormat(e.target.value as FormatId)}
                    className="nb-select text-xs"
                  >
                    {(Object.keys(FORMAT_META) as FormatId[]).map((fid) => (
                      <option key={fid} value={fid}>
                        {FORMAT_META[fid].label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    id="donut-new-action"
                    name="donutNewAction"
                    aria-label="Tool action"
                    value={newAction}
                    onChange={(e) => setNewAction(e.target.value as ActionId)}
                    className="nb-select text-xs"
                  >
                    {ACTIONS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                )}

                <input
                  id="donut-new-label"
                  name="donutNewLabel"
                  type="text"
                  aria-label="Slice label"
                  placeholder="Label (optional)"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  className="nb-input text-xs"
                />
                <input
                  id="donut-new-sublabel"
                  name="donutNewSublabel"
                  type="text"
                  aria-label="Slice sublabel"
                  placeholder="Sublabel (optional)"
                  value={newSublabel}
                  onChange={(e) => setNewSublabel(e.target.value)}
                  className="nb-input text-xs"
                />
              </div>
              <button
                type="button"
                disabled={list.length >= 10}
                onClick={addSlice}
                className="nb-btn nb-btn-primary text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Slice</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
