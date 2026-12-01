import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { keccak256, toHex, parseEventLogs } from 'viem';
import { load, client, read, send, govern, addresses, root, save, outputDir, transactions, payMembership } from './common.mjs';

assert.equal(process.env.DAFC_VOTING_ISOLATED, '1', 'Run npm run voting:test: time travel requires the runner-owned Anvil');
const m = await load();
assert.equal(m.status, 'ready', 'Run the complete base demo first');
assert.equal(await read(m, 'ClubVoting', 'nextConsultationId'), 1n, 'Voting demo requires an unused Voting module');
const content = await readFile(`${root}deployments/content/consultation.json`);
const title = JSON.parse(content.toString('utf8')).title;
const contentHash = keccak256(toHex(content));
// A generic HTTPS/IPFS reference is frozen; the exact demonstration bytes are shipped locally.
// The example domain is not a claim of external hosting/availability.
const uri = 'https://example.org/dafc/consultation.json';
const capture = async () => ({
  treasuryBalance: await read(m, 'MockToken', 'balanceOf', [m.contracts.ClubTreasury.address]),
  accounted: await read(m, 'ClubTreasury', 'accountedFunds'),
  reserved: await read(m, 'ClubTreasury', 'totalReserved'),
  obligations: await read(m, 'CommunityProjects', 'totalObligations'),
  projectsBalance: await read(m, 'MockToken', 'balanceOf', [m.contracts.CommunityProjects.address]),
  delegate: await read(m, 'ClubTreasury', 'isDelegate', [addresses.tesorero, m.categories.Cancha]),
  threshold: await read(m, 'ClubGovernance', 'threshold'),
  councilVersion: await read(m, 'ClubGovernance', 'councilVersion'),
});
const before = await capture();
await send(m, 'ClubVoting', 'openConsultation', [title, uri, contentHash, 3], 'presidente', 'OnlyLinkedGovernance');
await govern(m, 'proposeOpenConsultation', [title, uri, contentHash, 3], true);
const c = await read(m, 'ClubVoting', 'getConsultation', [1n]);
assert.equal(c.electorate, 6n);
assert.equal(c.contentHash, contentHash);
assert.equal(await read(m, 'ClubRegistry', 'memberCountAt', [c.revision]), 6n);
await send(m, 'ClubVoting', 'vote', [1n, 1], 'aportanteA', 'Ineligible');
await payMembership(m, 'aportanteA');
await send(m, 'ClubVoting', 'vote', [1n, 1], 'aportanteA', 'Ineligible');
await send(m, 'ClubVoting', 'vote', [1n, 1], 'presidente');
await send(m, 'ClubVoting', 'vote', [1n, 2], 'tesorero');
await govern(m, 'proposeRemoveMember', [addresses.socioA]);
await send(m, 'ClubVoting', 'vote', [1n, 3], 'socioA');
await payMembership(m, 'socioA');
await send(m, 'ClubVoting', 'vote', [1n, 1], 'socioA', 'AlreadyVoted');
await send(m, 'ClubVoting', 'vote', [1n, 1], 'socioB');
assert.equal(await read(m, 'ClubVoting', 'result', [1n]), 0);
await client.request({ method: 'evm_setNextBlockTimestamp', params: [Number(c.closesAt)] });
await client.request({ method: 'evm_mine' });
assert.equal(await read(m, 'ClubVoting', 'result', [1n]), 2);
await send(m, 'ClubVoting', 'vote', [1n, 1], 'vocal', 'Closed');
const final = await read(m, 'ClubVoting', 'getConsultation', [1n]);
assert.equal(final.yes, 2n); assert.equal(final.no, 1n); assert.equal(final.abstain, 1n);
assert.equal(final.electorate, 6n);
const after = await capture();
assert.equal(after.treasuryBalance - before.treasuryBalance, 20_000_000n, 'Only two explicit membership payments change funds');
assert.equal(after.accounted - before.accounted, 20_000_000n);
assert.deepEqual({ ...after, treasuryBalance: before.treasuryBalance, accounted: before.accounted }, before, 'Consultations cannot authorize funds or permissions');
const completed = await client.getBlock();
const events = parseEventLogs({ abi: m.contracts.ClubVoting.abi, logs: await client.getLogs({
  address: m.contracts.ClubVoting.address, fromBlock: BigInt(m.deploymentBlock), toBlock: completed.number,
}) });
assert.equal(events.filter(e => e.eventName === 'ConsultationOpened').length, 1);
assert.equal(events.filter(e => e.eventName === 'VoteCast').length, 4);
for (const tx of transactions) {
  const receipt = await client.getTransactionReceipt({ hash: tx.hash });
  assert.equal(receipt.status, tx.status);
  tx.gasUsed = receipt.gasUsed;
}
// Separate evidence: do not change the base ten-step report or manifest completion block.
await save(`${outputDir}/voting-report.json`, { schemaVersion: m.schemaVersion, chainId: m.chainId,
  votingAddress: m.contracts.ClubVoting.address, deploymentBlockHash: m.deploymentBlockHash,
  contentFile: 'deployments/content/consultation.json', uri, contentHash, consultation: final,
  completedBlock: completed.number, completedBlockHash: completed.hash, events,
  result: 'Favorable', before, after: await capture(), transactions });
console.log(`Voting demo OK: N=6, yes=2/no=1/abstain=1; only 20 mock in explicit membership fees change funds; permissions unchanged (${transactions.length} receipts).`);
