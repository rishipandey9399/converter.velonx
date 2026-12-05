import { useEffect, useMemo, useState } from 'react';
import { useFileHandoff } from '../../hooks/useFileHandoff';

export default function WordCounterTool() {
  const { consumeHandoff } = useFileHandoff();
  const [text, setText] = useState('Converter runs 100% locally in your browser. Zero uploads, zero tracking, instant conversion.');

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) void h.files[0].text().then(setText);
  }, []);

  const stats = useMemo(() => {
    const words = text.trim() ? text.trim().split(/\s+/) : [];
    const chars = text.length;
    const charsNoSpace = text.replace(/\s/g, '').length;
    const lines = text ? text.split(/\r?\n/).length : 0;
    const sentences = text.trim() ? text.split(/[.!?]+/).filter((s) => s.trim()).length : 0;
    const readingMins = Math.max(1, Math.ceil(words.length / 200));

    const freq = new Map<string, number>();
    for (const w of words) {
      const clean = w.toLowerCase().replace(/[^a-z0-9'-]/g, '');
      if (clean.length < 2) continue;
      freq.set(clean, (freq.get(clean) ?? 0) + 1);
    }
    const topWords = Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    return { words: words.length, chars, charsNoSpace, lines, sentences, readingMins, topWords };
  }, [text]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {[
          ['Words', stats.words],
          ['Characters', stats.chars],
          ['No Spaces', stats.charsNoSpace],
          ['Lines', stats.lines],
          ['Read Time', `${stats.readingMins} min`],
        ].map(([label, val]) => (
          <div key={String(label)} className="nb-card p-3 bg-[var(--surface)]">
            <div className="text-[11px] font-bold uppercase text-[var(--ink-3)]">{label}</div>
            <div className="text-xl font-black mt-0.5">{val}</div>
          </div>
        ))}
      </div>

      <textarea
        rows={10}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste or type text..."
        className="nb-textarea w-full text-sm"
      />

      {stats.topWords.length > 0 && (
        <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
          <div className="text-xs font-extrabold uppercase">Top Word Frequency</div>
          <div className="flex flex-wrap gap-2">
            {stats.topWords.map(([word, count]) => (
              <span key={word} className="nb-badge bg-[var(--paper-2)]">
                {word}: {count}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
