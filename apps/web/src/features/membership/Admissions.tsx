import { CircleCheck, CircleX, Clock3, Inbox, LockKeyhole, RefreshCw } from 'lucide-react';
import { useEffect, useEffectEvent, useState, type FormEvent, type ReactNode } from 'react';
import { createWalletClient, custom, type Address } from 'viem';
import { useApp } from '../../app/AppProvider';
import { checkWalletAccount } from '../../lib/transactions';
import { AdmissionError, admissionSessionKey, readSession, requestAdmission, secretaryInboxId, storeSession, type Session } from './admissionSession';

type Status = 'none' | 'pending' | 'approved' | 'rejected' | 'active';
type Application = { account: Address; generation: string; firstName: string; lastName: string; birthDate: string; email: string };

const statusDetails = {
  pending: {
    icon: Clock3,
    title: 'Pendiente de revisión',
    description: 'Secretaría tiene que revisar tu solicitud. Podrás pagar la primera cuota cuando la apruebe.',
  },
  rejected: {
    icon: CircleX,
    title: 'Solicitud rechazada',
    description: 'Secretaría rechazó tu solicitud. El pago de la primera cuota sigue bloqueado.',
  },
  approved: {
    icon: CircleCheck,
    title: 'Solicitud aprobada',
    description: 'Pagá la primera cuota para activar tu membresía y emitir tu carnet.',
  },
  active: {
    icon: CircleCheck,
    title: 'Membresía activa',
    description: 'Tu wallet ya tiene membresía.',
  },
};

export function AdmissionStatus({ status, children }: { status: Exclude<Status, 'none'>; children?: ReactNode }) {
  const { icon: Icon, title, description } = statusDetails[status];
  return <div className={`admission-status ${status}`}>
    <Icon size={24} aria-hidden="true" />
    <div className="admission-status-content">
      <div role="status" aria-atomic="true">
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
      {children}
    </div>
  </div>;
}

export function Admissions({ review = false }: { review?: boolean }) {
  const app = useApp();
  const storageKey = admissionSessionKey(app.data?.instance, app.account, review);
  const [savedSession] = useState(() => readSession(storageKey));
  const [restoring, setRestoring] = useState(!!savedSession);
  const [session, setSession] = useState<Session>();
  const token = session?.token ?? '';
  const [status, setStatus] = useState<Status>();
  const [applications, setApplications] = useState<Application[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!session) return;
    const timeout = window.setTimeout(() => {
      storeSession(storageKey);
      setSession(undefined); setStatus(undefined); setApplications([]); setNotice('');
    }, Math.max(0, session.expires - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [session, storageKey]);

  async function load(token: string, signal?: AbortSignal) {
    if (review) {
      const { applications } = await requestAdmission<{ applications: Application[] }>('pending', {}, token, signal);
      if (!signal?.aborted && app.isCurrent(app.identity)) setApplications(applications);
    } else {
      const { status } = await requestAdmission<{ status: Status }>('mine', {}, token, signal);
      if (!signal?.aborted && app.isCurrent(app.identity)) setStatus(status);
      return status;
    }
  }

  function handleError(error: unknown) {
    if (error instanceof AdmissionError && (error.status === 401 || error.status === 403)) {
      storeSession(storageKey);
      setSession(undefined); setStatus(undefined); setApplications([]);
    }
    setError(error instanceof Error ? error.message : 'No se pudo completar la acción.');
  }

  const restoreSession = useEffectEvent(async (saved: Session, signal: AbortSignal) => {
    const current = () => !signal.aborted && app.isCurrent(app.identity);
    try {
      await load(saved.token, signal);
      if (current()) setSession(saved);
    } catch (error) {
      if (current()) handleError(error);
    } finally {
      if (current()) setRestoring(false);
    }
  });

  useEffect(() => {
    if (!savedSession) return;
    const controller = new AbortController();
    void restoreSession(savedSession, controller.signal);
    return () => controller.abort();
  }, [savedSession]);

  async function run(action: () => Promise<unknown>) {
    if (!app.enabled || app.busy || busy) return;
    setBusy(true); setError(''); setNotice('');
    try { await action(); }
    catch (error) {
      if (app.isCurrent(app.identity)) handleError(error);
    } finally { setBusy(false); }
  }

  async function unlock() {
    const account = app.account;
    const provider = window.ethereum;
    if (!account || !provider) return;
    await checkWalletAccount(provider, account);
    const { challenge, message } = await requestAdmission<{ challenge: string; message: string }>('challenge', { account });
    if (!app.isCurrent(app.identity)) return;
    const signer = createWalletClient({ transport: custom(provider) });
    const signature = await signer.signMessage({ account, message });
    if (!app.isCurrent(app.identity)) return;
    const session = await requestAdmission<Session>('session', { challenge, signature });
    if (!app.isCurrent(app.identity)) return;
    await load(session.token);
    if (app.isCurrent(app.identity)) {
      storeSession(storageKey, session);
      setSession(session);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    void run(async () => {
      await requestAdmission('submit', fields, token);
      if (app.isCurrent(app.identity)) setStatus('pending');
    });
  }

  async function consultStatus() {
    const latest = await load(token);
    if (!app.isCurrent(app.identity)) return;
    if (latest === 'approved' || latest === 'active') await app.refresh();
    if (app.isCurrent(app.identity)) {
      setNotice(`Estado consultado a las ${new Date().toLocaleTimeString('es-AR')}.`);
    }
  }

  async function refreshApplications() {
    await load(token);
    if (app.isCurrent(app.identity)) setNotice('Bandeja actualizada.');
  }

  async function decide(application: Application, approve: boolean) {
    const { account, generation } = application;
    if (approve) {
      await requestAdmission('check', { account, generation }, token);
      if (!app.isCurrent(app.identity)) return;
      if (!await app.send('ClubRegistry', 'approveAdmission', [account], 'Aprobar solicitud de ingreso')) return;
    } else {
      await requestAdmission('reject', { account, generation }, token);
    }
    if (!app.isCurrent(app.identity)) return;
    setApplications(current => current.filter(row => row.account !== account));
    setNotice(approve ? 'Solicitud aprobada. La wallet ya puede pagar la primera cuota.' : 'Solicitud rechazada.');
  }

  const disabled = busy || app.busy || !app.enabled;
  const applicantStatus = !review && token && status && status !== 'none' ? status : undefined;
  return <section id={review ? secretaryInboxId : undefined} tabIndex={review ? -1 : undefined} className={review ? 'admissions admissions-review' : 'admissions'} aria-label={review ? 'Solicitudes de ingreso' : 'Mi solicitud de ingreso'}>
    {review ? <div className="admissions-review-header">
      <div className="admissions-review-title"><Inbox size={22} aria-hidden="true" /><h3>Solicitudes de ingreso</h3></div>
      {token && <>
        <span className="member-chip neutral">{applications.length} {applications.length === 1 ? 'pendiente' : 'pendientes'}</span>
        <button type="button" className="secondary" disabled={disabled} onClick={() => void run(refreshApplications)}><RefreshCw size={16} aria-hidden="true" />Actualizar solicitudes</button>
      </>}
    </div> : <h4>Mi solicitud de ingreso</h4>}
    {restoring ? <p role="status">Recuperando la sesión de tu wallet…</p> : !token ? <>
      {review ? <div className="admissions-review-access">
        <LockKeyhole size={22} aria-hidden="true" />
        <div>
          <strong>Acceso privado de Secretaría</strong>
          <p>La firma demuestra que controlás la wallet de Secretaría y habilita el acceso a los datos personales durante una hora. Firmar el mensaje es gratis.</p>
        </div>
        <button type="button" disabled={disabled} onClick={() => void run(unlock)}>Abrir bandeja de solicitudes</button>
      </div> : <>
        <p>Verificá tu wallet con una firma para enviar una solicitud o consultar su estado.</p>
        <button type="button" disabled={disabled} onClick={() => void run(unlock)}>Verificar mi wallet</button>
      </>}
    </> : review ? <>
      {applications.length === 0 ? <p className="admission-empty">No hay solicitudes pendientes.</p> : <ul className="admission-list">{applications.map(application => <li key={application.account}>
        <h4>{application.firstName} {application.lastName}</h4>
        <dl>
          <div><dt>Wallet</dt><dd><code>{application.account}</code></dd></div>
          <div><dt>Fecha de nacimiento</dt><dd><time dateTime={application.birthDate}>{application.birthDate.split('-').reverse().join('/')}</time></dd></div>
          <div><dt>Email</dt><dd>{application.email}</dd></div>
        </dl>
        <div className="admission-actions">
          <button type="button" disabled={disabled} onClick={() => void run(() => decide(application, true))}><CircleCheck size={17} aria-hidden="true" />Aprobar solicitud</button>
          <button type="button" className="secondary admission-reject" disabled={disabled} onClick={() => void run(() => decide(application, false))}><CircleX size={17} aria-hidden="true" />Rechazar solicitud</button>
        </div>
      </li>)}</ul>}
    </> : status === 'none' ? <form aria-label="Solicitud de ingreso" onSubmit={submit} autoComplete="off">
      <p>Secretaría revisará estos datos de forma privada. Usá datos ficticios en esta demo.</p>
      <fieldset disabled={disabled} className="admission-fields">
        <label>Nombre<input name="firstName" required maxLength={80} /></label>
        <label>Apellido<input name="lastName" required maxLength={80} /></label>
        <label>Fecha de nacimiento<input name="birthDate" type="date" required max={new Date().toISOString().slice(0, 10)} /></label>
        <label>Email<input name="email" type="email" required maxLength={254} /></label>
        <button type="submit">Enviar solicitud</button>
      </fieldset>
    </form> : applicantStatus && <AdmissionStatus status={applicantStatus}>
      <div className="admission-status-actions">
        <button type="button" className="secondary" disabled={disabled} onClick={() => void run(consultStatus)}><RefreshCw size={16} aria-hidden="true" />Consultar estado de solicitud</button>
        <span role="status">{busy ? 'Consultando el estado de tu solicitud…' : notice}</span>
      </div>
    </AdmissionStatus>}
    {busy && !applicantStatus && <p role="status">Procesando solicitud…</p>}
    {notice && !applicantStatus && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
