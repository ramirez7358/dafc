// Own ephemeral Anvil, independent output, exact restoration of editorial indexes.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, copyFile, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { keccak256, toBytes } from 'viem';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
const root = new URL('../../', import.meta.url);
const outputDir = await mkdtemp(join(tmpdir(), 'dafc-responses-'));
const indexes = ['proposals', 'responses'].map(n => new URL(`deployments/content/${n}/demo-index.json`, root));
const backups = await Promise.all(indexes.map(p => readFile(p).catch(e => { if (e.code !== 'ENOENT') throw e; return null; })));
const evidence = new URL('docs/evidencia/propuestas/respuestas/contrato/', root);
await mkdir(evidence, { recursive: true });
const children = [];
async function run(script, rpc) {
  const child = spawn(process.execPath, [`scripts/local/${script}.mjs`], { cwd: root, stdio: 'inherit',
    env: { ...process.env, DAFC_RPC_URL: rpc, DAFC_OUTPUT_DIR: outputDir, DAFC_RESPONSES_ISOLATED: '1' } });
  children.push(child); const [code] = await once(child, 'exit'); assert.equal(code, 0, script);
}
let cleanupPromise;
function cleanup() { return cleanupPromise ??= (async () => {
  for (const child of children.reverse()) if (child.exitCode === null) {
    child.kill('SIGTERM'); await Promise.race([once(child, 'exit'), delay(3000)]);
    if (child.exitCode === null) child.kill('SIGKILL');
  }
  for (const [i, p] of indexes.entries()) { if (backups[i]) await writeFile(p, backups[i]); else await rm(p, { force: true }); }
  await rm(outputDir, { recursive: true, force: true });
})(); }
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => void cleanup().finally(() => process.exit(130)));
try {
  const server = createServer(); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const { port } = server.address(); await new Promise(resolve => server.close(resolve));
  const anvil = spawn('anvil', ['--host', '127.0.0.1', '--port', String(port), '--chain-id', '31337', '--silent'], { stdio: 'ignore' });
  children.push(anvil); const rpc = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let i = 0; i < 100 && anvil.exitCode === null; i++) {
    try { const res = await fetch(rpc, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }) });
      ready = (await res.json()).result === '0x7a69'; if (ready) break;
    } catch {} await delay(100);
  }
  assert(ready, 'Our isolated Anvil failed to start');
  for (const script of ['deploy', 'seed', 'export', 'prepare-proposals', 'responses-demo', 'export']) await run(script, rpc);
  const manifestPath = join(outputDir, 'localhost.json'); const original = await readFile(manifestPath, 'utf8');
  const cases = [
    [m => { m.schemaVersion = 2; }, /Stale schema/],
    [m => { delete m.capabilities; }, /Missing response capability/],
    [m => { m.capabilities.councilResponses.abiHash = '0x00'; }, /Stale response ABI/],
    [m => { m.capabilities.councilResponses.buildHash = '0x00'; }, /Stale response build/],
    [m => { m.contracts.ClubGovernance.codeHash = '0x00'; }, /Stale code: ClubGovernance/],
    [m => { m.contracts.ClubGovernance.abi = []; }, /Stale response ABI/],
    [m => { m.contracts.ClubGovernance.abi = []; m.capabilities.councilResponses.abiHash = keccak256(toBytes('[]')); }, /Stale ABI: ClubGovernance/],
    [m => { m.contracts.ClubGovernance.buildHash = '0x00'; m.capabilities.councilResponses.buildHash = '0x00'; }, /Stale build: ClubGovernance/],
    [m => { m.contracts.ClubTreasury.address = m.contracts.CommunityProjects.address; m.contracts.ClubTreasury.codeHash = m.contracts.CommunityProjects.codeHash; }, /Invalid instance reference/],
  ];
  for (const [change, pattern] of cases) {
    const modified = JSON.parse(original); change(modified); await writeFile(manifestPath, JSON.stringify(modified));
    const result = spawnSync(process.execPath, ['scripts/local/export.mjs'], { cwd: root, env: { ...process.env, DAFC_RPC_URL: rpc, DAFC_OUTPUT_DIR: outputDir }, encoding: 'utf8', timeout: 15000 });
    assert.equal(result.status, 1, result.stdout + result.stderr); assert.match(result.stderr, pattern);
  }
  await writeFile(manifestPath, original);
  for (const name of ['localhost.json', 'demo-report.json', 'responses-report.json']) await copyFile(join(outputDir, name), new URL(name, evidence));
  console.log('Response guards OK: schema/capability/ABI/build/code rejected. Historical artifacts preserved.');
} finally { await cleanup(); }
