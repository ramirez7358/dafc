// Advances time only in a runner-owned ephemeral Anvil. Never a presentation RPC.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { keccak256, parseEventLogs } from 'viem';
import { load, root, client, send, govern, read, save, outputDir, transactions } from './common.mjs';
assert.equal(process.env.DAFC_RESPONSES_ISOLATED, '1', 'Use responses:test or web:test (isolated Anvil only)');
const m = await load(); assert.equal(m.status, 'ready');
const catalog = JSON.parse(await readFile(`${root}deployments/content/proposals/demo-index.json`, 'utf8'));
const context = { chainId: String(m.chainId), governance: m.contracts.ClubGovernance.address, voting: m.contracts.ClubVoting.address,
  deploymentBlock: m.deploymentBlock, deploymentBlockHash: m.deploymentBlockHash };
const directory = `responses/published/${m.deploymentBlockHash.slice(2)}/${(await client.getBlock()).hash.slice(2, 18)}`;
await mkdir(`${root}deployments/content/${directory}`, { recursive: true });
const consultations = [];
for (const [i, name] of ['equipment-v1', 'calendar-v1', 'equipment-v2'].entries()) {
  if (i) { await client.request({ method: 'evm_increaseTime', params: [86400] }); await client.request({ method: 'evm_mine' }); }
  const copy = catalog[name];
  await govern(m, 'proposeOpenConsultation', [copy.title, copy.uri, copy.hash, 3], i === 0);
  const id = await read(m, 'ClubVoting', 'nextConsultationId') - 1n;
  const sheet = JSON.parse(await readFile(`${root}deployments/content/${copy.path}`, 'utf8'));
  consultations.push({ id, copy, sheet });
  if (i < 2) for (const [role, choice] of [['presidente', i === 0 ? 1 : 2], ['tesorero', i === 0 ? 1 : 2], ['socioA', 3]]) await send(m, 'ClubVoting', 'vote', [id, choice], role);
}
const last = await read(m, 'ClubVoting', 'getConsultation', [consultations[2].id]);
await client.request({ method: 'evm_setNextBlockTimestamp', params: [Number(last.closesAt)] });
await client.request({ method: 'evm_mine' });
const copies = [];
const recordings = [];
async function response(index, decision, previousResponseId, operations = []) {
  const { id, copy, sheet } = consultations[index];
  const orientation = ['favorable', 'unfavorable', 'no-quorum'][index];
  const position = index === 0 ? 'accompanies' : index === 1 ? 'departs' : 'no-conclusion';
  const reviewAt = decision === 'defer' ? (await client.getBlock()).timestamp + 7n * 86400n : 0n;
  const content = { schemaVersion: 1, consultation: { context, id: String(id), contentHash: copy.hash },
    proposal: { proposalId: sheet.proposalId, version: sheet.version }, decision,
    rationale: index === 0 ? 'Se acepta estudiar el equipamiento por el cauce presupuestario habitual.' : index === 1 ? 'Se prioriza una referencia genérica de horarios pese a la orientación desfavorable.' : 'No hubo orientación concluyente por falta de quórum; se revisará la participación.',
    orientation, position, departureReason: position === 'departs' ? 'El calendario público facilitará la coordinación comunitaria; no requiere gasto.' : null,
    conflicts: 'Sin conflictos declarados; declaración organizativa sin certificación.', reviewAt: String(reviewAt), previousResponseId: String(previousResponseId), operations };
  const bytes = `${JSON.stringify(content, null, 2)}\n`; const hash = keccak256(new TextEncoder().encode(bytes));
  const path = `${directory}/consultation-${id}-previous-${previousResponseId}-${hash.slice(2, 18)}.json`;
  try { await writeFile(`${root}deployments/content/${path}`, bytes, { flag: 'wx' }); }
  catch (e) { if (e.code !== 'EEXIST' || await readFile(`${root}deployments/content/${path}`, 'utf8') !== bytes) throw e; }
  const uri = `https://127.0.0.1:${process.env.DAFC_CONTENT_PORT ?? '19443'}/${path}`; assert(new TextEncoder().encode(uri).length <= 256);
  const before = await custody();
  const receipt = await govern(m, 'proposeCouncilResponse', [id, copy.hash, ['', 'accept', 'reject', 'defer'].indexOf(decision), uri, hash, reviewAt, previousResponseId], true);
  const emitted = parseEventLogs({ abi: m.contracts.ClubGovernance.abi, logs: receipt.logs, eventName: 'CouncilResponseRecorded' });
  assert.equal(emitted.length, 1);
  recordings.push({ ...emitted[0].args, transactionHash: receipt.transactionHash, blockNumber: receipt.blockNumber, gasUsed: receipt.gasUsed });
  assert.deepEqual(await custody(), before, 'Responses must not modify custody, voting or permissions');
  copies.push({ path, uri, hash, content });
}
async function custody() {
  return Promise.all([
    read(m, 'MockToken', 'balanceOf', [m.contracts.ClubTreasury.address]), read(m, 'ClubTreasury', 'accountedFunds'), read(m, 'ClubTreasury', 'totalReserved'),
    read(m, 'MockToken', 'balanceOf', [m.contracts.CommunityProjects.address]), read(m, 'CommunityProjects', 'totalObligations'),
    read(m, 'ClubGovernance', 'councilVersion'), read(m, 'ClubGovernance', 'threshold'), read(m, 'ClubTreasury', 'isDelegate', [m.accounts.tesorero, m.categories.Cancha]),
    ...consultations.map(c => read(m, 'ClubVoting', 'getConsultation', [c.id])),
  ]);
}
await response(0, 'accept', 0);
const allocated = await govern(m, 'proposeAllocateBudget', [m.categories.Equipamiento, 120000000n]);
const operationId = parseEventLogs({ abi: m.contracts.ClubGovernance.abi, logs: allocated.logs, eventName: 'OperationExecuted' })[0].args.id;
const p = await read(m, 'ClubGovernance', 'treasuryParameters', [operationId]);
const parameters = Object.fromEntries(['module', 'token', 'category', 'destination', 'amount'].map((key, i) => [key, String(p[i])]));
await response(0, 'accept', 1, [{ context, governance: context.governance, operationId, action: 6, parameters }]);
await response(1, 'accept', 0);
await response(2, 'defer', 0);
for (const [i, expected] of [2, 3, 4].entries()) assert.equal(await read(m, 'ClubGovernance', 'latestResponseId', [consultations[i].id]), BigInt(expected));
const records = [];
for (let id = 1n; id < await read(m, 'ClubGovernance', 'nextResponseId'); id++) records.push({ id, ...await read(m, 'ClubGovernance', 'getCouncilResponse', [id]) });
const receipts = await Promise.all(transactions.map(async tx => ({ ...tx, gasUsed: (await client.getTransactionReceipt({ hash: tx.hash })).gasUsed })));
const completed = await client.getBlock();
await save(`${outputDir}/responses-report.json`, { completedBlock: completed.number, completedBlockHash: completed.hash, timestamp: completed.timestamp, schemaVersion: m.schemaVersion, context, consultations, copies, records, recordings, operationId, receipts, finalCustody: await custody() });
await save(`${root}deployments/content/responses/demo-index.json`, copies.map(({ path, uri, hash }) => ({ path, uri, hash })));
console.log(`Responses demo OK: ${consultations.length} consultations, ${records.length} institutional records, real budget operation ${operationId}`);
