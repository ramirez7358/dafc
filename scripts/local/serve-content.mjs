// Static, public demonstration bytes only; no wallet, secrets or chain authority.
import { createServer } from 'node:https';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { keccak256 } from 'viem';
const port = Number(process.env.DAFC_CONTENT_PORT ?? 19443);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid local content port');
const directory = await mkdtemp(join(tmpdir(), 'dafc-content-'));
let server;
async function cleanup() { server?.close(); await rm(directory, { recursive: true, force: true }); }
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void cleanup().finally(() => process.exit(0)));
try {
  const key = join(directory, 'key.pem'); const cert = join(directory, 'cert.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1'], { stdio: 'ignore' });
  const bytes = await readFile(new URL('../../deployments/content/consultation.json', import.meta.url));
  const copies = new Map([['/consultation.json', bytes]]);
  async function published(path) {
    const url = new URL(`../../deployments/content/${path}/`, import.meta.url);
    let entries;
    try { entries = await readdir(url, { withFileTypes: true }); }
    catch (e) { if (e.code === 'ENOENT') return; throw e; }
    for (const entry of entries) {
      if (!/^[a-zA-Z0-9.-]+$/.test(entry.name)) continue;
      if (entry.isDirectory()) await published(`${path}/${entry.name}`);
      else if (entry.isFile() && entry.name.endsWith('.json')) copies.set(`/${path}/${entry.name}`, await readFile(new URL(entry.name, url)));
    }
  }
  await published('proposals/published');
  await published('responses/published');
  server = createServer({ key: await readFile(key), cert: await readFile(cert) }, (request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Cache-Control', 'no-store');
    const copy = copies.get(request.url);
    if (request.method !== 'GET' || !copy) { response.writeHead(404); response.end(); return; }
    response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': copy.length }); response.end(copy);
  });
  server.on('error', async error => { console.error(error.message); await cleanup(); process.exit(1); });
  server.listen(port, '127.0.0.1', () => {
    for (const [path, copy] of copies) console.log(`Public local copy: https://127.0.0.1:${port}${path}\nkeccak256: ${keccak256(copy)}`);
    console.log('Self-signed development TLS certificate, temporary and never exported. Stop with Ctrl+C.');
  });
} catch (error) { await cleanup(); throw error; }
