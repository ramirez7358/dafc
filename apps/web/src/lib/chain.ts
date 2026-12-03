import { EventStore, InvalidSnapshotError, type StoredHistory } from './snapshotStore';
import { cacheDelete, cacheGet, cacheSet } from './persist';
import { createIndexer } from './indexer';
import { BlockNotFoundError, createPublicClient, fallback, http, keccak256, parseEventLogs, toBytes, type Abi, type Address, type Hex } from 'viem';
import { foundry, sepolia } from 'viem/chains';
import { legacyResponseAbiHash, legacyResponseBuildHash } from './legacyResponseBuild';
import { schema4ResponseBuildHash, schema4TreasuryBuild } from './schema4Build';
import { legacyMembershipBuilds, schema5ResponseBuildHash } from './legacyMembershipBuild';
import { membershipBuilds } from './membershipBuild';
import { responseAbiHash, responseBuildHash } from './responseBuild';
import localDeployment from '../../../../deployments/localhost.json' with { type: 'json' };
import sepoliaDeployment from '../../../../deployments/sepolia.json' with { type: 'json' };
import type { CouncilResponse } from '../features/voting/response';
import { assertContext, type Proposal, type ProposalContext } from '../features/voting/proposal';

export type ContractName = 'ClubGovernance' | 'ClubRegistry' | 'ClubTreasury' | 'CommunityProjects' | 'MockToken' | 'ClubVoting' | 'ClubBindingProposals' | 'ClubMembership' | 'ClubEligibility';
interface Deployment {
  chainId: number;
  networkName?: string;
  capabilities?: { soulboundMembership?: { membershipBuildHash: string; eligibilityBuildHash: string }; bindingProposals?: { buildHash: string }; monthlyMembership?: { fee: string; graceDays: number; registryBuildHash: string }; councilResponses?: { action: number; abiHash: string; buildHash: string } };
  schemaVersion?: number; rpcUrl?: string; status: string; deploymentBlock: string; deploymentBlockHash: string;
  accounts: Record<string, string>; categories?: Record<string, string>;
  contracts: Record<ContractName, { address: string; abi: Abi; codeHash?: string; buildHash?: string }>;
}
// Sepolia is the only runtime network. deployments/localhost.json (Anvil) is loaded only when the e2e harness sets VITE_DAFC_MANIFEST=localhost.
// The export may temporarily be 'deployed' while seed is running. Never infer its lifecycle from a historical JSON shape.
const runtimeEnv = typeof process === 'undefined' ? undefined : process.env;
const viteEnv = import.meta.env ?? Object.fromEntries(Object.entries(runtimeEnv ?? {}).filter(([key]) => key.startsWith('VITE_DAFC_'))) as ImportMetaEnv;
// __DAFC_LOCAL_FIXTURE__ is a build-time constant (vite.config.ts) so production bundles drop the Anvil manifest.
const localFixture = typeof __DAFC_LOCAL_FIXTURE__ === 'boolean' ? __DAFC_LOCAL_FIXTURE__ : viteEnv.VITE_DAFC_MANIFEST === 'localhost';
const rpcUrls = localFixture ? [(localDeployment as unknown as Deployment).rpcUrl ?? '']
  : String(viteEnv.VITE_DAFC_RPC_URLS || viteEnv.VITE_DAFC_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com').split(',').map(u => u.trim()).filter(Boolean);
const configProblems = localFixture ? '' : rpcUrls.map(u => {
  try { return new URL(u).protocol !== 'https:' ? 'Cada RPC de VITE_DAFC_RPC_URLS debe usar HTTPS.' : ''; } catch { return 'VITE_DAFC_RPC_URLS contiene una URL inválida.'; }
}).filter(Boolean).join(' ');
declare const __DAFC_LOCAL_FIXTURE__: boolean | undefined;
const raw: Deployment = localFixture
  ? { ...(localDeployment as unknown as Deployment), chainId: 31337, networkName: 'Anvil' }
  : { ...(sepoliaDeployment as unknown as Deployment), rpcUrl: rpcUrls[0] };
export const manifest = raw as Deployment & { networkName: string; rpcUrl: string };
export const soulboundMembership = raw.schemaVersion === 6;
export const monthlyMembership = raw.schemaVersion === 4 || raw.schemaVersion === 5 || soulboundMembership;
const bindingProposals = raw.schemaVersion === 5 || soulboundMembership;
export const votingAvailable = (raw.schemaVersion === 2 || raw.schemaVersion === 3 || monthlyMembership) && !!raw.contracts.ClubVoting;
export const responsesAvailable = (raw.schemaVersion === 3 || monthlyMembership) && raw.capabilities?.councilResponses?.action === 18;
export const contracts = Object.fromEntries(Object.entries(raw.contracts).filter(([name]) => name !== 'ClubVoting' || votingAvailable).map(([name, c]) =>
  [name, { address: c.address as Address, abi: c.abi as Abi, codeHash: c.codeHash ?? '' }])) as Record<ContractName, { address: Address; abi: Abi; codeHash: string; buildHash?: string }>;
if (localFixture) {
  const url = new URL(rpcUrls[0]);
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
    || url.pathname !== '/' || url.username || url.password || url.search || url.hash) throw Error('RPC configurado para la red inválido.');
}
export const chainConfig = localFixture ? foundry : sepolia;
// viem backs off exponentially (retryDelay · 2^n). The previous 6 retries from 1 s could stall a single read for ~1 min on a
// rate-limited RPC. With several RPCs, retry little per endpoint and let fallback() move to the next one; with one RPC, ~3.5 s max.
// On Sepolia, requests issued in the same tick share one HTTP request (JSON-RPC batch), e.g. the per-contract getCode calls.
const transportOptions = { retryCount: localFixture ? 0 : rpcUrls.length > 1 ? 1 : 3, retryDelay: localFixture ? 150 : 500,
  batch: localFixture ? false : { batchSize: 50, wait: 0 }, fetchOptions: { redirect: 'error' as const } };
// On Sepolia, reads issued in the same tick at the same block are aggregated into Multicall3 eth_calls (one request instead of dozens).
// The Anvil fixture has no Multicall3, so it keeps one eth_call per read.
export const client = createPublicClient({ cacheTime: 0, chain: chainConfig,
  batch: localFixture ? undefined : { multicall: { batchSize: 4096, wait: 16 } },
  transport: rpcUrls.length > 1 ? fallback(rpcUrls.map(u => http(u, transportOptions))) : http(rpcUrls[0], transportOptions) });
export const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
export function proposalContext(): ProposalContext {
  if (!votingAvailable) throw Error('Voting no disponible en esta instancia.');
  return { chainId: String(raw.chainId), governance: contracts.ClubGovernance.address, voting: contracts.ClubVoting.address,
    deploymentBlock: raw.deploymentBlock, deploymentBlockHash: raw.deploymentBlockHash };
}
export interface BudgetCheck { identity: boolean; historical: string; current: string }
export async function inspectProposal(p: Proposal, data: Snapshot): Promise<BudgetCheck> {
  assertContext(p, proposalContext());
  if (!p.spending) return { identity: true, historical: 'Sin gasto solicitado.', current: 'No requiere importe ni reserva.' };
  const s = p.spending; const reference = s.budgetReference;
  const budget = data.treasury.budgets.find(b => same(b.id, s.category));
  // Never use addresses from untrusted content as RPC targets.
  if (!same(s.token, contracts.MockToken.address) || s.decimals !== data.decimals || data.decimals !== 6
    || !same(reference.treasury, contracts.ClubTreasury.address) || !budget
    || !await read<boolean>('ClubTreasury', 'categoryExists', [s.category], data.block)) {
    return { identity: false, historical: 'Datos económicos no verificados: token, categoría, decimales o Treasury de otra instancia.', current: 'Sin reserva ni autorización.' };
  }
  const current = `Restante actual: ${budget.remaining} unidades mínimas mock (bloque ${data.block}). ${budget.remaining !== BigInt(reference.remainingBudget) ? 'Difiere de la captura declarada.' : 'Coincide con el restante declarado.'} ${BigInt(s.amount) > budget.remaining ? 'Presupuesto actual insuficiente.' : 'El importe cabe en el restante actual.'}`;
  const number = BigInt(reference.blockNumber);
  if (number < BigInt(raw.deploymentBlock) || number > data.block) return { identity: true, historical: 'Captura con discrepancia: bloque fuera del historial de esta instancia.', current };
  let historical: string;
  try {
    await validateDeployment();
    const block = await client.getBlock({ blockNumber: number });
    if (!same(block.hash, reference.blockHash)) historical = 'Captura con discrepancia: hash de bloque distinto.';
    else {
      const [exists, remaining] = await Promise.all([read<boolean>('ClubTreasury', 'categoryExists', [s.category], number), read<bigint>('ClubTreasury', 'remainingBudget', [s.category], number)]);
      historical = exists && remaining === BigInt(reference.remainingBudget) ? 'Captura presupuestaria contrastada al bloque declarado.' : 'Captura con discrepancia: categoría o restante histórico distintos.';
    }
  } catch { historical = 'Captura no verificable: RPC sin historia disponible o instancia no validable.'; }
  return { identity: true, historical, current };
}
export const label = (address: string) => Object.entries(raw.accounts).find(([, a]) => same(a, address))?.[0] ?? 'Cuenta sin cargo local';
export const short = (s: string) => `${s.slice(0, 8)}…${s.slice(-6)}`;
export const categories = Object.entries(raw.categories ?? {}).map(([name, id]) => ({ name, id: id as Hex }));
export const categoryLabel = (id: string) => categories.find(c => same(c.id, id))?.name ?? short(id);
// Bytecode, build hashes and cross-contract references are immutable once validated: the contracts have no selfdestruct,
// delegatecall or upgrade path, and every reference is `immutable` or set-once. On Sepolia a full validation runs once and is
// remembered in IndexedDB (bounded by VALIDATION_TTL); later loads only confirm the deployment block is still canonical.
// The record is bound to a fingerprint of the manifest, the expected builds and the validation code itself, so a change to
// any of them (including new checks) forces a full validation.
// The Anvil fixture always validates fully. See docs/06-decisiones.md, "Validación del despliegue persistida".
let validatedAt: string | undefined;
const VALIDATION_TTL = 24 * 60 * 60 * 1000;
const validationKey = `validation:${raw.chainId}:${raw.deploymentBlockHash}`;
interface StoredValidation { fingerprint: Hex; savedAt: number; codeHashes: Record<string, string> }
let fingerprint: Hex | undefined;
const validationFingerprint = () => fingerprint ??= keccak256(toBytes(JSON.stringify([validateDeploymentFully.toString(), { ...raw, rpcUrl: undefined },
  [legacyResponseAbiHash, legacyResponseBuildHash, schema4ResponseBuildHash, schema4TreasuryBuild, legacyMembershipBuilds, schema5ResponseBuildHash, membershipBuilds, responseAbiHash, responseBuildHash]])));
let restoring: Promise<void> | undefined;
/** Loads a remembered full validation (once per page). The anchor block is still checked by the caller before use. */
export function restoreValidation(): Promise<void> {
  if (localFixture) return Promise.resolve();
  return restoring ??= (async () => {
    const stored = await cacheGet<StoredValidation>(validationKey).catch(() => undefined);
    const age = stored ? Date.now() - stored.savedAt : Infinity;
    if (!stored || stored.fingerprint !== validationFingerprint() || !(age >= 0 && age < VALIDATION_TTL)) return;
    const entries = Object.entries(contracts);
    if (!entries.every(([name, c]) => /^0x[0-9a-f]{64}$/.test(stored.codeHashes[name] ?? '') && (!c.codeHash || c.codeHash === stored.codeHashes[name]))) return;
    if (validatedAt === raw.deploymentBlockHash) return; // A full validation finished meanwhile.
    for (const [name, c] of entries) c.codeHash = stored.codeHashes[name];
    validatedAt = raw.deploymentBlockHash;
  })();
}
export const deploymentValidated = () => !localFixture && validatedAt === raw.deploymentBlockHash;
/** `anchor` may be prefetched by the caller (same request round as the head block) when deploymentValidated() is true. */
export async function validateDeployment(blockNumber?: bigint, anchor?: Promise<{ hash: Hex | null }>) {
  await restoreValidation();
  if (deploymentValidated()) {
    if (same((await (anchor ?? client.getBlock({ blockNumber: BigInt(raw.deploymentBlock) }))).hash ?? undefined, raw.deploymentBlockHash)) return;
    validatedAt = undefined;
    void cacheDelete(validationKey);
    throw new InvalidSnapshotError(`El bloque de despliegue de ${raw.networkName} no coincide con la configuración.`);
  }
  try { await validateDeploymentFully(blockNumber); }
  catch (error) { if (error instanceof InvalidSnapshotError) void cacheDelete(validationKey); throw error; }
  if (!localFixture) {
    validatedAt = raw.deploymentBlockHash;
    void cacheSet(validationKey, { fingerprint: validationFingerprint(), savedAt: Date.now(),
      codeHashes: Object.fromEntries(Object.entries(contracts).map(([name, c]) => [name, c.codeHash])) } satisfies StoredValidation);
  }
}
async function validateDeploymentFully(blockNumber?: bigint) {
  if (configProblems) throw new InvalidSnapshotError(`Configuración Sepolia incompleta: ${configProblems}`);
  if (localFixture && raw.status !== 'ready') throw new InvalidSnapshotError('Demo incompleta. Ejecutá npm run demo:local desde Anvil nuevo.');
  if (raw.schemaVersion !== 1 && raw.schemaVersion !== 2 && raw.schemaVersion !== 3 && !monthlyMembership) throw new InvalidSnapshotError('Esquema de despliegue desconocido');
  if ((raw.schemaVersion === 2 || raw.schemaVersion === 3 || monthlyMembership) && !votingAvailable) throw new InvalidSnapshotError('Esquema 2 incompleto: falta Voting');
  // Static manifest checks (ABI/build hashes) need no RPC and run before any request.
  if (raw.schemaVersion === 3 || monthlyMembership) {
    const capability = raw.capabilities?.councilResponses;
    const governance = raw.contracts.ClubGovernance;
    if (!responsesAvailable || !capability || capability.abiHash !== keccak256(toBytes(JSON.stringify(governance.abi)))
      || capability.abiHash !== (raw.schemaVersion === 3 ? legacyResponseAbiHash : responseAbiHash)
      || governance.buildHash !== (raw.schemaVersion === 3 ? legacyResponseBuildHash : soulboundMembership ? responseBuildHash : bindingProposals ? schema5ResponseBuildHash : schema4ResponseBuildHash) || capability.buildHash !== governance.buildHash
      || !['getCouncilResponse', 'getResponseParameters', 'proposeCouncilResponse', 'nextResponseId', 'latestResponseId'].every(name => governance.abi.some(item => item.type === 'function' && item.name === name))) throw new InvalidSnapshotError('Capacidad/ABI/build de respuestas inválidos');
  }
  if (monthlyMembership) {
    const capability = raw.capabilities?.monthlyMembership;
    if (!capability || capability.graceDays !== 10) throw new InvalidSnapshotError('Falta capacidad de cuotas mensuales.');
    for (const name of ['ClubRegistry', 'ClubTreasury', 'ClubVoting'] as const) {
      const contract = raw.contracts[name];
      const build = soulboundMembership ? membershipBuilds[name] : name === 'ClubTreasury' && !bindingProposals ? schema4TreasuryBuild : legacyMembershipBuilds[name];
      if (contract.buildHash !== build.buildHash || keccak256(toBytes(JSON.stringify(contract.abi))) !== build.abiHash) throw new InvalidSnapshotError('Build/ABI de membresía mensual inválidos.');
    }
  }
  if (soulboundMembership) {
    const capability = raw.capabilities?.soulboundMembership;
    if (!capability) throw new InvalidSnapshotError('Falta capacidad de carnet institucional.');
    for (const name of ['ClubMembership', 'ClubEligibility'] as const) {
      const c = raw.contracts[name]; const build = membershipBuilds[name];
      const declared = name === 'ClubMembership' ? capability.membershipBuildHash : capability.eligibilityBuildHash;
      if (!c || c.buildHash !== build.buildHash || declared !== build.buildHash || keccak256(toBytes(JSON.stringify(c.abi))) !== build.abiHash) throw new InvalidSnapshotError('Build/ABI de carnet inválidos.');
    }
  }
  if (bindingProposals) {
    const module = raw.contracts.ClubBindingProposals;
    const build = (soulboundMembership ? membershipBuilds : legacyMembershipBuilds).ClubBindingProposals;
    if (!module || raw.capabilities?.bindingProposals?.buildHash !== build.buildHash
      || module.buildHash !== build.buildHash || keccak256(toBytes(JSON.stringify(module.abi))) !== build.abiHash) throw new InvalidSnapshotError('Build/ABI de propuestas vinculantes inválidos.');
  }
  // Every RPC read below is independent, so all of them go out in one round (multicall + JSON-RPC batch) instead of a chain of
  // awaits. Results are then checked in the original order, so the first failing check (chain id first) still decides the error.
  const ref = (name: ContractName, fn: string) => read<string>(name, fn, [], blockNumber);
  const chainId = settle(client.getChainId());
  const clientVersion = localFixture ? settle(client.request({ method: 'web3_clientVersion' })) : undefined;
  const anchor = settle(client.getBlock({ blockNumber: BigInt(raw.deploymentBlock) }));
  const codes = Object.values(contracts).map(c => [c, settle(client.getCode({ address: c.address, blockNumber }))] as const);
  const responseRefs = raw.schemaVersion === 3 || monthlyMembership ? settle(Promise.all([
    read<bigint>('ClubGovernance', 'nextResponseId', [], blockNumber),
    Promise.all([ref('ClubRegistry', 'governance'), ref('ClubTreasury', 'governance'), ref('CommunityProjects', 'governance'),
      ref('ClubTreasury', 'token'), ref('CommunityProjects', 'token'),
      ref('ClubGovernance', 'treasury'), ref('ClubGovernance', 'projects'), ref('ClubGovernance', 'registry')]),
  ]).then(([, refs]) => refs)) : undefined;
  const monthlyRefs = monthlyMembership ? settle(Promise.all([
    read<boolean>('ClubRegistry', 'monthlyFeesEnabled', [], blockNumber), read<bigint>('ClubRegistry', 'monthlyFee', [], blockNumber),
    ref('ClubRegistry', 'duesTreasury'), read<bigint>('ClubRegistry', 'GRACE_PERIOD', [], blockNumber),
  ])) : undefined;
  const cardRefs = soulboundMembership ? settle(Promise.all([
    ref('ClubRegistry', 'membership'), ref('ClubRegistry', 'eligibility'), ref('ClubMembership', 'registry'),
    ref('ClubEligibility', 'registry'), ref('ClubVoting', 'eligibility'), ref('ClubBindingProposals', 'eligibility'),
  ])) : undefined;
  const bindingRefs = bindingProposals ? settle(Promise.all([
    ref('ClubTreasury', 'bindingProposals'), ref('ClubBindingProposals', 'treasury'), ref('ClubBindingProposals', 'governance'), ref('ClubBindingProposals', 'registry'),
  ])) : undefined;
  const votingRefs = votingAvailable ? settle(Promise.all([ref('ClubGovernance', 'voting'), ref('ClubVoting', 'governance'), ref('ClubVoting', 'registry')])) : undefined;

  if (await take(chainId) !== raw.chainId) throw new InvalidSnapshotError(`La RPC no corresponde a ${raw.networkName} (chainId ${raw.chainId}).`);
  if (clientVersion && !/anvil/i.test(await take(clientVersion))) throw new InvalidSnapshotError('Se requiere Anvil, chainId 31337');
  if (!same((await take(anchor)).hash, raw.deploymentBlockHash)) throw new InvalidSnapshotError(`El bloque de despliegue de ${raw.networkName} no coincide con la configuración.`);
  for (const [c, result] of codes) {
    const code = await take(result);
    if (!code) throw new InvalidSnapshotError(`No hay bytecode en ${c.address} sobre ${raw.networkName}. Verificá las direcciones Remix.`);
    const codeHash = keccak256(code);
    if (c.codeHash && codeHash !== c.codeHash) throw new InvalidSnapshotError('Código distinto del despliegue. Regenerá demo y recargá la web.');
    if (!localFixture) c.codeHash = codeHash;
  }
  if (responseRefs) {
    const refs = await take(responseRefs);
    const expected = [contracts.ClubGovernance.address, contracts.ClubGovernance.address, contracts.ClubGovernance.address,
      contracts.MockToken.address, contracts.MockToken.address, contracts.ClubTreasury.address, contracts.CommunityProjects.address, contracts.ClubRegistry.address];
    if (!refs.every((r, i) => same(r, expected[i]))) throw new InvalidSnapshotError('Referencias de instancia incorrectas');
  }
  if (monthlyRefs) {
    const capability = raw.capabilities!.monthlyMembership!;
    const [enabled, fee, treasury, grace] = await take(monthlyRefs);
    if (!enabled || fee <= 0n || fee !== BigInt(capability.fee) || grace !== 864000n || capability.registryBuildHash !== (soulboundMembership ? membershipBuilds : legacyMembershipBuilds).ClubRegistry.buildHash || !same(treasury, contracts.ClubTreasury.address)) throw new InvalidSnapshotError('Configuración de cuotas incorrecta.');
  }
  if (cardRefs) {
    const refs = await take(cardRefs);
    const expected = [contracts.ClubMembership.address, contracts.ClubEligibility.address, contracts.ClubRegistry.address, contracts.ClubRegistry.address, contracts.ClubEligibility.address, contracts.ClubEligibility.address];
    if (!refs.every((r, i) => same(r, expected[i]))) throw new InvalidSnapshotError('Referencias de carnet incorrectas.');
  }
  if (bindingRefs) {
    const refs = await take(bindingRefs);
    const expected = [raw.contracts.ClubBindingProposals.address, contracts.ClubTreasury.address, contracts.ClubGovernance.address, contracts.ClubRegistry.address];
    if (!refs.every((r, i) => same(r, expected[i]))) throw new InvalidSnapshotError('Referencias de propuestas vinculantes incorrectas.');
  }
  if (votingRefs) {
    const [linked, governance, registry] = await take(votingRefs);
    if (!same(linked, contracts.ClubVoting.address) || !same(governance, contracts.ClubGovernance.address) || !same(registry, contracts.ClubRegistry.address)) throw new InvalidSnapshotError('Referencias de Voting incorrectas');
  }
}
// Start a request now and inspect its outcome later, without an unhandled rejection in between.
type Settled<T> = Promise<{ ok: true; value: T } | { ok: false; error: unknown }>;
const settle = <T>(promise: Promise<T>): Settled<T> => promise.then(value => ({ ok: true as const, value }), (error: unknown) => ({ ok: false as const, error }));
const take = async <T>(result: Settled<T>): Promise<T> => { const r = await result; if (!r.ok) throw r.error; return r.value; };
export async function read<T>(name: ContractName, functionName: string, args: readonly unknown[] = [], blockNumber?: bigint): Promise<T> {
  return await client.readContract({ ...contracts[name], functionName, args, blockNumber }) as T;
}
export type ActivityEvent = { contract: ContractName; eventName: string; args: Record<string, unknown>; blockNumber: bigint; blockHash?: Hex; transactionIndex?: number; logIndex: number; transactionHash: Hex };
const logChunk = BigInt(Number(viteEnv.VITE_DAFC_LOG_CHUNK) > 0 ? Number(viteEnv.VITE_DAFC_LOG_CHUNK) : 2000);
const logConcurrency = localFixture ? 1 : 3;
export async function eventsThrough(toBlock: bigint, startBlock = BigInt(raw.deploymentBlock)): Promise<ActivityEvent[]> {
  const events: ActivityEvent[] = [];
  const contractEntries = Object.entries(contracts);
  const addresses = contractEntries.map(([, contract]) => contract.address);
  // One query covers all contracts; ranges are capped (providers limit getLogs spans) and fetched a few at a time.
  const ranges: [bigint, bigint][] = [];
  for (let fromBlock = startBlock; fromBlock <= toBlock; fromBlock += logChunk) {
    ranges.push([fromBlock, fromBlock + logChunk - 1n < toBlock ? fromBlock + logChunk - 1n : toBlock]);
  }
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(logConcurrency, ranges.length) }, async () => {
    while (next < ranges.length) {
      const [fromBlock, end] = ranges[next++];
      const logs = await client.getLogs({ address: addresses, fromBlock, toBlock: end });
      for (const [name, contract] of contractEntries) {
        const contractLogs = logs.filter(log => same(log.address, contract.address));
        events.push(...parseEventLogs({ abi: contract.abi, logs: contractLogs })
          .map(log => ({ ...log, contract: name as ContractName })) as ActivityEvent[]);
      }
    }
  }));
  return events.sort((a, b) => a.blockNumber === b.blockNumber ? a.logIndex - b.logIndex : a.blockNumber < b.blockNumber ? -1 : 1);
}
export interface MembershipCard { memberId: bigint; tokenId: bigint; owner: Address; valid: boolean; eligible: boolean }
export interface Member { card?: MembershipCard; address: Address; active: boolean; council: boolean; generation: bigint; status?: number; paidUntil?: bigint }
export interface Delegation { address: Address; category: Hex; active: boolean; limit: bigint; expiresAt: bigint }
export interface Operation { id: Hex; action: number; account: Address; replacement: Address; newThreshold: number; generation: bigint; version: bigint; chainId: bigint; expiresAt: bigint; approvals: number; executed: boolean; approved: boolean; parameters: Record<string, unknown>; effectiveApprovals?: number }
export interface Project { id: bigint; beneficiary: Address; goal: bigint; raised: bigint; remaining: bigint; deadline: bigint; state: number; contribution: bigint }
export interface Consultation {
  id: bigint; title: string; uri: string; contentHash: Hex; revision: bigint; electorate: bigint; openedAt: bigint; closesAt: bigint; yes: bigint; no: bigint; abstain: bigint; state: number; result: number; eligible: boolean; vote: number;
}
export interface BindingRevision {
  id: bigint; proposalId: bigint; author: Address; digest: Hex; state: number;
  payment: { category: Hex; recipient: Address; amount: bigint };
  councilClosesAt: bigint; councilThreshold: bigint; councilYes: bigint; councilNo: number;
  membersOpenedAt: bigint; membersClosesAt: bigint; membershipRevision: bigint; electorate: bigint; quorum: bigint;
  yes: bigint; no: bigint; abstain: bigint; councilEligible: boolean; councilVote: number; memberEligible: boolean; memberVote: number;
}
export interface Snapshot {
  binding?: { window: bigint; revisions: BindingRevision[] };
  monthly?: { fee: bigint; period: bigint; start: bigint; end: bigint; graceDays: number };
  responsesAvailable: boolean; responses: CouncilResponse[];
  votingAvailable: boolean; consultations: Consultation[]; lastOpenedAt: bigint;
  /** Where the bulk event history came from (display only; state is always read from the RPC). */
  source: HistorySource;
  lineage: number; blockHash: string; instance: string; block: bigint; timestamp: bigint; decimals: number; tokenSymbol: string; events: ActivityEvent[]; members: Member[]; delegations: Delegation[]; operations: Operation[]; projects: Project[];
  threshold: number; version: bigint; council: boolean; member: boolean; walletBalance: bigint;
  treasury: { balance: bigint; accounted: bigint; reserved: bigint; free: bigint; surplus: bigint; paused: boolean; budgets: { name: string; id: Hex; remaining: bigint }[] };
  campaigns: { balance: bigint; obligations: bigint; surplus: bigint; paused: boolean };
}
// Optional subgraph (VITE_DAFC_INDEXER_URL, usually /api/graphql). Only Sepolia; the Anvil fixture always reads logs from RPC.
const indexerUrl = localFixture ? '' : String(viteEnv.VITE_DAFC_INDEXER_URL ?? '').trim();
export const indexer = indexerUrl && typeof window !== 'undefined' ? createIndexer(indexerUrl, contracts) : undefined;
export type HistorySource = 'indexer' | 'rpc' | 'cache';
// Seeds a large history range from the indexer, after checking that its head block is canonical on our RPC.
// The tail beyond the indexer head comes from getLogs. Any failure or mismatch falls back to RPC for the whole range.
async function historyThrough(from: bigint, to: bigint, rebuild: boolean): Promise<{ events: ActivityEvent[]; source: HistorySource }> {
  if (!indexer || rebuild || to - from < logChunk * 2n) return { events: await eventsThrough(to, from), source: to - from < logChunk * 2n ? 'cache' : 'rpc' };
  try {
    const meta = await indexer.meta();
    if (meta.hasIndexingErrors || meta.number < from) throw Error('Indexador atrasado o con errores.');
    const until = meta.number < to ? meta.number : to;
    // The canonical-head check, the indexed logs and the RPC tail are independent requests: issue them together and
    // use the indexed logs only if the indexer's head block hash matches the chain.
    const [head, indexed, tail] = await Promise.all([
      client.getBlock({ blockNumber: meta.number }), indexer.logs(from, until, meta.number),
      until < to ? eventsThrough(to, until + 1n) : Promise.resolve([]),
    ]);
    if (head.hash !== meta.hash) throw Error('El indexador no coincide con la cadena.');
    return { events: [...indexed, ...tail], source: 'indexer' };
  } catch (error) {
    console.warn('Indexador no disponible; se lee el historial por RPC.', error);
    return { events: await eventsThrough(to, from), source: 'rpc' };
  }
}
// Origin of the bulk history currently held: 'cache' after a reload served from IndexedDB, until a bulk fetch replaces it.
let historySource: HistorySource = 'cache';
const historyKey = `history:${raw.chainId}:${raw.deploymentBlockHash}`;
const history = new EventStore<ActivityEvent>(localFixture ? undefined : {
  load: () => cacheGet<StoredHistory<ActivityEvent>>(historyKey),
  save: value => void cacheSet(historyKey, value),
  remove: () => void cacheDelete(historyKey),
});
let genesisHash: Hex | undefined;
let loading: Promise<unknown> = Promise.resolve();
export function loadSnapshot(account?: Address, options: { rebuild?: boolean } = {}): Promise<Snapshot> {
  const result = loading.then(() => assembleSnapshot(account, options));
  loading = result.catch(() => undefined);
  return result;
}
async function assembleSnapshot(account?: Address, options: { rebuild?: boolean } = {}): Promise<Snapshot> {
  const epoch = history.epoch;
  try {
    // Reads are grouped into as few sequential rounds as possible. Every round trip costs a full RPC latency, and reads
    // that start in the same tick at the same block share one Multicall3 eth_call (and one HTTP request with JSON-RPC batching).
    // Round 1: head block, plus the genesis hash (fixed per chain, fetched once per page session on Sepolia) and, when the
    // deployment is already validated (this session or remembered), its anchor block, so validation needs no round of its own.
    await restoreValidation();
    const anchorRead = deploymentValidated() ? settle(client.getBlock({ blockNumber: BigInt(raw.deploymentBlock) })) : undefined;
    const [block, genesis] = await Promise.all([client.getBlock(), localFixture || !genesisHash ? client.getBlock({ blockNumber: 0n }) : undefined]);
    if (block.number < BigInt(raw.deploymentBlock)) { history.clear(); throw new InvalidSnapshotError('Despliegue obsoleto: cadena reiniciada.'); }
    // Round 2 (first visit or after expiry only): full deployment validation, a single round.
    try { await validateDeployment(block.number, anchorRead && take(anchorRead)); }
    catch (error) { if (error instanceof InvalidSnapshotError) history.clear(); throw error; }
    if (genesis) genesisHash = genesis.hash;
    const instance = JSON.stringify([localFixture ? rpcUrls.join(',') : raw.chainId, raw.schemaVersion, genesisHash, raw.deploymentBlock, raw.deploymentBlockHash,
      Object.entries(contracts).map(([name, c]) => [name, c.address, c.codeHash])]);
    const at = <T>(n: ContractName, fn: string, args: readonly unknown[] = []) => read<T>(n, fn, args, block.number);
    // State that does not depend on the event history starts now, in the same round as the history fetch.
    const scalars = settle(Promise.all([
      at<number>('MockToken', 'decimals'), at<string>('MockToken', 'symbol'), at<number>('ClubGovernance', 'threshold'), at<bigint>('ClubGovernance', 'councilVersion'),
      at<bigint>('MockToken', 'balanceOf', [contracts.ClubTreasury.address]), at<bigint>('ClubTreasury', 'accountedFunds'), at<bigint>('ClubTreasury', 'totalReserved'), at<bigint>('ClubTreasury', 'freeFunds'), at<bigint>('ClubTreasury', 'externalSurplus'), at<boolean>('ClubTreasury', 'paused'),
      at<bigint>('MockToken', 'balanceOf', [contracts.CommunityProjects.address]), at<bigint>('CommunityProjects', 'totalObligations'), at<bigint>('CommunityProjects', 'externalSurplus'), at<boolean>('CommunityProjects', 'paused'), account ? at<bigint>('MockToken', 'balanceOf', [account]) : 0n,
    ] as const));
    const monthlyRead = settle(monthlyMembership ? Promise.all([at<readonly bigint[]>('ClubRegistry', 'currentPeriod'), at<bigint>('ClubRegistry', 'monthlyFee')]) : Promise.resolve(undefined));
    const windowRead = settle(bindingProposals ? at<bigint>('ClubBindingProposals', 'WINDOW') : Promise.resolve(0n));
    const lastOpenedRead = settle(votingAvailable ? at<bigint>('ClubVoting', 'lastOpenedAt') : Promise.resolve(0n));
    // Round 3 (one or two round trips): event history from the local cache, the indexer and/or getLogs.
    const prepared = await history.prepare(instance, { number: block.number, hash: block.hash }, BigInt(raw.deploymentBlock),
      async number => (await client.getBlock({ blockNumber: number })).hash,
      async (from, to) => { const result = await historyThrough(from, to, !!options.rebuild); if (result.source !== 'cache') historySource = result.source; return result.events; }, options.rebuild);
    const events = prepared.events;
    const source = historySource;
    const addresses = new Set<string>(Object.values(raw.accounts).map(a => a.toLowerCase()));
    if (account) addresses.add(account.toLowerCase());
    events.filter(e => e.contract === 'ClubRegistry' && typeof e.args.account === 'string').forEach(e => addresses.add(String(e.args.account).toLowerCase()));
    // Round 4 onwards: every read derived from the history starts at once. Only true data dependencies
    // (card → token → owner, revision → per-phase eligibility) add rounds, and those overlap with each other.
    const cardAt = async (address: string): Promise<MembershipCard | undefined> => {
      if (!soulboundMembership) return undefined;
      const memberId = await at<bigint>('ClubMembership', 'memberIdOf', [address]);
      if (!memberId) return undefined;
      const [tokenId, valid, eligible] = await Promise.all([at<bigint>('ClubMembership', 'tokenOf', [memberId]), at<boolean>('ClubMembership', 'valid', [memberId]), at<boolean>('ClubEligibility', 'canJoinNewVote', [address])]);
      return { memberId, tokenId, owner: await at<Address>('ClubMembership', 'ownerOf', [tokenId]), valid, eligible };
    };
    const membersRead = Promise.all([...addresses].map(async address => {
      const [card, active, council, generation, status, paidUntil] = await Promise.all([
        cardAt(address), at<boolean>('ClubRegistry', 'isMember', [address]), at<boolean>('ClubGovernance', 'isCouncil', [address]), at<bigint>('ClubRegistry', 'membershipGeneration', [address]),
        monthlyMembership ? at<number>('ClubRegistry', 'membershipStatus', [address]) : undefined, monthlyMembership ? at<bigint>('ClubRegistry', 'paidUntil', [address]) : undefined,
      ]);
      return { address: address as Address, card, active, council, generation, ...(monthlyMembership ? { status, paidUntil } : {}) } as Member;
    }));
    const knownCategories = new Set(categories.map(c => c.id));
    events.filter(e => e.eventName === 'CategoryCreated').forEach(e => knownCategories.add(e.args.category as Hex));
    const budgetsRead = Promise.all([...knownCategories].map(async id => ({ id, name: categoryLabel(id), remaining: await at<bigint>('ClubTreasury', 'remainingBudget', [id]) })));
    const delegatePairs = new Map<string, [Address, Hex]>();
    for (const e of events.filter(e => e.eventName === 'DelegateGranted')) {
      const pair: [Address, Hex] = [e.args.spender as Address, e.args.category as Hex];
      delegatePairs.set(pair.join(':').toLowerCase(), pair);
    }
    // Same set as before: the wallet is paired with every known category (the budgets list is exactly knownCategories).
    if (account) knownCategories.forEach(id => delegatePairs.set(`${account}:${id}`.toLowerCase(), [account, id]));
    const delegationsRead = Promise.all([...delegatePairs.values()].map(async ([address, category]) => {
      const [[limit, expiresAt], active] = await Promise.all([at<readonly bigint[]>('ClubTreasury', 'delegations', [address, category]), at<boolean>('ClubTreasury', 'isDelegate', [address, category])]);
      return { address, category, limit, expiresAt, active };
    }));
    const operationsRead = Promise.all(events.filter(e => e.eventName === 'OperationProposed').map(async e => {
      const id = e.args.id as Hex;
      const [operation, approved, members] = await Promise.all([
        at<Omit<Operation, 'id' | 'approved' | 'parameters'>>('ClubGovernance', 'getOperation', [id]),
        account ? at<boolean>('ClubGovernance', 'hasApproved', [id, account]) : false,
        membersRead,
      ]);
      const payload = events.find(p => (p.args.id === id || p.args.operationId === id) && ['TreasuryOperationProposed', 'DelegationOperationProposed', 'ProjectOperationProposed', 'VotingOperationProposed', 'CouncilResponseOperationProposed'].includes(p.eventName));
      const effectiveApprovals = monthlyMembership ? new Set(events.filter(e => e.eventName === 'OperationApproved' && e.args.id === id && members.some(m => same(m.address, String(e.args.approver)) && m.council && (m.status === 1 || m.status === 2))).map(e => String(e.args.approver).toLowerCase())).size : undefined;
      return { ...operation, id, effectiveApprovals, parameters: (payload?.args.parameters ?? {}) as Record<string, unknown>, approved };
    }));
    const projectsRead = Promise.all(events.filter(e => e.eventName === 'ProjectCreated').map(async e => {
      const id = e.args.id as bigint;
      const [project, state, contribution] = await Promise.all([
        at<Omit<Project, 'id' | 'state' | 'contribution'>>('CommunityProjects', 'getProject', [id]), at<number>('CommunityProjects', 'state', [id]),
        account ? at<bigint>('CommunityProjects', 'contributions', [id, account]) : 0n,
      ]);
      return { ...project, id, state, contribution };
    }));
    const consultationsRead = votingAvailable ? Promise.all(events.filter(e => e.contract === 'ClubVoting' && e.eventName === 'ConsultationOpened').map(async e => {
      const id = e.args.id as bigint;
      const [c, state, result, eligible, vote] = await Promise.all([
        at<Omit<Consultation, 'id' | 'state' | 'result' | 'eligible' | 'vote'>>('ClubVoting', 'getConsultation', [id]),
        at<number>('ClubVoting', 'state', [id]), at<number>('ClubVoting', 'result', [id]),
        account ? at<boolean>('ClubVoting', 'isEligible', [id, account]) : false,
        account ? at<number>('ClubVoting', 'voteOf', [id, account]) : 0,
      ]);
      return { ...c, id, state, result, eligible, vote };
    })) : Promise.resolve([]);
    const responsesRead = responsesAvailable ? Promise.all(events.filter(e => e.contract === 'ClubGovernance' && e.eventName === 'CouncilResponseRecorded').map(async e => {
      const id = e.args.responseId as bigint;
      return { ...await at<Omit<CouncilResponse, 'id'>>('ClubGovernance', 'getCouncilResponse', [id]), id };
    })) : Promise.resolve([]);
    const bindingEvents = events.filter(e => e.contract === 'ClubBindingProposals');
    const revisionsRead = bindingProposals ? Promise.all(bindingEvents.filter(e => e.eventName === 'RevisionOpened').map(async e => {
      const id = e.args.id as bigint;
      // Council-phase reads do not depend on the revision; member-phase reads need membersOpenedAt/membershipRevision.
      const [r, councilEligible, councilVote] = await Promise.all([
        at<Omit<BindingRevision, 'id' | 'councilNo' | 'councilEligible' | 'councilVote' | 'memberEligible' | 'memberVote'>>('ClubBindingProposals', 'getRevision', [id]),
        account ? at<boolean>('ClubBindingProposals', 'councilEligible', [id, account]) : false,
        account ? at<number>('ClubBindingProposals', 'councilVoteOf', [id, account]) : 0,
      ]);
      const [memberEligible, memberVote] = await Promise.all([
        account && r.membersOpenedAt ? soulboundMembership ? at<boolean>('ClubBindingProposals', 'isMemberEligible', [id, account]) : at<boolean>('ClubRegistry', 'isEligibleAt', [account, r.membershipRevision, r.membersOpenedAt]) : false,
        account && r.membersOpenedAt ? at<number>('ClubBindingProposals', 'memberVoteOf', [id, account]) : 0,
      ]);
      const councilNo = bindingEvents.filter(log => log.eventName === 'CouncilVote' && log.args.id === id && log.args.support === false).length;
      return { ...r, id, councilNo, councilEligible, councilVote, memberEligible, memberVote };
    })) : Promise.resolve([]);
    const [members, budgets, delegations, operations, projects, consultations, responses, revisions] = await Promise.all([
      membersRead, budgetsRead, delegationsRead, operationsRead, projectsRead, consultationsRead, responsesRead, revisionsRead]);
    const [decimals, tokenSymbol, threshold, version, balance, accounted, reserved, free, surplus, paused, projectBalance, obligations, projectSurplus, projectsPaused, walletBalance] = await take(scalars);
    const monthlyValues = await take(monthlyRead);
    const monthly = monthlyValues ? { fee: monthlyValues[1], period: monthlyValues[0][0], start: monthlyValues[0][1], end: monthlyValues[0][2], graceDays: 10 } : undefined;
    const binding = bindingProposals ? { window: await take(windowRead), revisions } : undefined;
    const lastOpenedAt = await take(lastOpenedRead);
    // Final round: the head and the deployment anchor must still be canonical (both checked at once).
    const [head, anchor] = await Promise.all([client.getBlock({ blockNumber: block.number }), client.getBlock({ blockNumber: BigInt(raw.deploymentBlock) })]);
    if (head.hash !== block.hash || anchor.hash !== raw.deploymentBlockHash) {
      history.clear(); throw new InvalidSnapshotError('La cadena cambió durante la lectura. Actualizá el estado.');
    }
    prepared.commit();
    return { source, binding, monthly, lineage: history.lineage, blockHash: block.hash, instance, responsesAvailable, responses, votingAvailable, consultations, lastOpenedAt, block: block.number, timestamp: block.timestamp, decimals, tokenSymbol, threshold, version, events, members, delegations, operations, projects, walletBalance,
      council: members.some(m => same(m.address, account) && m.council), member: members.some(m => same(m.address, account) && m.active),
      treasury: { balance, accounted, reserved, free, surplus, paused, budgets }, campaigns: { balance: projectBalance, obligations, surplus: projectSurplus, paused: projectsPaused } };
  } catch (error) {
    if (error instanceof BlockNotFoundError) { history.clear(); throw new InvalidSnapshotError('La cadena cambió durante la lectura: bloque ausente.'); }
    if (history.epoch !== epoch && !(error instanceof InvalidSnapshotError))
      throw new InvalidSnapshotError(`Historia invalidada; no hay snapshot actual: ${error instanceof Error ? error.message : String(error)}`);
    throw error;
  }
}
