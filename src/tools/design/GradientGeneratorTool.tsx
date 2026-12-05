import { useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';

export default function GradientGeneratorTool() {
  const [kind, setKind] = useState<'linear' | 'radial'>('linear');
  const [angle, setAngle] = useState(135);
  const [c1, setC1] = useState('#ffd84d');
  const [c2, setC2] = useState('#4d6fff');
  const [c3, setC3] = useState('#ff6b5e');
  const [useThird, setUseThird] = useState(true);

  const stops = useThird ? `${c1}, ${c2}, ${c3}` : `${c1}, ${c2}`;
  const cssValue = kind === 'linear' ? `linear-gradient(${angle}deg, ${stops})` : `radial-gradient(circle, ${stops})`;
  const fullCss = `background: ${cssValue};`;

  return (
    <div className="space-y-4">
      <div
        style={{ background: cssValue }}
        className="nb-card h-48 w-full flex items-end p-4"
      >
        <div className="nb-card-flat px-3 py-1.5 bg-[var(--surface)] font-mono-code text-xs">
          {fullCss}
        </div>
      </div>

      <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button type="button" onClick={() => setKind('linear')} className={`nb-btn text-xs ${kind === 'linear' ? 'nb-btn-primary' : ''}`}>Linear</button>
            <button type="button" onClick={() => setKind('radial')} className={`nb-btn text-xs ${kind === 'radial' ? 'nb-btn-primary' : ''}`}>Radial</button>
          </div>
          <CopyButton text={fullCss} label="Copy CSS" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="text-xs font-bold flex flex-col gap-1">
            <span>Stop 1</span>
            <input type="color" value={c1} onChange={(e) => setC1(e.target.value)} className="w-full h-9 border-2 border-[var(--ink)] rounded" />
          </label>
          <label className="text-xs font-bold flex flex-col gap-1">
            <span>Stop 2</span>
            <input type="color" value={c2} onChange={(e) => setC2(e.target.value)} className="w-full h-9 border-2 border-[var(--ink)] rounded" />
          </label>
          <label className="text-xs font-bold flex flex-col gap-1">
            <span>Stop 3</span>
            <input type="color" value={c3} disabled={!useThird} onChange={(e) => setC3(e.target.value)} className="w-full h-9 border-2 border-[var(--ink)] rounded" />
          </label>
          <label className="text-xs font-bold flex items-center gap-2 pt-5 cursor-pointer">
            <input type="checkbox" checked={useThird} onChange={(e) => setUseThird(e.target.checked)} />
            <span>3rd Stop</span>
          </label>
        </div>

        {kind === 'linear' && (
          <label className="text-xs font-bold flex flex-col gap-1">
            <span>Angle ({angle}°)</span>
            <input type="range" min={0} max={360} value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
          </label>
        )}
      </div>
    </div>
  );
}
