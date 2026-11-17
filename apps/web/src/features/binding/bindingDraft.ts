import type { Address } from 'viem';
import { address, amount, format } from '../../lib/amounts';
import { contracts, same, type BindingRevision, type Snapshot } from '../../lib/chain';
import type { TxState } from '../../lib/transactions';
import { bindingMarkdown } from './bindingContent';

export const bindingStates = ['Desconocida', 'Consejo', 'Publicación', 'Votación de socios', 'Rechazada', 'Cancelada', 'Sin quórum', 'Aprobada', 'Ejecutada', 'Vencida'];
export const bindingOpenTask = 'Abrir propuesta';
export const canReviseBinding = (revision?: BindingRevision) => !!revision && [4, 5, 6, 8, 9].includes(revision.state);
export const spendSections = [
  ['motivation', 'Motivación'],
  ['destination', 'Destino de los fondos'],
  ['outcome', 'Resultado esperado'],
] as const;
export type SpendFields = Record<'title' | 'category' | 'recipient' | 'amount' | typeof spendSections[number][0], string>;
export type SpendErrors = Partial<Record<keyof SpendFields, string>>;
type Payment = BindingRevision['payment'];
export type BindingReview = {
  fields: SpendFields;
  content: Awaited<ReturnType<typeof bindingMarkdown>>;
  payment: Payment;
};
export type BindingSubmission = { author: Address; sinceBlock: bigint; tx: TxState };
export type BindingDraft = { step: number; selected: boolean; fields: SpendFields; review?: BindingReview; submission?: BindingSubmission; error?: string };

export const emptyBindingDraft: BindingDraft = {
  step: 0, selected: false,
  fields: { title: '', category: '', recipient: '', amount: '', motivation: '', destination: '', outcome: '' },
};

export function validateSpend(fields: SpendFields, data: Snapshot) {
  const errors: SpendErrors = {};
  if (!/^\S/.test(fields.title) || /[\r\n]/.test(fields.title)) errors.title = 'Ingresá un título de una sola línea que empiece con texto.';
  for (const [field, label] of spendSections) {
    if (!fields[field].trim()) errors[field] = `Completá «${label}».`;
  }
  const category = data.treasury.budgets.find(b => b.id === fields.category)?.id;
  if (!category) errors.category = 'Elegí una categoría presupuestaria existente.';
  let recipient: Address | undefined;
  try {
    recipient = address(fields.recipient);
    if (same(recipient, contracts.ClubTreasury.address)) errors.recipient = 'Elegí un destinatario distinto de Tesorería.';
  } catch {
    errors.recipient = 'Ingresá una dirección válida, distinta de cero (0x y 40 caracteres hexadecimales).';
  }
  let units: bigint | undefined;
  try { units = amount(fields.amount, data.decimals); }
  catch (error) { errors.amount = (error as Error).message; }

  const payment = category && recipient && units !== undefined && !Object.keys(errors).length
    ? { category, recipient, amount: units } : undefined;
  return { errors, payment };
}

export function spendMarkdown(fields: SpendFields) {
  return [`# ${fields.title}`, ...spendSections.map(([field, label]) => `## ${label}\n${fields[field]}`)].join('\n\n') + '\n';
}

export function displaySpend(value: bigint, data: Snapshot) {
  const [whole, fraction] = format(value, data.decimals).split('.');
  return `${BigInt(whole).toLocaleString('es-AR')}${fraction ? ',' + fraction : ''} ${data.tokenSymbol.toUpperCase()}`;
}

export function openedBinding(data: Snapshot, proposalId: bigint, review: BindingReview, submission: BindingSubmission) {
  const { tx, author, sinceBlock } = submission;
  if (tx.status !== 'confirmed' && !tx.uncertain) return;
  const { digest } = review.content;
  const { category, recipient, amount } = review.payment;
  const events = data.events.filter(event => event.contract === 'ClubBindingProposals' && event.eventName === 'RevisionOpened'
    && (tx.hash ? same(event.transactionHash, tx.hash) : event.blockNumber > sinceBlock)
    && same(String(event.args.author), author) && event.args.digest === digest && event.args.category === category
    && same(String(event.args.recipient), recipient) && event.args.amount === amount
    && (!proposalId || event.args.proposalId === proposalId));
  if (events.length !== 1) return;
  const event = events[0];
  const revision = data.binding?.revisions.find(r => r.id === event.args.id && r.proposalId === event.args.proposalId);
  if (revision) return { revision, hash: event.transactionHash };
}

export function downloadBinding(content: BindingReview['content']) {
  const url = URL.createObjectURL(new Blob([content.bytes], { type: 'text/markdown' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `dafc-${content.digest.slice(2)}.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
