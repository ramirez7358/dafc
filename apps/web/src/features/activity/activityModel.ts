import { type ActivityEvent, type ContractName } from '../../lib/chain';

// Categories identify the emitting contract, not the text or business target.
export const activityModules = {
  decisiones: { label: 'Decisiones', contracts: ['ClubGovernance', 'ClubVoting', 'ClubBindingProposals'] },
  campanas: { label: 'Campañas', contracts: ['CommunityProjects'] },
  tesoreria: { label: 'Tesorería', contracts: ['ClubTreasury', 'MockToken'] },
  membresias: { label: 'Membresías', contracts: ['ClubRegistry', 'ClubMembership', 'ClubEligibility'] },
} satisfies Record<string, { label: string; contracts: ContractName[] }>;
export type ActivityModule = keyof typeof activityModules;
export function eventModule(event: ActivityEvent): ActivityModule {
  return (Object.keys(activityModules) as ActivityModule[]).find(key => (activityModules[key].contracts as string[]).includes(event.contract))!;
}
export const eventKey = (e: ActivityEvent) => `${e.transactionHash.toLowerCase()}:${e.logIndex}`;
export function newestFirst(a: ActivityEvent, b: ActivityEvent) {
  if (a.blockNumber !== b.blockNumber) return a.blockNumber > b.blockNumber ? -1 : 1;
  // logIndex is global within an EVM block, so it also orders transactions.
  return b.logIndex - a.logIndex || eventKey(a).localeCompare(eventKey(b));
}
export const blockDate = (timestamp: bigint) => new Date(Number(timestamp) * 1000).toLocaleString('es-AR', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' }) + ' UTC';
