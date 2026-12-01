// Own isolated processes only. Never reset or transact against an existing Anvil.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, writeFile, copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { createPublicClient, http } from 'viem';
process.env.DAFC_CONTENT_PORT ??= '29443';
const root = new URL('../../', import.meta.url);
const activityUiOnly = process.argv.includes('--activity-ui-only');
if (activityUiOnly) process.argv.push('--activity-only');
const paths = ['deployments/localhost.json', 'deployments/demo-report.json'];
const responseReport = new URL('deployments/responses-report.json', root);
const responseReportBackup = await readFile(responseReport).catch(e => { if (e.code !== 'ENOENT') throw e; return null; });
const backups = await Promise.all(paths.map(p => readFile(new URL(p, root))));
const indexPath = new URL('deployments/content/proposals/demo-index.json', root);
const indexBackup = await readFile(indexPath).catch(e => { if (e.code !== 'ENOENT') throw e; return null; });
const bindingOnly = process.argv.includes('--binding-only');
const dashboardOnly = process.argv.includes('--dashboard-only');
const soulboundOnly = process.argv.includes('--soulbound-only');
const membersUiOnly = soulboundOnly || process.argv.includes('--members-ui-only');
const networkOnly = process.argv.includes('--network-only');
const membersOnly = networkOnly || membersUiOnly || process.argv.includes('--members-redesign-only');
const decisionsOnly = process.argv.includes('--decisions-only');
const verifyBinding = bindingOnly || process.argv.length === 2;
const evidencePath = process.env.DAFC_WEB_EVIDENCE ?? (soulboundOnly || dashboardOnly ? 'docs/evidencia/carnets/confirmacion/' : membersOnly ? 'docs/evidencia/ui/socios-redisenados/' : decisionsOnly ? 'docs/evidencia/ui/decisiones/' : bindingOnly ? 'docs/evidencia/vinculantes/web/' : `docs/evidencia/cuotas/dashboard/${process.argv.includes('--remaining') ? 'restantes/' : process.argv.includes('--activity-only') ? 'revision-final/' : process.argv.includes('--details-only') ? 'detalles-finales/' : ''}`);
const evidence = new URL(evidencePath, root);
const responseIndex = new URL('deployments/content/responses/demo-index.json', root);
const responseBackup = await readFile(responseIndex).catch(e => { if (e.code !== 'ENOENT') throw e; return null; });
await mkdir(bindingOnly ? evidence : new URL('regresion/', evidence), { recursive: true });
const privateDir = await mkdtemp(join(tmpdir(), 'dafc-browser-'));
const children = [];
let cleanupPromise;
function cleanup() { return cleanupPromise ??= stopAndRestore(); }
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { void cleanup().finally(() => process.exit(130)); });
function start(cmd, args, env = {}, silent = false) {
  const child = spawn(cmd, args, { cwd: root, env: { ...process.env, ...env }, stdio: silent ? 'ignore' : 'inherit' });
  children.push(child); return child;
}
async function run(cmd, args, env) {
  const child = start(cmd, args, env);
  const [code] = await once(child, 'exit');
  if (code !== 0) throw Error(`${cmd} ${args.join(' ')}: exit ${code}`);
}
const rpc = 'http://127.0.0.1:18545';
const chainId = networkOnly ? 42069 : 31337;
const webNetwork = {
  VITE_CHAIN_ID: String(chainId),
  VITE_RPC_URL: networkOnly ? 'http://localhost:18545/' : rpc,
  VITE_CHAIN_NAME: networkOnly ? 'Red de prueba DAFC' : '',
};
try {
  try { await fetch(rpc); throw Error('Port 18545 occupied; refusing to touch that instance'); }
  catch (e) { if (!e.cause) throw e; }
  try { await fetch('http://127.0.0.1:15173'); throw Error('Port 15173 occupied; refusing to use another Vite'); }
  catch (e) { if (!e.cause) throw e; }
  try { await fetch(`https://127.0.0.1:${process.env.DAFC_CONTENT_PORT}`); throw Error(`Content port ${process.env.DAFC_CONTENT_PORT} occupied`); }
  catch (e) { if (e.cause?.code !== 'ECONNREFUSED') throw e; }
  const anvil = start('anvil', ['--host', '127.0.0.1', '--port', '18545', '--chain-id', String(chainId), '--timestamp', '1793491200', '--silent'], {}, true);
  const client = createPublicClient({ transport: http(rpc, { retryCount: 0 }) });
  let ready = false;
  for (let i = 0; i < 100 && anvil.exitCode === null; i++) {
    try { ready = await client.getChainId() === chainId; if (ready) break; } catch {}
    await delay(100);
  }
  if (!ready) throw Error('Isolated Anvil failed to start');
  await run('npm', ['run', 'demo:local'], { DAFC_RPC_URL: rpc, DAFC_CHAIN_ID: String(chainId) });
  const cleanBase = await client.request({ method: 'evm_snapshot' });
  if (!bindingOnly && !decisionsOnly && !membersOnly && !dashboardOnly) {
    await run('npm', ['run', 'demo:proposals'], { DAFC_RPC_URL: rpc });
    await copyFile(indexPath, new URL('demo-index.json', evidence));
    await run(process.execPath, ['scripts/local/responses-demo.mjs'], { DAFC_RPC_URL: rpc, DAFC_RESPONSES_ISOLATED: '1' });
    await run(process.execPath, ['scripts/local/export.mjs'], { DAFC_RPC_URL: rpc });
    start(process.execPath, ['scripts/local/serve-content.mjs']);
  }
  const fixture = verifyBinding ? ['--import', './scripts/local/pinata-fixture.mjs'] : [];
  const bindingEnv = verifyBinding ? { PINATA_JWT: 'test-jwt', PINATA_GATEWAY: 'https://gateway.pinata.cloud', DAFC_PINATA_FIXTURE: '1' } : {};
  const vite = start(process.execPath, [...fixture, 'node_modules/vite/bin/vite.js', 'apps/web', '--host', '127.0.0.1', '--port', '15173', '--strictPort'], { ...bindingEnv, ...webNetwork, DAFC_PRIVATE_DIR: privateDir }, true);
  ready = false;
  for (let i = 0; i < 100 && vite.exitCode === null; i++) {
    try { if ((await fetch('http://127.0.0.1:15173')).ok) { ready = true; break; } } catch {}
    await delay(100);
  }
  if (!ready) throw Error('Isolated Vite failed to start');
  if (networkOnly) {
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'membership.spec.ts', '--grep', 'red configurada|solicitud privada|sesión de solicitudes'], webNetwork);
  } else if (membersOnly) {
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'membership.spec.ts', ...(soulboundOnly ? ['--grep', 'Carnet'] : []), ...(membersUiOnly ? [] : ['navigation.spec.ts'])]);
    for (const name of (soulboundOnly ? ['soulbound-mobile.png'] : ['membership-desktop.png', 'membership-mobile.png', 'soulbound-mobile.png', 'members-directory-desktop.png', 'members-directory-mobile.png', 'members-overdue.png'])) {
      await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
    }
    if (!membersUiOnly) await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'home.spec.ts']);
  }
  if (dashboardOnly) {
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'dashboard.spec.ts']);
    await copyFile(new URL('apps/web/test-results/completed-flows.png', root), new URL('completed-flows.png', evidence));
  }
  if (decisionsOnly) {
    await client.request({ method: 'evm_revert', params: [cleanBase] });
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'decisions.spec.ts', 'navigation.spec.ts']);
    await copyFile(new URL('apps/web/test-results/decisions-mobile.png', root), new URL('decisions-mobile.png', evidence));
    await copyFile(new URL('apps/web/test-results/decisions-desktop.png', root), new URL('decisions-desktop.png', evidence));
    for (const name of ['decisions-guide-desktop.png', 'decisions-guide-mobile.png', 'decisions-modal.png', 'decisions-active.png']) {
      await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
    }
    // Home exercises real membership/budget changes; run it after navigation,
    // whose assertions expect the initial demo accounts and balances.
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'home.spec.ts']);
  }
  if (verifyBinding) {
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'binding.spec.ts']);
    for (const name of ['binding-executed.png', 'binding-no-quorum.png', 'binding-content-error.png', 'binding-report.json']) {
      await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
    }
    if (!bindingOnly || process.argv.includes('--decisions-regression')) {
      await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'decisions.spec.ts']);
      for (const name of ['decisions-mobile.png', 'decisions-desktop.png', 'decisions-modal.png', 'decisions-active.png']) {
        await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
      }
    }
  }
  if (!bindingOnly && !decisionsOnly && !membersOnly && !dashboardOnly) {
  if (!activityUiOnly) {
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'membership.spec.ts']);
    for (const name of ['membership-desktop.png', 'membership-mobile.png', 'soulbound-mobile.png']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
  }
  if (process.argv.includes('--membership-only')) { console.log('Monthly membership browser tests complete.'); } else {
  if (process.argv.includes('--reads-only') || process.argv.length === 2) {
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'reads.spec.ts'], { DAFC_READS_EVIDENCE: evidencePath, DAFC_READS_BASELINE: process.env.DAFC_READS_BASELINE ?? '' });
    for (const name of ['localhost.json', 'demo-report.json', 'responses-report.json']) await copyFile(new URL(`deployments/${name}`, root), new URL(name, evidence));
  }
  if (!process.argv.includes('--reads-only')) {
  if (!process.argv.some(flag => ['--details-only', '--flows-only', '--home-only', '--navigation-only', '--responses-only', '--proposals-only', '--remaining'].includes(flag))) {
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'activity.spec.ts']);
    for (const name of ['activity-desktop.png', 'activity-mobile.png', 'activity-explorer-desktop.png', 'activity-explorer-mobile.png', 'activity-detail.png', 'activity-detail-mobile.png', 'activity-empty.png', 'activity-error.png', 'council-keyboard.png', 'operator-320.png', 'zoom-200.png', 'touch-390.png', 'interaction-inspection.json', 'accessibility-report.json']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
  }
  if (!process.argv.some(flag => ['--activity-only', '--flows-only', '--home-only', '--navigation-only', '--responses-only', '--proposals-only', '--remaining'].includes(flag))) {
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'details.spec.ts']);
    for (const name of ['campaign-detail.png', 'consultation-list.png', 'consultation-detail-mobile.png', 'operation-invalid.png']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
  }
  if (process.argv.includes('--activity-only')) {
    for (const name of ['localhost.json', 'demo-report.json', 'responses-report.json']) await copyFile(new URL(`deployments/${name}`, root), new URL(name, evidence));
    console.log('UI-E activity/accessibility suite complete.');
  } else if (process.argv.includes('--details-only')) {
    for (const name of ['localhost.json', 'demo-report.json', 'responses-report.json']) await copyFile(new URL(`deployments/${name}`, root), new URL(name, evidence));
    console.log('UI-D details suite complete.');
  } else if (process.argv.includes('--flows-only')) {
    await client.request({ method: 'evm_revert', params: [cleanBase] });
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'flows.spec.ts']);
    for (const name of ['deposit-review.png', 'deposit-mobile.png', 'payment-review.png', 'flows-report.json']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
  } else if (process.argv.includes('--home-only')) {
    await client.request({ method: 'evm_revert', params: [cleanBase] });
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'home.spec.ts']);
    for (const name of ['home-public.png', 'home-personal.png', 'home-mobile.png', 'directory-mobile.png', 'home-snapshot.json']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
  } else if (process.argv.includes('--navigation-only')) {
    await client.request({ method: 'evm_revert', params: [cleanBase] });
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'home.spec.ts']);
    for (const name of ['home-public.png', 'home-personal.png', 'home-mobile.png', 'directory-mobile.png', 'home-snapshot.json']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'navigation.spec.ts']);
    for (const name of ['navigation-desktop.png', 'navigation-mobile.png', 'navigation-320.png', 'navigation-menu.png', 'navigation-public-mobile.png']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
  } else {
  await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'responses.spec.ts'], { DAFC_RESPONSES_EVIDENCE: evidencePath });
  for (const name of ['responses-desktop.png', 'responses-mobile.png', 'responses-deferred.png']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
  for (const name of ['localhost.json', 'demo-report.json', 'responses-report.json']) await copyFile(new URL(`deployments/${name}`, root), new URL(name, evidence));
  await client.request({ method: 'evm_revert', params: [cleanBase] });
  if (!process.argv.includes('--responses-only')) {
  // Voting tests revert their own snapshots; the old stale-instance test resets last.
  await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'proposals.spec.ts'], { DAFC_PROPOSALS_EVIDENCE: `${evidencePath}regresion` });
  for (const name of ['proposal-desktop.png', 'proposal-mobile.png']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(`regresion/${name}`, evidence));
  for (const name of ['localhost.json', 'demo-report.json']) await copyFile(new URL(`deployments/${name}`, root), new URL(`regresion/${name}`, evidence));
  await copyFile(new URL('regresion/ui-report.json', evidence), new URL('regresion/proposals-ui-report.json', evidence));
  if (!process.argv.includes('--proposals-only')) {
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'voting.spec.ts'], { DAFC_VOTING_EVIDENCE: `../../../${evidencePath}regresion` });
    await copyFile(new URL('regresion/ui-report.json', evidence), new URL('regresion/voting-ui-report.json', evidence));
    // Preserve Voting captures before the next Playwright invocation clears test-results.
    for (const name of ['voting-open.png', 'voting-mobile.png', 'voting-closed.png']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(`regresion/${name}`, evidence));
    for (const name of ['localhost.json', 'demo-report.json']) await copyFile(new URL(`deployments/${name}`, root), new URL(`regresion/${name}`, evidence));
    const readyManifest = await readFile(new URL(paths[0], root));
    const schema2 = JSON.parse(readyManifest); schema2.schemaVersion = 2; delete schema2.capabilities;
    const historical = JSON.parse(await readFile(new URL('docs/evidencia/votacion/contrato/localhost.json', root), 'utf8'));
    schema2.contracts.ClubGovernance.abi = historical.contracts.ClubGovernance.abi;
    try {
      await writeFile(new URL(paths[0], root), JSON.stringify(schema2));
      await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'responsesCompatibility.spec.ts']);
    } finally { await writeFile(new URL(paths[0], root), readyManifest); }
    const legacy = JSON.parse(readyManifest); legacy.schemaVersion = 1; delete legacy.contracts.ClubVoting;
    try {
      await writeFile(new URL(paths[0], root), JSON.stringify(legacy));
      await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'legacy.spec.ts']);
    } finally { await writeFile(new URL(paths[0], root), readyManifest); }
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'home.spec.ts']);
    for (const name of ['home-public.png', 'home-personal.png', 'home-mobile.png', 'directory-mobile.png', 'home-snapshot.json']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'navigation.spec.ts']);
    for (const name of ['navigation-desktop.png', 'navigation-mobile.png', 'navigation-320.png', 'navigation-menu.png', 'navigation-public-mobile.png']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
    const beforeFlows = await client.request({ method: 'evm_snapshot' });
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'flows.spec.ts']);
    for (const name of ['deposit-review.png', 'deposit-mobile.png', 'payment-review.png', 'flows-report.json']) await copyFile(new URL(`apps/web/test-results/${name}`, root), new URL(name, evidence));
    await client.request({ method: 'evm_revert', params: [beforeFlows] });
    await run('npm', ['exec', '--workspace', 'apps/web', '--', 'playwright', 'test', 'dashboard.spec.ts']);
  }
  }
  }
  }
 } } } finally { await cleanup(); }
async function stopAndRestore() {
  for (const child of children.reverse()) if (child.exitCode === null) {
    child.kill('SIGTERM');
    await Promise.race([once(child, 'exit'), delay(3000)]);
    if (child.exitCode === null) child.kill('SIGKILL');
  }
  await Promise.all(paths.map((p, i) => writeFile(new URL(p, root), backups[i])));
  await rm(privateDir, { recursive: true, force: true });
  if (responseBackup) await writeFile(responseIndex, responseBackup); else await rm(responseIndex, { force: true });
  if (responseReportBackup) await writeFile(responseReport, responseReportBackup); else await rm(responseReport, { force: true });
  if (indexBackup) await writeFile(indexPath, indexBackup); else await rm(indexPath, { force: true });
  for (const [i, path] of paths.entries()) assert.deepEqual(await readFile(new URL(path, root)), backups[i]);
  console.log('Original deployment artifacts restored byte-for-byte.');
}
