import assert from 'node:assert/strict';
import { decodeEventLog } from 'viem';
import { load, client, save, outputDir } from './common.mjs';

const m = await load();
assert.equal(m.status, 'ready', 'Demo is incomplete; restart Anvil and run demo:local');
const events = [];
for (const [name, contract] of Object.entries(m.contracts)) {
  const logs = await client.getLogs({ address: contract.address, fromBlock: BigInt(m.deploymentBlock), toBlock: BigInt(m.completedBlock) });
  for (const log of logs) {
    // Unknown or malformed events must fail export instead of disappearing silently.
    const decoded = decodeEventLog({ abi: contract.abi, data: log.data, topics: log.topics });
    events.push({ contract: name, address: contract.address, ...decoded, transactionHash: log.transactionHash,
      blockNumber: log.blockNumber, logIndex: log.logIndex });
  }
}
events.sort((a, b) => Number(a.blockNumber - b.blockNumber) || a.logIndex - b.logIndex);
const counts = {};
for (const event of events) counts[event.eventName] = (counts[event.eventName] ?? 0) + 1;
for (const [event, count] of Object.entries({ Deposited: 5, BudgetAllocated: 2, DelegateGranted: 1,
  PaymentExecuted: 1, DelegateRevoked: 1, ProjectCreated: 2, Contributed: 4, ProjectFunded: 1,
  ProjectDisbursed: 1, RefundClaimed: 2 })) assert.equal(counts[event], count, event);
for (const tx of m.transactions) {
  const r = await client.getTransactionReceipt({ hash: tx.hash });
  assert.equal(r.status, tx.status, tx.label);
  assert.equal(r.blockNumber, BigInt(tx.blockNumber));
}
// Response history is a separate live snapshot; the ten-step base keeps its own range.
let councilResponses;
if (m.schemaVersion >= 3) {
  const block = await client.getBlock();
  const at = (functionName, args = []) => client.readContract({ ...m.contracts.ClubGovernance, functionName, args, blockNumber: block.number });
  const next = await at('nextResponseId');
  const records = [];
  for (let id = 1n; id < next; id++) {
    const record = await at('getCouncilResponse', [id]);
    const operation = await at('getOperation', [record.operationId]);
    if (!operation.executed || operation.action !== 18 || operation.version !== record.councilVersion) throw Error('Invalid response execution anchor');
    records.push({ id, ...record });
  }
  const latest = {};
  for (const record of records) latest[String(record.parameters.consultationId)] = await at('latestResponseId', [record.parameters.consultationId]);
  councilResponses = { blockNumber: block.number, blockHash: block.hash, timestamp: block.timestamp, records, latest };
}
const block = await client.getBlock();
const binding = (functionName, args = []) => client.readContract({
  ...m.contracts.ClubBindingProposals, functionName, args, blockNumber: block.number,
});
const revisions = [];
const nextRevision = await binding('nextRevisionId');
for (let id = 1n; id < nextRevision; id++) {
  const revision = await binding('getRevision', [id]);
  const cid = revision.membersOpenedAt ? await binding('contentReference', [id]) : undefined;
  revisions.push({ id, ...revision, cid });
}
const memberships = [];
const at = (name, functionName, args = []) => client.readContract({ ...m.contracts[name], functionName, args, blockNumber: block.number });
const nextMemberId = await at('ClubMembership', 'nextMemberId');
for (let memberId = 1n; memberId < nextMemberId; memberId++) {
  const account = await at('ClubMembership', 'controllerOf', [memberId]);
  memberships.push({ account, memberId, tokenId: await at('ClubMembership', 'tokenOf', [memberId]),
    valid: await at('ClubMembership', 'valid', [memberId]), status: await at('ClubEligibility', 'membershipStatus', [account]),
    eligible: await at('ClubEligibility', 'canJoinNewVote', [account]) });
}
const bindingProposals = { blockNumber: block.number, blockHash: block.hash, timestamp: block.timestamp, revisions };
await save(`${outputDir}/demo-report.json`, { schemaVersion: m.schemaVersion, chainId: m.chainId,
  deploymentBlock: m.deploymentBlock, completedBlock: m.completedBlock,
  acceptanceSteps: Array.from({ length: 10 }, (_, i) => ({ step: i + 1, status: 'passed' })),
  transactions: m.transactions, expectedReverts: m.transactions.filter(t => t.expectedError), counts,
  final: m.final, events, councilResponses, bindingProposals, memberships });
console.log(`Acceptance step 10 OK: ${events.length} events, ${m.transactions.length} transactions; public artifacts in ${outputDir}/`);
