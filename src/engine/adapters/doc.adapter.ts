import type { FormatId } from '../types';

function htmlToPlainText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}

function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const inner = Array.from(el.childNodes).map(walk).join('');
    switch (tag) {
      case 'h1': return `# ${inner.trim()}\n\n`;
      case 'h2': return `## ${inner.trim()}\n\n`;
      case 'h3': return `### ${inner.trim()}\n\n`;
      case 'h4': return `#### ${inner.trim()}\n\n`;
      case 'p': return `${inner.trim()}\n\n`;
      case 'br': return '\n';
      case 'strong':
      case 'b': return `**${inner}**`;
      case 'em':
      case 'i': return `*${inner}*`;
      case 'code': return `\`${inner}\``;
      case 'pre': return `\n\`\`\`\n${inner.trim()}\n\`\`\`\n\n`;
      case 'a': return `[${inner}](${el.getAttribute('href') ?? ''})`;
      case 'li': return `- ${inner.trim()}\n`;
      case 'ul':
      case 'ol': return `${inner}\n`;
      case 'blockquote': return `> ${inner.trim()}\n\n`;
      default: return inner;
    }
  };
  return walk(doc.body).replace(/\n{3,}/g, '\n\n').trim();
}

async function loadMammoth() {
  const mod = await import('mammoth');
  return (mod.default && 'convertToHtml' in mod.default ? mod.default : mod) as typeof import('mammoth');
}

export async function convertDocBlob(input: Blob, from: FormatId, to: FormatId): Promise<Blob> {
  if (from === 'docx') {
    const mammoth = await loadMammoth();
    const arrayBuffer = await input.arrayBuffer();
    if (to === 'txt') {
      const res = await mammoth.extractRawText({ arrayBuffer });
      return new Blob([res.value], { type: 'text/plain;charset=utf-8' });
    }
    const res = await mammoth.convertToHtml({ arrayBuffer });
    if (to === 'html') {
      const wrapped = `<!doctype html><html><head><meta charset="utf-8"></head><body>${res.value}</body></html>`;
      return new Blob([wrapped], { type: 'text/html;charset=utf-8' });
    }
    if (to === 'md') {
      return new Blob([htmlToMarkdown(res.value)], { type: 'text/markdown;charset=utf-8' });
    }
  }

  const text = (await input.text()).replace(/^\uFEFF/, '');
  if (from === 'md' && to === 'html') {
    const { marked } = await import('marked');
    const html = await marked.parse(text);
    return new Blob([`<!doctype html><html><head><meta charset="utf-8"></head><body>${html}</body></html>`], {
      type: 'text/html;charset=utf-8',
    });
  }
  if (from === 'md' && to === 'txt') {
    const { marked } = await import('marked');
    const html = await marked.parse(text);
    return new Blob([htmlToPlainText(html)], { type: 'text/plain;charset=utf-8' });
  }
  if (from === 'html' && to === 'md') {
    return new Blob([htmlToMarkdown(text)], { type: 'text/markdown;charset=utf-8' });
  }
  if (from === 'html' && to === 'txt') {
    return new Blob([htmlToPlainText(text)], { type: 'text/plain;charset=utf-8' });
  }
  if (from === 'txt' && to === 'html') {
    const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return new Blob([`<!doctype html><html><head><meta charset="utf-8"></head><body><pre>${esc}</pre></body></html>`], {
      type: 'text/html;charset=utf-8',
    });
  }
  if (from === 'txt' && to === 'md') {
    return new Blob([text], { type: 'text/markdown;charset=utf-8' });
  }

  throw new Error(`Unsupported document conversion ${from} -> ${to}`);
}
