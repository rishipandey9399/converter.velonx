import { useMemo, useState } from 'react';
import { parseCronExpression } from '../../lib/cron';

const PRESETS = [
  { label: 'Every 5m', expr: '*/5 * * * *' },
  { label: 'Hourly', expr: '0 * * * *' },
  { label: 'Daily 9am', expr: '0 9 * * *' },
  { label: 'Weekdays 8:30', expr: '30 8 * * 1-5' },
  { label: 'Monthly 1st', expr: '0 0 1 * *' },
];

export default function CronParserTool() {
  const [expr, setExpr] = useState('*/15 9-17 * * 1-5');
  const parsed = useMemo(() => parseCronExpression(expr, 6), [expr]);

  return (
    <div className="space-y-4">
      <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => setExpr(p.expr)} className="nb-btn text-xs py-1">
              {p.label}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          className="nb-input w-full font-mono-code text-base font-bold"
          placeholder="* * * * *"
        />
      </div>

      {!parsed.valid ? (
        <div className="nb-card-flat p-3 bg-[var(--danger-soft)] text-xs font-bold text-[var(--danger)]">{parsed.error}</div>
      ) : (
        <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
          <div className="font-black text-base">{parsed.summary}</div>
          <div>
            <div className="text-xs font-extrabold uppercase text-[var(--ink-3)] mb-2">Next 6 Scheduled Runs</div>
            <div className="space-y-1.5">
              {parsed.nextRuns.map((d, i) => (
                <div key={i} className="nb-card-flat px-3 py-2 bg-[var(--paper)] font-mono-code text-xs flex justify-between">
                  <span>{d.toLocaleString()}</span>
                  <span className="text-[var(--ink-3)]">{d.toISOString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
