// Builds deployments/sepolia.json: public Sepolia addresses + ABIs/build hashes from this repository's export.
// Usage: node scripts/sepolia/manifest.mjs [path/to/env-file]
// The env file only needs the public VITE_DAFC_* address and deployment-block values. RPC URLs and keys are ignored.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const envPath = process.argv[2] ?? `${root}apps/web/.env.sepolia.local`;
const env = Object.fromEntries(readFileSync(envPath, 'utf8').split(/\r?\n/)
  .map(line => line.trim()).filter(line => line && !line.startsWith('#') && line.includes('='))
  .map(line => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]));

const vars = {
  ClubGovernance: 'VITE_DAFC_GOVERNANCE', ClubRegistry: 'VITE_DAFC_REGISTRY', ClubTreasury: 'VITE_DAFC_TREASURY',
  CommunityProjects: 'VITE_DAFC_PROJECTS', MockToken: 'VITE_DAFC_TOKEN', ClubVoting: 'VITE_DAFC_VOTING',
  ClubBindingProposals: 'VITE_DAFC_BINDING_PROPOSALS', ClubMembership: 'VITE_DAFC_MEMBERSHIP', ClubEligibility: 'VITE_DAFC_ELIGIBILITY',
};
const local = JSON.parse(readFileSync(`${root}deployments/localhost.json`, 'utf8'));
const problems = [];
const contracts = Object.fromEntries(Object.entries(vars).map(([name, key]) => {
  const address = env[key] ?? '';
  if (!/^0x[\da-fA-F]{40}$/.test(address) || /^0x0{40}$/i.test(address)) problems.push(`${key} debe ser una dirección no nula.`);
  const source = local.contracts[name];
  if (!source) problems.push(`localhost.json no contiene ABI de ${name}.`);
  return [name, { address, abi: source?.abi, buildHash: source?.buildHash }];
}));
const deploymentBlock = env.VITE_DAFC_DEPLOYMENT_BLOCK ?? '';
const deploymentBlockHash = env.VITE_DAFC_DEPLOYMENT_BLOCK_HASH ?? '';
if (!/^\d+$/.test(deploymentBlock)) problems.push('VITE_DAFC_DEPLOYMENT_BLOCK inválido.');
if (!/^0x[\da-fA-F]{64}$/.test(deploymentBlockHash) || /^0x0{64}$/i.test(deploymentBlockHash)) problems.push('VITE_DAFC_DEPLOYMENT_BLOCK_HASH inválido.');
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

const manifest = {
  schemaVersion: local.schemaVersion,
  chainId: 11155111,
  networkName: 'Sepolia',
  status: 'ready',
  deploymentBlock,
  deploymentBlockHash,
  capabilities: local.capabilities,
  categories: local.categories,
  accounts: {},
  contracts,
};
writeFileSync(`${root}deployments/sepolia.json`, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`deployments/sepolia.json escrito (schema ${manifest.schemaVersion}, bloque ${deploymentBlock}).`);
