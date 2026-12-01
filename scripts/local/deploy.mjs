import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { keccak256 } from 'viem';
import { guard, chainId, client, wallet, addresses, artifacts, output, outputDir, save, receipt, read, govern, transactions } from './common.mjs';

await guard();
assert.equal(await client.getBlockNumber({ cacheTime: 0 }), 0n, 'Deploy requires a clean Anvil at block 0; stop and restart your local instance');
// Invalidate old exports before the first mutation. A partial run must never look complete.
await rm(output, { force: true });
await rm(`${outputDir}/demo-report.json`, { force: true });
const m = { schemaVersion: 7, chainId, rpcUrl: client.transport.url,
  accounts: addresses, contracts: {}, status: 'deployed' };
async function deploy(name, args = []) {
  await guard();
  const a = artifacts[name];
  const r = await receipt(await wallet('desplegador').deployContract({ abi: a.abi, bytecode: a.bytecode.object, args }), `deploy ${name}`);
  assert(r.contractAddress);
  m.contracts[name] = { address: r.contractAddress, abi: a.abi, transactionHash: r.transactionHash };
  return r;
}
const first = await deploy('ClubGovernance', [[addresses.presidente, addresses.secretario, addresses.vocal]]);
m.deploymentBlock = first.blockNumber;
m.deploymentBlockHash = first.blockHash;
m.contracts.ClubRegistry = { address: await read(m, 'ClubGovernance', 'registry'), abi: artifacts.ClubRegistry.abi };
for (const [name, getter] of [['ClubMembership', 'membership'], ['ClubEligibility', 'eligibility']]) {
  m.contracts[name] = { address: await read(m, 'ClubRegistry', getter), abi: artifacts[name].abi, transactionHash: first.transactionHash };
}
await deploy('MockToken');
const treasury = await deploy('ClubTreasury', [m.contracts.ClubGovernance.address, m.contracts.MockToken.address]);
m.contracts.ClubBindingProposals = { address: await read(m, 'ClubTreasury', 'bindingProposals'),
  abi: artifacts.ClubBindingProposals.abi, transactionHash: treasury.transactionHash };
await deploy('CommunityProjects', [m.contracts.ClubGovernance.address, m.contracts.MockToken.address]);
await deploy('ClubVoting', [m.contracts.ClubGovernance.address]);
await govern(m, 'proposeLinkVoting', [m.contracts.ClubVoting.address]);
await govern(m, 'proposeLinkTreasury', [m.contracts.ClubTreasury.address, m.contracts.MockToken.address], true);
await govern(m, 'proposeLinkProjects', [m.contracts.CommunityProjects.address, m.contracts.MockToken.address]);
await govern(m, 'proposeEnableMonthlyFees', [10_000_000n]);
assert.equal(await read(m, 'ClubRegistry', 'monthlyFeesEnabled'), true);
assert.equal(await read(m, 'ClubRegistry', 'secretary'), addresses.secretario);
assert.equal(await read(m, 'ClubGovernance', 'threshold'), 2);
assert.equal(await read(m, 'ClubGovernance', 'isCouncil', [addresses.desplegador]), false);
assert.equal(await read(m, 'ClubRegistry', 'isMember', [addresses.desplegador]), false);
for (const [name, contract] of Object.entries(m.contracts)) {
  contract.codeHash = keccak256(await client.getCode({ address: contract.address }));
  contract.buildHash = keccak256(artifacts[name].bytecode.object);
}
m.capabilities = { councilResponses: { action: 18, abiHash: keccak256(new TextEncoder().encode(JSON.stringify(m.contracts.ClubGovernance.abi))), buildHash: m.contracts.ClubGovernance.buildHash } };
m.capabilities.monthlyMembership = { fee: '10000000', graceDays: 10, registryBuildHash: m.contracts.ClubRegistry.buildHash };
m.capabilities.bindingProposals = { buildHash: m.contracts.ClubBindingProposals.buildHash };
m.capabilities.soulboundMembership = { membershipBuildHash: m.contracts.ClubMembership.buildHash, eligibilityBuildHash: m.contracts.ClubEligibility.buildHash };
m.transactions = transactions;
await save(output, m);
console.log(`Deployment exported: ${output} (initial block ${m.deploymentBlock})`);
