import { useRef, useState } from 'react';
import { toHex } from 'viem';
import { useApp } from '../../app/AppProvider';
import { propose } from '../../lib/capabilities';
import { manifest } from '../../lib/chain';
import { ActionForm, Field, value, type Actions } from '../../lib/ui';
import { downloadMetadata, openingParameters } from './metadata';
import { markdownSheet, markdownTemplate, pinataPath, publicationMessage, validCid } from './markdown';
import { MarkdownSheet } from './ProposalSheet';

export function MarkdownOpening({ send, enabled, busy }: Actions) {
  const context = useApp();
  const [markdown, setMarkdown] = useState(markdownTemplate);
  const [published, setPublished] = useState<{ title: string; uri: string; hash: string }>();
  const [working, setWorking] = useState(false);
  const inFlight = useRef(false);
  const allowed = enabled && !busy && propose(context).allowed;
  async function run(action: () => Promise<void>) {
    if (!allowed || inFlight.current) return;
    inFlight.current = true;
    setWorking(true);
    try { await action(); }
    finally { inFlight.current = false; setWorking(false); }
  }
  return <div className="card">
    <p>{propose(context).reason}</p>
    <ActionForm title="Preparar ficha de consulta" submit={published ? 'Publicada en IPFS' : 'Publicar ficha en IPFS'}
      disabled={!allowed || working || !!published} onSubmit={() => run(async () => {
        const { account, identity } = context;
        const wallet = window.ethereum;
        if (!account || !wallet) throw Error('Conectá una wallet.');
        const { title, hash } = markdownSheet(markdown);
        const issuedAt = Date.now();
        const nonce = crypto.randomUUID();
        const message = publicationMessage(location.origin, manifest.deploymentBlockHash, hash, issuedAt, nonce, manifest.chainId);
        const signature = await wallet.request({ method: 'personal_sign', params: [toHex(message), account] });
        if (!context.isCurrent(identity)) throw Error('La cuenta o red cambió. Volvé a revisar la ficha.');
        const response = await fetch(pinataPath, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ markdown, issuedAt, nonce, signature }), signal: AbortSignal.timeout(25000),
        });
        const result = await response.json();
        if (!response.ok || !validCid(result.cid)) throw Error(result.error || 'Pinata no devolvió un CID válido.');
        setPublished({ title, uri: `ipfs://${result.cid}`, hash });
      })}>
      <label>Ficha en Markdown<textarea rows={12} style={{ width: '100%' }} value={markdown} onChange={e => setMarkdown(e.currentTarget.value)} /></label>
      <details><summary>Vista previa de la ficha</summary><MarkdownSheet text={markdown} /></details>
      <p>La ficha se publica en IPFS público. Usá solo información apta para publicar, sin datos personales ni documentos sensibles.</p>
    </ActionForm>
    {published && <>
      <p role="status">Ficha publicada en <code>{published.uri}</code>.</p>
      <button type="button" className="secondary" disabled={working} onClick={() => setPublished(undefined)}>Editar para publicar otra copia</button>
      <ActionForm title="Proponer la consulta publicada" submit="Proponer consulta" disabled={!allowed || working}
        onSubmit={form => run(async () => {
          const args = openingParameters(published.title, published.uri, published.hash, value(form, 'days'));
          await downloadMetadata(args[1], args[0], args[2]);
          if (!context.isCurrent(context.identity)) throw Error('La cuenta o red cambió. Volvé a revisar la consulta.');
          if (await send('ClubGovernance', 'proposeOpenConsultation', args)) {
            setPublished(undefined);
            setMarkdown(markdownTemplate);
          }
        })}>
        <Field name="days" label="Duración de la votación en días" defaultValue="7" />
        <p>La apertura se aprueba y ejecuta por umbral en Socios y consejo.</p>
      </ActionForm>
    </>}
  </div>;
}
