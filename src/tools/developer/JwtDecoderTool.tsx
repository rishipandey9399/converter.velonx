import { useMemo, useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { decodeJwt } from '../../lib/codecs';

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzQ2MSIsIm5hbWUiOiJWZWxvbngiLCJpYXQiOjE3MzAwMDAwMDAsImV4cCI6MTk5OTk5OTk5OX0.signature_placeholder';

export default function JwtDecoderTool() {
  const [token, setToken] = useState(SAMPLE_JWT);

  const decoded = useMemo(() => {
    if (!token.trim()) return { ok: false as const, error: '' };
    try {
      return { ok: true as const, data: decodeJwt(token) };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : 'Invalid JWT' };
    }
  }, [token]);

  return (
    <div className="space-y-4">
      <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
        <div className="text-xs font-extrabold uppercase">JWT Token</div>
        <textarea rows={4} value={token} onChange={(e) => setToken(e.target.value)} className="nb-textarea w-full font-mono-code text-xs" />
      </div>

      {!decoded.ok && decoded.error && (
        <div className="nb-card-flat p-3 bg-[var(--danger-soft)] text-xs font-bold text-[var(--danger)]">{decoded.error}</div>
      )}

      {decoded.ok && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase">Header</span>
              <CopyButton text={JSON.stringify(decoded.data.header, null, 2)} />
            </div>
            <pre className="nb-card-flat p-3 bg-[var(--paper)] font-mono-code text-xs overflow-auto">
              {JSON.stringify(decoded.data.header, null, 2)}
            </pre>
          </div>

          <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold uppercase">Payload</span>
                {decoded.data.expired !== undefined && (
                  <span className={`nb-badge ${decoded.data.expired ? 'bg-[var(--coral)]' : 'bg-[var(--acid)]'} text-[#111111]`}>
                    {decoded.data.expired ? 'Expired' : 'Active'}
                  </span>
                )}
              </div>
              <CopyButton text={JSON.stringify(decoded.data.payload, null, 2)} />
            </div>
            <pre className="nb-card-flat p-3 bg-[var(--paper)] font-mono-code text-xs overflow-auto">
              {JSON.stringify(decoded.data.payload, null, 2)}
            </pre>
            {decoded.data.expiresAt && (
              <div className="text-xs text-[var(--ink-3)]">Expires: {decoded.data.expiresAt}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
