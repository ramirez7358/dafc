// Own ephemeral Anvil and private output directory; never alter existing exports.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, copyFile, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
const root = new URL('../../', import.meta.url);
const outputDir = await mkdtemp(join(tmpdir(), 'dafc-voting-'));
const children = [];
async function run(script, rpc) {
  const child = spawn(process.execPath, [`scripts/local/${script}.mjs`], {
    cwd: root, stdio: 'inherit', env: { ...process.env, DAFC_RPC_URL: rpc, DAFC_OUTPUT_DIR: outputDir, DAFC_VOTING_ISOLATED: '1' },
  });
  children.push(child);
  const [code] = await once(child, 'exit');
  assert.equal(code, 0, script);
}
let cleanupPromise;
async function cleanup() {
  return cleanupPromise ??= (async () => {
    for (const child of children.reverse()) if (child.exitCode === null) {
      child.kill('SIGTERM');
      await Promise.race([once(child, 'exit'), delay(3000)]);
      if (child.exitCode === null) child.kill('SIGKILL');
    }
    await rm(outputDir, { recursive: true, force: true });
  })();
}
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => void cleanup().finally(() => process.exit(130)));
try {
  const server = createServer(); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const { port } = server.address(); await new Promise(resolve => server.close(resolve));
  const anvil = spawn('anvil', ['--host', '127.0.0.1', '--port', String(port), '--chain-id', '31337', '--silent'], { stdio: 'ignore' });
  children.push(anvil);
  const rpc = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let i = 0; i < 100 && anvil.exitCode === null; i++) {
    try { const res = await fetch(rpc, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }) });
      ready = (await res.json()).result === '0x7a69'; if (ready) break;
    } catch {}
    await delay(100);
  }
  assert(ready, 'Our isolated Anvil failed to start');
  for (const script of ['deploy', 'seed', 'export', 'voting-demo', 'export']) await run(script, rpc);
  const manifestPath = join(outputDir, 'localhost.json');
  const original = await readFile(manifestPath, 'utf8');
  for (const [field, value, pattern] of [
    ['schemaVersion', 1, /Stale schema/],
    ['codeHash', '0x00', /Stale code: ClubVoting/],
    ['buildHash', '0x00', /Stale build: ClubVoting/],
    ['abi', [], /Stale ABI: ClubVoting/],
  ]) {
    const modified = JSON.parse(original);
    if (field === 'schemaVersion') modified[field] = value;
    else modified.contracts.ClubVoting[field] = value;
    await writeFile(manifestPath, JSON.stringify(modified));
    const result = spawnSync(process.execPath, ['scripts/local/export.mjs'], { cwd: root,
      env: { ...process.env, DAFC_RPC_URL: rpc, DAFC_OUTPUT_DIR: outputDir, DAFC_VOTING_ISOLATED: '1' }, encoding: 'utf8', timeout: 15_000 });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, pattern);
  }
  await writeFile(manifestPath, original);
  console.log('Voting export guards OK: obsolete schema, code, build and ABI rejected.');
  // Evidence records a finished ephemeral chain; never overwrite phase-5 artifacts.
  await mkdir(new URL('docs/evidencia/cuotas/votacion/', root), { recursive: true });
  for (const name of ['localhost.json', 'demo-report.json', 'voting-report.json']) {
    await copyFile(join(outputDir, name), new URL(`docs/evidencia/cuotas/votacion/${name}`, root));
  }
} finally { await cleanup(); }
