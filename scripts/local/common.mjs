import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPublicClient, createWalletClient, http, parseEventLogs, ContractFunctionRevertedError, keccak256 } from 'viem';
import { mnemonicToAccount } from 'viem/accounts';
import { foundry } from 'viem/chains';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const outputDir = resolve(process.env.DAFC_OUTPUT_DIR ?? `${root}deployments`);
export const output = `${outputDir}/localhost.json`;
// Public, standard Anvil mnemonic. Never accept keys or mnemonics from the environment.
const mnemonic = 'test test test test test test test test test test test junk';
const roles = ['presidente', 'secretario', 'vocal', 'tesorero', 'socioA', 'socioB', 'aportanteA', 'aportanteB', 'beneficiario', 'desplegador'];
export const accounts = Object.fromEntries(roles.map((role, addressIndex) => [role, mnemonicToAccount(mnemonic, { addressIndex })]));
export const addresses = Object.fromEntries(Object.entries(accounts).map(([role, a]) => [role, a.address]));
export const names = ['ClubGovernance', 'ClubRegistry', 'ClubTreasury', 'CommunityProjects', 'MockToken', 'ClubVoting', 'ClubBindingProposals', 'ClubMembership', 'ClubEligibility'];
export const artifacts = Object.fromEntries(await Promise.all(names.map(async name => [name,
  JSON.parse(await readFile(`${root}contracts/out/${name}.sol/${name}.json`, 'utf8'))])));
const configuredChainId = process.env.DAFC_CHAIN_ID ?? '31337';
export const chainId = Number(configuredChainId);
assert(/^[1-9][0-9]*$/.test(configuredChainId) && Number.isSafeInteger(chainId) && chainId !== 1,
  'DAFC_CHAIN_ID must be a positive test chain ID other than 1');
const chain = { ...foundry, id: chainId };
const rpcUrl = process.env.DAFC_RPC_URL ?? 'http://127.0.0.1:8545';
const url = new URL(rpcUrl);
assert(url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  && url.pathname === '/' && !url.username && !url.password && !url.search && !url.hash,
'Only an HTTP loopback Anvil RPC is allowed');
// No redirects, so a localhost URL cannot redirect signing traffic to an external RPC.
const transport = () => http(rpcUrl, { fetchOptions: { redirect: 'error' }, retryCount: 0 });
export const client = createPublicClient({ chain, transport: transport() });
export async function guard() {
  assert.equal(await client.getChainId(), chainId, `Only chainId ${chainId} is allowed`);
  assert.match(await client.request({ method: 'web3_clientVersion' }), /anvil/i, 'Only Anvil is allowed');
}
export const transactions = [];
export async function save(path, data) {
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.tmp`;
  await writeFile(temp, `${JSON.stringify(data, (_, v) => typeof v === 'bigint' ? v.toString() : v, 2)}\n`);
  await rename(temp, path);
}
export const read = (manifest, name, functionName, args = []) => client.readContract({
  address: manifest.contracts[name].address, abi: manifest.contracts[name].abi, functionName, args,
});
export function wallet(role) {
  return createWalletClient({ account: accounts[role], chain, transport: transport() });
}
export async function receipt(hash, label, status = 'success') {
  const r = await client.waitForTransactionReceipt({ hash });
  assert.equal(r.status, status, label);
  transactions.push({ label, hash, blockNumber: r.blockNumber, status });
  return r;
}
export async function send(m, name, fn, args = [], role = 'desplegador', expectedError) {
  await guard();
  const request = { address: m.contracts[name].address, abi: m.contracts[name].abi,
    functionName: fn, args, account: accounts[role] };
  if (expectedError) {
    let reverted = false;
    try { await client.simulateContract(request); }
    catch (error) {
      const cause = error.walk?.(e => e instanceof ContractFunctionRevertedError);
      assert.equal(cause?.data?.errorName, expectedError, `Unexpected error for ${fn}: ${error.shortMessage}`);
      reverted = true;
    }
    assert(reverted, `${fn} should revert with ${expectedError}`);
    // Also mine a genuinely reverted transaction; never treat an RPC/network error as success.
    const r = await receipt(await wallet(role).writeContract({ ...request, gas: 3_000_000n }), `${fn}: ${expectedError}`, 'reverted');
    transactions.at(-1).expectedError = expectedError;
    return r;
  }
  const simulation = await client.simulateContract(request);
  return receipt(await wallet(role).writeContract(simulation.request), `${name}.${fn}`);
}
export async function govern(m, fn, args, checkThreshold = false) {
  const proposed = await send(m, 'ClubGovernance', fn, args, 'presidente');
  const logs = parseEventLogs({ abi: m.contracts.ClubGovernance.abi, logs: proposed.logs, eventName: 'OperationProposed' });
  assert.equal(logs.length, 1);
  const id = logs[0].args.id;
  await send(m, 'ClubGovernance', 'approve', [id], 'presidente');
  if (checkThreshold) {
    await send(m, 'ClubGovernance', 'execute', [id], 'desplegador', 'InsufficientApprovals');
    await send(m, 'ClubGovernance', 'approve', [id], 'presidente', 'AlreadyApproved');
  }
  await send(m, 'ClubGovernance', 'approve', [id], 'secretario');
  return send(m, 'ClubGovernance', 'execute', [id]);
}
export async function load() {
  await guard();
  const m = JSON.parse(await readFile(output, 'utf8'));
  assert.equal(m.chainId, chainId);
  assert.deepEqual(m.accounts, addresses);
  assert(await client.getBlockNumber({ cacheTime: 0 }) >= BigInt(m.deploymentBlock),
    'Stale deployment: chain was reset; redeploy');
  assert.equal((await client.getBlock({ blockNumber: BigInt(m.deploymentBlock) })).hash, m.deploymentBlockHash,
    'Stale deployment: restart from a clean Anvil and redeploy');
  assert.equal(m.schemaVersion, 7, 'Stale schema: redeploy for secretary admissions');
  assert.equal(m.capabilities?.monthlyMembership?.graceDays, 10, 'Missing monthly membership capability');
  assert.equal(m.capabilities.monthlyMembership.registryBuildHash, m.contracts.ClubRegistry.buildHash, 'Invalid monthly membership build capability');
  assert.equal(await read(m, 'ClubRegistry', 'monthlyFeesEnabled'), true);
  assert.equal(await read(m, 'ClubRegistry', 'monthlyFee'), BigInt(m.capabilities.monthlyMembership.fee));
  assert.equal(m.capabilities?.councilResponses?.action, 18, 'Missing response capability');
  assert.equal(m.capabilities.councilResponses.abiHash, keccak256(new TextEncoder().encode(JSON.stringify(m.contracts.ClubGovernance.abi))), 'Stale response ABI capability');
  assert.equal(m.capabilities.councilResponses.buildHash, m.contracts.ClubGovernance.buildHash, 'Stale response build capability');
  assert.equal(m.capabilities?.bindingProposals?.buildHash, m.contracts.ClubBindingProposals.buildHash, 'Invalid binding proposals capability');
  assert.equal(m.capabilities?.soulboundMembership?.membershipBuildHash, m.contracts.ClubMembership.buildHash);
  assert.equal(m.capabilities?.soulboundMembership?.eligibilityBuildHash, m.contracts.ClubEligibility.buildHash);
  for (const name of names) {
    const contract = m.contracts[name];
    assert.deepEqual(contract.abi, artifacts[name].abi, `Stale ABI: ${name}; redeploy`);
    assert.equal(contract.buildHash, keccak256(artifacts[name].bytecode.object), `Stale build: ${name}; redeploy`);
    const code = await client.getCode({ address: contract.address });
    assert(code && keccak256(code) === contract.codeHash, `Stale code: ${name}; redeploy`);
  }
  assert.equal((await read(m, 'ClubGovernance', 'voting')).toLowerCase(), m.contracts.ClubVoting.address.toLowerCase());
  assert.equal((await read(m, 'ClubVoting', 'governance')).toLowerCase(), m.contracts.ClubGovernance.address.toLowerCase());
  assert.equal((await read(m, 'ClubVoting', 'registry')).toLowerCase(), m.contracts.ClubRegistry.address.toLowerCase());
  for (const [name, fn, expected] of [
    ['ClubRegistry', 'membership', m.contracts.ClubMembership.address],
    ['ClubRegistry', 'eligibility', m.contracts.ClubEligibility.address],
    ['ClubMembership', 'registry', m.contracts.ClubRegistry.address],
    ['ClubEligibility', 'registry', m.contracts.ClubRegistry.address],
    ['ClubVoting', 'eligibility', m.contracts.ClubEligibility.address],
    ['ClubBindingProposals', 'eligibility', m.contracts.ClubEligibility.address],
    ['ClubTreasury', 'bindingProposals', m.contracts.ClubBindingProposals.address],
    ['ClubBindingProposals', 'treasury', m.contracts.ClubTreasury.address],
    ['ClubBindingProposals', 'governance', m.contracts.ClubGovernance.address],
    ['ClubBindingProposals', 'registry', m.contracts.ClubRegistry.address],
    ['ClubGovernance', 'registry', m.contracts.ClubRegistry.address],
    ['ClubGovernance', 'treasury', m.contracts.ClubTreasury.address],
    ['ClubGovernance', 'projects', m.contracts.CommunityProjects.address],
    ['ClubRegistry', 'governance', m.contracts.ClubGovernance.address],
    ['ClubTreasury', 'governance', m.contracts.ClubGovernance.address],
    ['CommunityProjects', 'governance', m.contracts.ClubGovernance.address],
    ['ClubTreasury', 'token', m.contracts.MockToken.address],
    ['CommunityProjects', 'token', m.contracts.MockToken.address],
  ]) assert.equal((await read(m, name, fn)).toLowerCase(), expected.toLowerCase(), 'Invalid instance reference');
  return m;
}

// Seed approval from the secretary using public demo accounts, then pay as the member.
export async function payMembership(m, role) {
  const account = addresses[role];
  if (!await read(m, 'ClubRegistry', 'isMember', [account]) && !await read(m, 'ClubRegistry', 'admissionApproved', [account])) {
    const secretary = await read(m, 'ClubRegistry', 'secretary');
    const secretaryRole = Object.keys(addresses).find(key => addresses[key] === secretary);
    assert(secretaryRole, 'Secretary is not a demo account');
    await send(m, 'ClubRegistry', 'approveAdmission', [account], secretaryRole);
  }
  const fee = await read(m, 'ClubRegistry', 'monthlyFee');
  await send(m, 'MockToken', 'mint', [addresses[role], fee]);
  await send(m, 'MockToken', 'approve', [m.contracts.ClubTreasury.address, fee], role);
  return send(m, 'ClubRegistry', 'payMonthlyFee', [], role);
}
