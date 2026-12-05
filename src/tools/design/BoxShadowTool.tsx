import { useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';

export default function BoxShadowTool() {
  const [x, setX] = useState(6);
  const [y, setY] = useState(6);
  const [blur, setBlur] = useState(0);
  const [spread, setSpread] = useState(0);
  const [color, setColor] = useState('#111111');
  const [inset, setInset] = useState(false);

  const shadowVal = `${inset ? 'inset ' : ''}${x}px ${y}px ${blur}px ${spread}px ${color}`;
  const css = `box-shadow: ${shadowVal};`;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      <div className="nb-card p-8 bg-[var(--paper-2)] flex items-center justify-center min-h-64">
        <div
          style={{ boxShadow: shadowVal }}
          className="w-40 h-40 rounded-lg border-2 border-[var(--ink)] bg-[var(--yellow)] text-[#111111] flex items-center justify-center font-black text-sm"
        >
          Preview Box
        </div>
      </div>

      <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
        {([
          ['Horizontal (X)', x, setX, -40, 40],
          ['Vertical (Y)', y, setY, -40, 40],
          ['Blur Radius', blur, setBlur, 0, 60],
          ['Spread', spread, setSpread, -20, 40],
        ] as const).map(([label, val, setter, min, max]) => (
          <label key={label} className="text-xs font-bold flex flex-col gap-1">
            <span>{label}: {val}px</span>
            <input
              type="range"
              min={min}
              max={max}
              value={val}
              onChange={(e) => setter(Number(e.target.value))}
            />
          </label>
        ))}

        <div className="flex items-center justify-between gap-3">
          <label className="text-xs font-bold flex items-center gap-2">
            <span>Color</span>
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-10 h-8 border-2 border-[var(--ink)] rounded" />
          </label>
          <label className="text-xs font-bold flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={inset} onChange={(e) => setInset(e.target.checked)} />
            <span>Inset</span>
          </label>
        </div>

        <div className="nb-card-flat p-2.5 bg-[var(--paper)] flex items-center justify-between gap-2">
          <code className="font-mono-code text-xs truncate">{css}</code>
          <CopyButton text={css} />
        </div>
      </div>
    </div>
  );
}
