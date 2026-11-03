import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { root } from './common.mjs';

function reject(script, rpc, pattern) {
  const result = spawnSync(process.execPath, [`scripts/local/${script}.mjs`], {
    cwd: root, env: { ...process.env, DAFC_RPC_URL: rpc }, encoding: 'utf8', timeout: 15_000,
  });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, pattern);
}
reject('deploy', 'http://example.com:8545', /Only an HTTP loopback/);
reject('deploy', 'http://127.0.0.1:8545/remote', /Only an HTTP loopback/);
reject('deploy', 'https://localhost:8545', /Only an HTTP loopback/);

// Reserve an available local port, then start and terminate only our own child.
for (const chainId of [1, 31337]) {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  const child = spawn('anvil', ['--host', '127.0.0.1', '--port', String(port), '--chain-id', String(chainId), '--silent'], { stdio: 'ignore' });
  const exited = once(child, 'exit');
  try {
    const rpc = `http://127.0.0.1:${port}`;
    let ready = false;
    for (let attempt = 0; attempt < 50; attempt++) {
      assert.equal(child.exitCode, null, 'Our Anvil failed to start');
      try {
        const response = await fetch(rpc, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }) });
        assert.equal((await response.json()).result, `0x${chainId.toString(16)}`);
        ready = true;
        break;
      } catch {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    assert(ready, 'Our Anvil was not ready in time');
    if (chainId === 1) reject('deploy', rpc, /Only chainId 31337/);
    else reject('export', rpc, /Stale deployment/);
  } finally {
    child.kill('SIGTERM');
    await exited;
  }
}
console.log('Guards OK: external/path/HTTPS RPC, wrong chain and artifacts from reset chain rejected.');
