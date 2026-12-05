import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { downloadBlob } from '../../lib/format';

export default function MarkdownPreviewTool() {
  const { consumeHandoff } = useFileHandoff();
  const [md, setMd] = useState('# Converter Markdown\n\n- **100% Local** preview\n- Supports code blocks:\n\n```ts\nconsole.log("offline");\n```\n');
  const [html, setHtml] = useState('');

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) void h.files[0].text().then(setMd);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([import('marked'), import('dompurify')]).then(async ([{ marked }, dompurifyMod]) => {
      const DOMPurify = dompurifyMod.default;
      const raw = await marked.parse(md);
      const parsedDoc = new DOMParser().parseFromString(raw, 'text/html');
      // Strip <script> and inline on* handlers in the inert DOMParser doc so DOMPurify never imports them into the live document (avoids CSP console noise)
      parsedDoc.querySelectorAll('script').forEach((el) => el.remove());
      parsedDoc.querySelectorAll('*').forEach((el) => {
        for (const attr of Array.from(el.attributes)) {
          if (attr.name.toLowerCase().startsWith('on')) el.removeAttribute(attr.name);
        }
      });
      const clean = DOMPurify.sanitize(parsedDoc.body.innerHTML, { USE_PROFILES: { html: true } });
      if (active) setHtml(clean);
    });
    return () => {
      active = false;
    };
  }, [md]);

  return (
    <div className="space-y-4">
      <div className="nb-card p-3 bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase">Markdown ↔ HTML</span>
        <div className="flex gap-2">
          <CopyButton text={html} label="Copy HTML" />
          <button
            type="button"
            onClick={() => downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'document.html')}
            className="nb-btn nb-btn-cat text-xs"
          >
            <Download className="w-3.5 h-3.5" /><span>Export HTML</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <textarea
          id="markdown-input"
          name="markdownInput"
          aria-label="Markdown source"
          rows={16}
          value={md}
          onChange={(e) => setMd(e.target.value)}
          className="nb-textarea font-mono-code text-xs"
        />
        <div
          className="nb-card p-5 bg-[var(--surface)] prose prose-sm max-w-none overflow-auto max-h-[420px] [&_h1]:text-xl [&_h1]:font-black [&_h2]:text-lg [&_h2]:font-bold [&_pre]:bg-[var(--paper-2)] [&_pre]:p-2.5 [&_pre]:rounded [&_ul]:list-disc [&_ul]:pl-5"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </div>
  );
}
