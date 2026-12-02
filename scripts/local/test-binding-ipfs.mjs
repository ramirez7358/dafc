// Invoked by test-binding.mjs after revision 1 enters Publication.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { createServer } from 'vite';
import { installPinataFixture } from './pinata-fixture.mjs';
import { accounts } from './common.mjs';

export async function verifyIpfsPublication({ output, freePort, manifest, digest, cid, advance, revision, client }) {
  process.env.VITE_DAFC_MANIFEST ??= 'localhost'; // Anvil fixture; the app defaults to Sepolia.
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const vite = await createServer({
    configFile: false, appType: 'custom', root: 'apps/web', server: { host: '127.0.0.1', port, strictPort: true },
    plugins: [{
      name: 'test-binding-publication',
      async configureServer(server) {
        const { pinataPublication } = await server.ssrLoadModule('/server/pinata.ts');
        pinataPublication('test-jwt').configureServer(server);
      },
    }],
    resolve: { alias: [{ find: '../../../../deployments/localhost.json', replacement: join(output, 'localhost.json') }] },
  });
  const pinata = installPinataFixture();
  try {
    const { bindingMarkdown, bindingPublicationMessage, bindingPublishPath, bindingContentPath, verifyBindingBytes } =
      await vite.ssrLoadModule('/src/features/binding/bindingContent.ts');
    const { markdownSheet, publicationMessage, publicationWindow, pinataPath } =
      await vite.ssrLoadModule('/src/features/voting/markdown.ts');
    await vite.listen();
    const markdown = '# Cancha\r\n';
    const expected = 'bafkreihujfsg4smxn3l7op75jeksy73sairrmmkjae6bsqirf2sksvuxqq';
    const fixture = await bindingMarkdown(markdown);
    assert.equal(fixture.digest, digest);
    assert.equal(fixture.reference, cid);
    assert.equal(fixture.cid, expected);
    await assert.rejects(verifyBindingBytes(fixture.bytes, digest, 'bafybeihujfsg4smxn3l7op75jeksy73sairrmmkjae6bsqirf2sksvuxqq'), /canónico/);
    await assert.rejects(verifyBindingBytes(new TextEncoder().encode('# Cancha\n'), digest, fixture.cid), /SHA-256/);
    assert.equal((await bindingMarkdown('á'.repeat(8192))).bytes.length, 16384);
    const module = manifest.contracts.ClubBindingProposals.address;
    async function signed({ text = markdown, account = accounts.vocal, deployment = manifest.deploymentBlockHash,
      id = '1', issuedAt = Date.now() } = {}) {
      const nonce = randomUUID();
      const { digest } = await bindingMarkdown(text);
      const message = bindingPublicationMessage(origin, deployment, module, id, digest, issuedAt + publicationWindow, nonce);
      return { markdown: text, nonce, signature: await account.signMessage({ message }), issuedAt, revision: id };
    }
    async function post(body, status, requestOrigin = origin, path = bindingPublishPath) {
      const res = await fetch(origin + path, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Origin: requestOrigin }, body: JSON.stringify(body),
      });
      const data = await res.json();
      assert.equal(res.status, status, JSON.stringify(data));
      return data;
    }
    const get = () => fetch(origin + bindingContentPath + digest);
    await post(await signed(), 403, 'http://localhost');
    await post(await signed({ account: accounts.socioA }), 403);
    await post(await signed({ deployment: '0x' + '00'.repeat(32) }), 403);
    await post(await signed({ issuedAt: Date.now() - publicationWindow }), 400);
    await post(await signed({ id: '2' }), 409);
    await post(await signed({ text: '# Cancha\n' }), 409);
    await post({ ...await signed(), markdown: 'á'.repeat(8193) }, 400);
    pinata.available = false;
    const failed = await signed();
    await post(failed, 502);
    assert.equal((await get()).status, 502);
    await post(failed, 409);

    pinata.available = true;
    pinata.wrongCid = true;
    await post(await signed(), 502);
    pinata.wrongCid = false;
    pinata.altered = true;
    await post(await signed(), 502);
    assert.equal((await get()).status, 502);
    pinata.altered = false;
    const authorized = await signed();
    assert.deepEqual(await post(authorized, 201), { cid: fixture.cid, digest, reference: cid });
    await post(authorized, 409);
    await post(await signed(), 201);
    const response = await get();
    assert.equal(response.status, 200);
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), fixture.bytes);
    const snapshot = await client.request({ method: 'evm_snapshot' });
    await advance((await revision(1n)).councilClosesAt + 604800n);
    await client.request({ method: 'evm_mine' });
    await post(await signed(), 409);
    assert(await client.request({ method: 'evm_revert', params: [snapshot] }));
    const issuedAt = Date.now();
    const nonce = randomUUID();
    const message = publicationMessage(origin, manifest.deploymentBlockHash, markdownSheet(markdown).hash, issuedAt, nonce);
    const signature = await accounts.vocal.signMessage({ message });
    assert.deepEqual(await post({ markdown, issuedAt, nonce, signature }, 201, origin, pinataPath), { cid: fixture.cid });
    console.log(`Pinata fixture: ${fixture.cid}; ${fixture.bytes.length} bytes recuperados y verificados.`);
  } finally {
    pinata.restore();
    await vite.close();
  }
}
