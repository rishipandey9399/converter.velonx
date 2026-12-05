import { useMemo, useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { contrastRatio, parseColorToRgb, rgbToHex, rgbToHsl } from '../../lib/color';

export default function ColorConverterTool() {
  const [fgInput, setFgInput] = useState('#3554f5');
  const [bgInput, setBgInput] = useState('#f4f0e8');

  const fg = useMemo(() => parseColorToRgb(fgInput) ?? { r: 53, g: 84, b: 245 }, [fgInput]);
  const bg = useMemo(() => parseColorToRgb(bgInput) ?? { r: 244, g: 240, b: 232 }, [bgInput]);

  const fgHex = rgbToHex(fg);
  const fgHsl = rgbToHsl(fg);
  const ratio = contrastRatio(fg, bg);

  const formats = [
    { label: 'HEX', value: fgHex },
    { label: 'RGB', value: `rgb(${fg.r}, ${fg.g}, ${fg.b})` },
    { label: 'HSL', value: `hsl(${fgHsl.h}, ${fgHsl.s}%, ${fgHsl.l}%)` },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
          <div className="text-xs font-extrabold uppercase">Foreground Color</div>
          <div className="flex gap-2">
            <input type="color" value={fgHex} onChange={(e) => setFgInput(e.target.value)} className="w-12 h-10 border-2 border-[var(--ink)] rounded cursor-pointer" />
            <input type="text" value={fgInput} onChange={(e) => setFgInput(e.target.value)} className="nb-input flex-1 font-mono-code text-sm" />
          </div>
          <div className="space-y-2">
            {formats.map((f) => (
              <div key={f.label} className="nb-card-flat p-2.5 bg-[var(--paper)] flex items-center justify-between">
                <span className="text-xs font-mono-code"><strong>{f.label}:</strong> {f.value}</span>
                <CopyButton text={f.value} />
              </div>
            ))}
          </div>
        </div>

        <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
          <div className="text-xs font-extrabold uppercase">WCAG Contrast Checker</div>
          <div className="flex gap-2">
            <input type="color" value={rgbToHex(bg)} onChange={(e) => setBgInput(e.target.value)} className="w-12 h-10 border-2 border-[var(--ink)] rounded cursor-pointer" />
            <input type="text" value={bgInput} onChange={(e) => setBgInput(e.target.value)} className="nb-input flex-1 font-mono-code text-sm" />
          </div>
          <div
            style={{ background: rgbToHex(bg), color: fgHex }}
            className="border-2 border-[var(--ink)] rounded-lg p-5 font-black text-lg text-center"
          >
            Sample Contrast Text ({ratio}:1)
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={`nb-badge ${ratio >= 4.5 ? 'bg-[var(--acid)]' : 'bg-[var(--coral)]'} text-[#111111]`}>
              AA Normal (4.5+): {ratio >= 4.5 ? 'PASS' : 'FAIL'}
            </span>
            <span className={`nb-badge ${ratio >= 7 ? 'bg-[var(--acid)]' : 'bg-[var(--yellow)]'} text-[#111111]`}>
              AAA Normal (7.0+): {ratio >= 7 ? 'PASS' : 'FAIL'}
            </span>
            <span className={`nb-badge ${ratio >= 3 ? 'bg-[var(--acid)]' : 'bg-[var(--coral)]'} text-[#111111]`}>
              AA Large (3.0+): {ratio >= 3 ? 'PASS' : 'FAIL'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
