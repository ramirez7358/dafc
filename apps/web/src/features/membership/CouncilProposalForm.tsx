import { useId, useState } from 'react';
import { Users } from 'lucide-react';
import { keccak256, toBytes } from 'viem';
import { useApp } from '../../app/AppProvider';
import { useRouter } from '../../app/router';
import { address, amount, date } from '../../lib/amounts';
import { propose } from '../../lib/capabilities';
import { manifest, type Snapshot } from '../../lib/chain';
import { ActionForm, Field, value, type Actions } from '../../lib/ui';

const actionGroups = [
  { label: 'Presupuestos', actions: [
    ['proposeAllocateBudget', 'Asignar presupuesto'],
    ['proposeReleaseBudget', 'Liberar presupuesto'],
    ['proposeReallocateBudget', 'Reasignar presupuesto'],
    ['proposeRecognizeSurplus', 'Reconocer excedente'],
    ['proposeCreateCategory', 'Crear categoría'],
  ] },
  { label: 'Permisos', actions: [
    ['proposeGrantDelegate', 'Otorgar delegación'],
    ['proposeRevokeDelegate', 'Revocar delegación'],
  ] },
  { label: 'Membresía y consejo', actions: [
    ['proposeAddMember', 'Incorporar socio'],
    ['proposeRemoveMember', 'Dar de baja socio'],
    ['proposeReplaceCouncil', 'Reemplazar consejero'],
    ['proposeSetThreshold', 'Cambiar umbral'],
  ] },
  { label: 'Campañas', actions: [['proposeCreateProject', 'Crear campaña']] },
  { label: 'Pausas', actions: [
    ['proposeSetTreasuryPaused', 'Pausa de tesorería'],
    ['proposeSetProjectsPaused', 'Pausa de campañas'],
  ] },
] as const;

export function CouncilProposalForm({ data, send, disabled, standalone = false }: Pick<Actions, 'send'> & { data: Snapshot; disabled: boolean; standalone?: boolean }) {
  const { url } = useRouter();
  const amountLabelId = useId();
  const [requested, setRequested] = useState(() => new URL(url, window.location.origin).searchParams.get('accion'));
  const groups = actionGroups.map(group => ({
    ...group,
    actions: group.actions.filter(([fn]) => fn !== 'proposeAddMember' || !data.monthly),
  }));
  const group = groups.find(group => group.actions.some(([fn]) => fn === requested)) ?? groups[0];
  const [action, title] = group.actions.find(([fn]) => fn === requested) ?? actionGroups[0].actions[0];
  const reallocating = action === 'proposeReallocateBudget';
  const granting = action === 'proposeGrantDelegate';
  const delegating = granting || action === 'proposeRevokeDelegate';
  const creatingCampaign = action === 'proposeCreateProject';
  const replacing = action === 'proposeReplaceCouncil';
  const budgetAmount = ['proposeAllocateBudget', 'proposeReleaseBudget', 'proposeReallocateBudget', 'proposeRecognizeSurplus'].includes(action);
  const hasCategory = (budgetAmount && action !== 'proposeRecognizeSurplus') || delegating;
  const hasAccount = delegating || creatingCampaign || replacing || action === 'proposeAddMember' || action === 'proposeRemoveMember';
  const amountLabel = granting ? 'Límite por operación' : creatingCampaign ? 'Meta exacta' : standalone ? 'Importe' : 'Importe de la acción';
  const accountLabel = creatingCampaign ? 'Beneficiario fijo'
    : standalone && replacing ? 'Cuenta del consejero actual'
    : standalone && delegating ? 'Cuenta delegada' : 'Cuenta de la acción';

  function categorySelect(name: string, label: string) {
    return <label>{label}<select name={name} aria-label={label}>{data.treasury.budgets.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>;
  }

  async function submit(form: FormData) {
    const account = (key: string) => address(value(form, key));
    const tokenAmount = () => amount(value(form, 'amount'), data.decimals);
    const category = value(form, 'category');
    const deadline = () => {
      const timestamp = BigInt(Math.floor(new Date(value(form, 'deadline')).getTime() / 1000));
      if (timestamp <= data.timestamp) throw Error(`La fecha debe ser futura respecto del bloque de ${manifest.networkName}.`);
      return timestamp;
    };
    let args: unknown[];
    switch (action) {
      case 'proposeAllocateBudget':
      case 'proposeReleaseBudget':
        args = [category, tokenAmount()]; break;
      case 'proposeReallocateBudget':
        args = [category, value(form, 'destination'), tokenAmount()]; break;
      case 'proposeRecognizeSurplus':
        args = [tokenAmount()]; break;
      case 'proposeGrantDelegate':
        args = [account('account'), category, tokenAmount(), deadline()]; break;
      case 'proposeRevokeDelegate':
        args = [account('account'), category]; break;
      case 'proposeSetTreasuryPaused':
      case 'proposeSetProjectsPaused':
        args = [value(form, 'paused') === 'true']; break;
      case 'proposeCreateProject':
        args = [account('account'), tokenAmount(), deadline()]; break;
      case 'proposeReplaceCouncil':
        args = [account('account'), account('replacement')]; break;
      case 'proposeSetThreshold':
        args = [Number(value(form, 'threshold'))]; break;
      case 'proposeCreateCategory':
        args = [keccak256(toBytes(value(form, 'name')))]; break;
      case 'proposeAddMember':
      case 'proposeRemoveMember':
        args = [account('account')]; break;
    }
    await send('ClubGovernance', action, args);
  }

  return <>
    {standalone && <div className="proposal-card-heading"><h3>Preparar propuesta</h3><span className="proposal-tag">{group.label}</span></div>}
    <label>Acción a proponer
      <select aria-label="Acción a proponer" value={action} onChange={event => setRequested(event.target.value)}>
        {groups.map(group => <optgroup key={group.label} label={group.label}>
          {group.actions.map(([fn, label]) => <option key={fn} value={fn}>{label}</option>)}
        </optgroup>)}
      </select>
    </label>
    <ActionForm key={action} title={title} submit="Proponer acción" disabled={disabled} onSubmit={submit} showHeading={!standalone}>
      <div className="proposal-fields" data-action={action}>
        {hasCategory && categorySelect('category', !standalone ? 'Categoría de la acción' : reallocating ? 'Categoría de origen' : 'Categoría')}
        {reallocating && categorySelect('destination', 'Categoría destino')}
        {hasAccount && <Field name="account" label={accountLabel} placeholder="0x…" />}
        {replacing && <Field name="replacement" label={standalone ? 'Cuenta del nuevo consejero' : 'Nuevo consejero'} placeholder="0x…" />}
        {(budgetAmount || granting || creatingCampaign) && (standalone ? <label>
          <span id={amountLabelId}>{amountLabel}</span>
          <span className="proposal-amount">
            <input name="amount" required placeholder={data.decimals ? '0.00' : '0'} autoComplete="off"
              aria-labelledby={amountLabelId} aria-describedby={`${amountLabelId}-unit`} />
            <span id={`${amountLabelId}-unit`}>mock</span>
          </span>
        </label> : <Field name="amount" label={amountLabel} />)}
        {(granting || creatingCampaign) && <>
          <Field name="deadline" label="Vencimiento (hora local)" type="datetime-local" />
          <small>Reloj actual de {manifest.networkName}: {date(data.timestamp)}.</small>
        </>}
        {(action === 'proposeSetTreasuryPaused' || action === 'proposeSetProjectsPaused') && <label>Estado solicitado
          <select name="paused" aria-label="Estado solicitado"><option value="true">Pausar</option><option value="false">Reanudar</option></select>
        </label>}
        {action === 'proposeSetThreshold' && <label>Umbral solicitado
          <select name="threshold" aria-label="Umbral solicitado"><option value="2">2 de 3</option><option value="3">3 de 3</option></select>
        </label>}
        {action === 'proposeCreateCategory' && <Field name="name" label="Etiqueta genérica de categoría" />}
      </div>
    </ActionForm>
  </>;
}

export function AdministrativeProposal({ data, send, enabled, busy }: Actions & { data: Snapshot }) {
  const capability = propose(useApp());
  return <>
    {!capability.allowed && <p className="notice" role="status">{capability.reason}</p>}
    <div className="administrative-proposal">
      <div className="card proposal-card">
        <CouncilProposalForm data={data} send={send} disabled={!enabled || busy || !capability.allowed} standalone />
      </div>
      <aside className="card proposal-approval" aria-labelledby="proposal-approval-title">
        <span className="proposal-tag">Versión {String(data.version)}</span>
        <h3 id="proposal-approval-title"><Users size={22} aria-hidden="true" />Aprobación del consejo</h3>
        <p><strong>{data.threshold} de 3</strong> aprobaciones requeridas</p>
      </aside>
    </div>
    <p className="proposal-note">Presentar una propuesta cuenta como 0 aprobaciones.</p>
  </>;
}
