// Test-only Pinata upload and gateway. All other traffic reaches its original destination.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const upload = 'https://uploads.pinata.cloud/v3/files';
const gateway = 'https://gateway.pinata.cloud/ipfs/';
const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';

export function installPinataFixture() {
  const fetch = globalThis.fetch;
  const blocks = new Map();
  const fixture = { available: true, wrongCid: false, altered: false, restore: () => { globalThis.fetch = fetch; } };
  globalThis.fetch = async (url, options) => {
    if (url === upload) {
      assert.equal(options.headers.Authorization, 'Bearer test-jwt');
      assert.equal(options.body.get('network'), 'public');
      if (!fixture.available) return new Response(null, { status: 503 });
      const bytes = new Uint8Array(await options.body.get('file').arrayBuffer());
      const binding = options.body.get('file').name === 'propuesta.md';
      assert.equal(options.body.get('cid_version'), binding ? 'v1' : null);
      const digest = createHash('sha256').update(bytes).digest();
      const bits = [...Buffer.concat([Buffer.from('01551220', 'hex'), digest])].map(n => n.toString(2).padStart(8, '0')).join('');
      const cid = 'b' + bits.match(/.{1,5}/g).map(group => alphabet[parseInt(group.padEnd(5, '0'), 2)]).join('');
      if (fixture.wrongCid) return Response.json({ data: { cid: 'bafy-invalid' } });
      blocks.set(cid, bytes);
      return Response.json({ data: { cid } });
    }
    if (typeof url === 'string' && url.startsWith(gateway)) {
      assert.equal(options.headers, undefined);
      const bytes = blocks.get(url.slice(gateway.length));
      return fixture.available && bytes ? new Response(fixture.altered ? 'alterado' : bytes) : new Response(null, { status: 404 });
    }
    return fetch(url, options);
  };
  return fixture;
}

if (process.env.DAFC_PINATA_FIXTURE === '1') installPinataFixture();
