// Exercise schema 5 against a fresh runner-owned chain and temporary exports.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

async function freePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}
const port = await freePort();
const output = await mkdtemp(join(tmpdir(), 'dafc-binding-'));
process.env.DAFC_RPC_URL = `http://127.0.0.1:${port}`;
process.env.DAFC_OUTPUT_DIR = output;
const anvil = spawn('anvil', ['--host', '127.0.0.1', '--port', String(port), '--chain-id', '31337',
  '--timestamp', '1793491200', '--silent'], { stdio: 'ignore' });
let worker;
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  worker?.kill();
  anvil.kill();
});
try {
  const { client, guard, load, read, send, addresses } = await import('./common.mjs');
  let ready = false;
  for (let i = 0; i < 100 && anvil.exitCode === null; i++) {
    try { await guard(); ready = true; break; } catch { await delay(100); }
  }
  assert(ready, 'Runner-owned Anvil did not start');
  async function run(script) {
    assert.equal(anvil.exitCode, null);
    worker = spawn(process.execPath, [new URL(`./${script}.mjs`, import.meta.url).pathname], { stdio: 'inherit' });
    const [status] = await once(worker, 'exit');
    assert.equal(status, 0, script);
  }
  await run('deploy');
  await run('seed');
  const manifest = await load();
  const name = 'ClubBindingProposals';
  const digest = `0x${createHash('sha256').update('# Cancha\r\n').digest('hex')}`;
  assert.equal(digest, '0xf449646e49976ed7f73ffd49152c7f720223163149013c1941112ea4a9569784');
  const cid = `0x01551220${digest.slice(2)}`;
  const payment = { category: manifest.categories.Cancha, recipient: addresses.beneficiario, amount: 1_000_000n };
  const submit = (fn, args, role, error) => send(manifest, name, fn, args, role, error);
  const revision = id => read(manifest, name, 'getRevision', [id]);
  const balance = () => read(manifest, 'MockToken', 'balanceOf', [payment.recipient]);
  const budget = () => read(manifest, 'ClubTreasury', 'remainingBudget', [payment.category]);
  const before = { balance: await balance(), budget: await budget() };

  // Open both ballots together so the same live membership is used in each.
  for (const id of [1n, 2n]) {
    await submit('openCouncil', [0n, digest, payment], 'presidente');
    await submit('voteCouncil', [id, true], 'presidente');
    await submit('voteCouncil', [id, true], 'secretario');
  }
  const advance = timestamp => client.request({ method: 'evm_setNextBlockTimestamp', params: [`0x${timestamp.toString(16)}`] });
  await advance((await revision(2n)).councilClosesAt);
  await client.request({ method: 'evm_mine' });
  for (const id of [1n, 2n]) {
    await submit('closeCouncil', [id]);
    if (id === 1n && process.argv.includes('--ipfs')) {
      const { verifyIpfsPublication } = await import('./test-binding-ipfs.mjs');
      await verifyIpfsPublication({ output, freePort, manifest, digest, cid, advance, revision, client });
    }
    if (id === 1n) await submit('openMembers', [id, `0x01701220${digest.slice(2)}`], 'vocal', 'InvalidReference');
    await submit('openMembers', [id, cid], 'vocal');
    assert.equal(await read(manifest, name, 'contentReference', [id]), cid);
    assert.equal((await revision(id)).quorum, 3n);
    await submit('voteMembers', [id, 1], 'socioA');
  }
  await submit('voteMembers', [1n, 1], 'tesorero');
  await submit('voteMembers', [1n, 3], 'socioB');
  await submit('voteMembers', [2n, 1], 'tesorero');
  await advance((await revision(2n)).membersClosesAt);
  await client.request({ method: 'evm_mine' });
  for (const id of [1n, 2n]) await submit('closeMembers', [id]);
  assert.equal((await revision(1n)).state, 7);
  assert.equal((await revision(2n)).state, 6);
  await submit('execute', [2n], 'aportanteA', 'WrongState');
  await submit('execute', [1n], 'aportanteA');
  await submit('execute', [1n], 'aportanteA', 'WrongState');
  assert.equal(await balance(), before.balance + payment.amount);
  assert.equal(await budget(), before.budget - payment.amount);
  await run('export');
  const report = JSON.parse(await readFile(join(output, 'demo-report.json'), 'utf8'));
  assert.deepEqual(report.bindingProposals.revisions.map(r => [r.state, r.cid]), [[8, cid], [6, cid]]);
  console.log(`Binding fixture ${cid}: executed 1 mock once, second ballot 2 yes / quorum 3.`);
} finally {
  if (anvil.exitCode === null) {
    anvil.kill();
    await once(anvil, 'exit');
  }
  await rm(output, { recursive: true, force: true });
}
