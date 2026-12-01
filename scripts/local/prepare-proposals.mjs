// Editorial public copies only. No transactions, votes, publishing service or authority.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { keccak256 } from 'viem';
import { client, load, read, root } from './common.mjs';
const m = await load();
if (m.status !== 'ready') throw Error('Complete demo:local first');
const block = await client.getBlock();
const context = { chainId: String(m.chainId), governance: m.contracts.ClubGovernance.address, voting: m.contracts.ClubVoting.address,
  deploymentBlock: m.deploymentBlock, deploymentBlockHash: m.deploymentBlockHash };
const directory = `proposals/published/${m.deploymentBlockHash.slice(2)}/${block.hash.slice(2, 18)}`;
await mkdir(`${root}deployments/content/${directory}`, { recursive: true });
const id = label => keccak256(new TextEncoder().encode(label));
const calendar = { schemaVersion: 1, proposalId: id('DAFC calendario publico'), version: 1, previous: null, context,
  title: 'Calendario comunitario', motivation: 'Falta una referencia pública genérica de horarios.', objective: 'Facilitar la coordinación de uso de cancha.',
  alternatives: [{ id: 'status-quo', description: 'Conservar la coordinación actual.' }, { id: 'calendario', description: 'Publicar horarios genéricos sin datos personales.' }],
  risks: ['Los horarios pueden quedar desactualizados.'], expectedResult: 'Una referencia pública de horarios genéricos.',
  successCriteria: ['La comunidad puede consultar el calendario publicado.'], authorship: 'Sugerencia de socio', spending: null };
const equipment = { ...calendar, proposalId: id('DAFC equipamiento publico'), title: 'Equipamiento comunitario',
  motivation: 'Se necesita equipamiento genérico para entrenamientos.', objective: 'Ampliar el material disponible.',
  alternatives: [{ id: 'status-quo', description: 'Mantener el equipamiento actual.' }, { id: 'equipamiento', description: 'Solicitar equipamiento por el cauce presupuestario habitual.' }],
  risks: ['El costo solicitado puede cambiar.'], expectedResult: 'Disponibilidad de material comunitario.', successCriteria: ['La comunidad puede revisar el material disponible; sin oráculo contractual.'],
  spending: { amount: '120000000', token: m.contracts.MockToken.address, decimals: Number(await read(m, 'MockToken', 'decimals')), category: m.categories.Equipamiento,
    budgetReference: { treasury: m.contracts.ClubTreasury.address, blockNumber: String(block.number), blockHash: block.hash, remainingBudget: String(await client.readContract({ ...m.contracts.ClubTreasury, functionName: 'remainingBudget', args: [m.categories.Equipamiento], blockNumber: block.number })) } } };
const catalog = {};
async function copy(name, proposal) {
  const bytes = `${JSON.stringify(proposal, null, 2)}\n`;
  const path = `${directory}/${name}.json`;
  try { await writeFile(`${root}deployments/content/${path}`, bytes, { flag: 'wx' }); }
  catch (e) { if (e.code !== 'EEXIST' || await readFile(`${root}deployments/content/${path}`, 'utf8') !== bytes) throw e; }
  const entry = { path, uri: `https://127.0.0.1:${process.env.DAFC_CONTENT_PORT ?? '19443'}/${path}`, hash: keccak256(new TextEncoder().encode(bytes)), title: proposal.title };
  catalog[name] = entry; return entry;
}
await copy('calendar-v1', calendar);
const v1 = await copy('equipment-v1', equipment);
await copy('equipment-v2', { ...equipment, version: 2, previous: { version: 1, contentHash: v1.hash, uri: v1.uri }, spending: { ...equipment.spending, amount: '150000000' }, expectedResult: 'Disponibilidad ampliada de material comunitario.' });
// Discovery aid, never an authenticated registry. Published byte copies above are not overwritten.
await writeFile(`${root}deployments/content/proposals/demo-index.json`, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(JSON.stringify(catalog, null, 2));
