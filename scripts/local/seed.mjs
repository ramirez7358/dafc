import assert from 'node:assert/strict';
import { keccak256, stringToHex } from 'viem';
import { load, save, output, root, read, send, govern, client, addresses, transactions, payMembership } from './common.mjs';

const m = await load();
assert.equal(m.status, 'deployed', 'Seed runs once; restart Anvil and run demo:local again');
assert.equal(await read(m, 'ClubGovernance', 'nextNonce'), 4n, 'Deployment already modified; restart Anvil');
m.status = 'seeding';
await save(output, m); // A failed seed cannot be mistaken for a ready demo.
const U = 1_000_000n;
const cancha = keccak256(stringToHex('Cancha'));
const equipamiento = keccak256(stringToHex('Equipamiento'));
m.categories = { Cancha: cancha, Equipamiento: equipamiento };
const step = n => console.log(`Acceptance step ${n} OK`);
const balance = address => read(m, 'MockToken', 'balanceOf', [address]);
step(1);
for (const role of ['tesorero', 'socioA', 'socioB']) {
  await payMembership(m, role);
  assert.equal(await read(m, 'ClubRegistry', 'isMember', [addresses[role]]), true);
  const memberId = await read(m, 'ClubMembership', 'memberIdOf', [addresses[role]]);
  assert(memberId > 0n);
  assert.equal(await read(m, 'ClubMembership', 'balanceOf', [addresses[role]]), 1n);
  assert.equal(await read(m, 'ClubEligibility', 'canJoinNewVote', [addresses[role]]), true);
}
// Deployer cannot propose, administer modules directly, or pay through an implicit role.
await send(m, 'ClubGovernance', 'proposeAddMember', [addresses.aportanteA], 'desplegador', 'NotCouncil');
await send(m, 'ClubRegistry', 'addMember', [addresses.aportanteA], 'desplegador', 'OnlyGovernance');
await send(m, 'ClubTreasury', 'createCategory', [cancha], 'desplegador', 'OnlyGovernance');
for (const role of ['presidente', 'secretario', 'vocal', 'tesorero', 'socioA', 'socioB', 'aportanteA', 'aportanteB']) {
  await send(m, 'MockToken', 'mint', [addresses[role], 1_000n * U]);
}
for (const role of ['socioA', 'socioB']) {
  await send(m, 'MockToken', 'approve', [m.contracts.ClubTreasury.address, 500n * U], role);
  await send(m, 'ClubTreasury', 'deposit', [500n * U], role);
}
assert.equal(await balance(m.contracts.ClubTreasury.address), 1_030n * U);
step(3);
for (const category of [cancha, equipamiento]) await govern(m, 'proposeCreateCategory', [category]);
await govern(m, 'proposeAllocateBudget', [cancha, 300n * U]);
await govern(m, 'proposeAllocateBudget', [equipamiento, 200n * U]);
step(4);
await send(m, 'ClubTreasury', 'pay', [cancha, addresses.beneficiario, U], 'presidente', 'UnauthorizedPayment');
await send(m, 'ClubTreasury', 'pay', [cancha, addresses.beneficiario, U], 'tesorero', 'UnauthorizedPayment');
const now = (await client.getBlock()).timestamp;
await govern(m, 'proposeGrantDelegate', [addresses.tesorero, cancha, 250n * U, now + 86_400n]);
assert.equal(await read(m, 'ClubTreasury', 'isDelegate', [addresses.tesorero, cancha]), true);
step(2);
await send(m, 'ClubTreasury', 'pay', [cancha, addresses.beneficiario, 200n * U], 'tesorero');
assert.equal(await balance(addresses.beneficiario), 200n * U);
assert.equal(await read(m, 'ClubTreasury', 'remainingBudget', [cancha]), 100n * U);
step(5);
await send(m, 'ClubTreasury', 'pay', [cancha, addresses.beneficiario, 251n * U], 'tesorero', 'LimitExceeded');
await send(m, 'ClubTreasury', 'pay', [cancha, addresses.beneficiario, 101n * U], 'tesorero', 'InsufficientBudget');
await send(m, 'ClubTreasury', 'pay', [equipamiento, addresses.beneficiario, U], 'tesorero', 'UnauthorizedPayment');
await send(m, 'ClubGovernance', 'proposeAllocateBudget', [cancha, U], 'tesorero', 'NotCouncil');
step(6);
await govern(m, 'proposeRevokeDelegate', [addresses.tesorero, cancha]);
assert.equal(await read(m, 'ClubTreasury', 'isDelegate', [addresses.tesorero, cancha]), false);
await send(m, 'ClubTreasury', 'pay', [cancha, addresses.beneficiario, U], 'tesorero', 'UnauthorizedPayment');
step(7);
const deadline = (await client.getBlock()).timestamp + 3_600n;
await govern(m, 'proposeCreateProject', [addresses.beneficiario, 100n * U, deadline]);
await govern(m, 'proposeCreateProject', [addresses.beneficiario, 100n * U, deadline]);
m.projects = { equipamiento: '1', fallida: '2' };
for (const role of ['aportanteA', 'aportanteB']) {
  assert.equal(await read(m, 'ClubRegistry', 'isMember', [addresses[role]]), false);
  await send(m, 'MockToken', 'approve', [m.contracts.CommunityProjects.address, 1_000n * U], role);
}
// Keep the failed campaign funded while disbursing the successful one: separate obligations.
await send(m, 'CommunityProjects', 'contribute', [2n, 20n * U], 'aportanteA');
await send(m, 'CommunityProjects', 'contribute', [2n, 30n * U], 'aportanteB');
await send(m, 'CommunityProjects', 'contribute', [1n, 40n * U], 'aportanteA');
await send(m, 'CommunityProjects', 'contribute', [1n, 61n * U], 'aportanteB', 'OverContribution');
await send(m, 'CommunityProjects', 'contribute', [1n, 60n * U], 'aportanteB');
assert.equal(await read(m, 'CommunityProjects', 'state', [1n]), 1);
await send(m, 'CommunityProjects', 'disburse', [1n]);
assert.equal(await balance(addresses.beneficiario), 300n * U);
assert.equal(await balance(m.contracts.CommunityProjects.address), 50n * U);
await send(m, 'CommunityProjects', 'disburse', [1n], 'desplegador', 'InvalidState');
step(8);
await client.request({ method: 'evm_setNextBlockTimestamp', params: [Number(deadline)] });
await client.request({ method: 'evm_mine' });
assert.equal((await client.getBlock()).timestamp, deadline);
assert.equal(await read(m, 'CommunityProjects', 'state', [2n]), 2);
await send(m, 'CommunityProjects', 'contribute', [2n, U], 'aportanteA', 'InvalidState');
await govern(m, 'proposeSetProjectsPaused', [true]);
for (const [role, amount] of [['aportanteA', 20n * U], ['aportanteB', 30n * U]]) {
  const before = await balance(addresses[role]);
  await send(m, 'CommunityProjects', 'claimRefund', [2n], role);
  assert.equal(await balance(addresses[role]), before + amount);
  assert.equal(await read(m, 'CommunityProjects', 'contributions', [2n, addresses[role]]), 0n);
  await send(m, 'CommunityProjects', 'claimRefund', [2n], role, 'NothingToRefund');
}
// Leave the module usable for the next phase after demonstrating refunds during pause.
await govern(m, 'proposeSetProjectsPaused', [false]);
assert.equal(await read(m, 'CommunityProjects', 'state', [1n]), 3);
assert.equal(await read(m, 'CommunityProjects', 'totalObligations'), 0n);
assert.equal(await balance(m.contracts.CommunityProjects.address), 0n);
step(9);
const final = {
  treasuryBalance: await balance(m.contracts.ClubTreasury.address),
  accounted: await read(m, 'ClubTreasury', 'accountedFunds'),
  reserved: await read(m, 'ClubTreasury', 'totalReserved'),
  free: await read(m, 'ClubTreasury', 'freeFunds'),
  surplus: await read(m, 'ClubTreasury', 'externalSurplus'),
  cancha: await read(m, 'ClubTreasury', 'remainingBudget', [cancha]),
  equipamiento: await read(m, 'ClubTreasury', 'remainingBudget', [equipamiento]),
};
assert.deepEqual(final, { treasuryBalance: 830n * U, accounted: 830n * U, reserved: 300n * U,
  free: 530n * U, surplus: 0n, cancha: 100n * U, equipamiento: 200n * U });
m.status = 'ready';
m.transactions.push(...transactions);
m.final = final;
m.completedBlock = await client.getBlockNumber({ cacheTime: 0 });
// Export verifies and persists decoded on-chain history in the next command.
await save(output, m);
console.log('Seed complete. Run npm run demo:export to verify/export acceptance step 10.');
