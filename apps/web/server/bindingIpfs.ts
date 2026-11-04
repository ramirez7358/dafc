import { rawCid, readBindingBytes, verifyBindingBytes, type bindingBytes } from '../src/features/binding/bindingContent';

export const pinataUploadUrl = 'https://uploads.pinata.cloud/v3/files';

export function bindingIpfs(jwt?: string, gateway = 'https://gateway.pinata.cloud') {
  const origin = new URL(gateway);
  if (origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
    throw Error('PINATA_GATEWAY debe ser un origen HTTPS.');
  }

  async function get(digest: string) {
    const cid = rawCid(digest);
    const response = await fetch(new URL('/ipfs/' + cid, origin).href, {
      redirect: 'error', signal: AbortSignal.timeout(8000),
    });
    return verifyBindingBytes(await readBindingBytes(response), digest, cid);
  }

  return {
    get,
    async put(content: Awaited<ReturnType<typeof bindingBytes>>) {
      const form = new FormData();
      form.append('file', new Blob([content.bytes], { type: 'text/markdown' }), 'propuesta.md');
      form.append('network', 'public');
      // The current profile yields a single raw block for our Markdown limit.
      // Verify the returned CID rather than trusting the importer.
      form.append('cid_version', 'v1');
      const response = await fetch(pinataUploadUrl, {
        method: 'POST', headers: { Authorization: `Bearer ${jwt}` }, body: form,
        redirect: 'error', signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw Error('Pinata rechazó la subida.');
      const result = JSON.parse(new TextDecoder().decode(await readBindingBytes(response)));
      if (result?.data?.cid !== content.cid) throw Error('Pinata devolvió un CID distinto del aprobado.');
      await get(content.digest);
    },
  };
}
