import { useEffect, useState } from 'react';
import { keccak256 } from 'viem';
import { validateMetadata, MAX_CONTENT_BYTES } from '../../features/voting/metadata';
import { validateResponse } from '../../features/voting/response';

export function JsonCopyPreview({ file, response = false }: { file?: File; response?: boolean }) {
  const [preview, setPreview] = useState<{ hash: string; text: string; size: number }>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let active = true;
    setPreview(undefined); setError(''); setLoading(!!file);
    if (file) void (async () => {
      try {
        if (file.size > MAX_CONTENT_BYTES) throw Error('Contenido excede 16 KiB.');
        const bytes = new Uint8Array(await file.arrayBuffer()); const hash = keccak256(bytes);
        const parsed = response ? validateResponse(bytes, hash) : validateMetadata(bytes, undefined, hash);
        if (active) setPreview({ hash, size: bytes.length, text: JSON.stringify(parsed, null, 2) });
      } catch (e) { if (active) setError(e instanceof Error ? e.message : 'JSON inválido.'); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [file, response]);
  if (!file) return null;
  return <div aria-live="polite">{loading && <p>Validando copia local…</p>}{error && <p role="alert">Copia local inválida: {error}</p>}{preview && <details><summary>Vista previa del JSON local validado</summary><p>{preview.size} bytes · keccak256 original: <code>{preview.hash}</code></p><p>Solo estructura local validada; la asociación al contexto y al ancla se verifica antes de proponer. La vista está formateada; se conservan los bytes originales para comprobar integridad. No publica ni aprueba contenido.</p><pre>{preview.text}</pre></details>}</div>;
}
