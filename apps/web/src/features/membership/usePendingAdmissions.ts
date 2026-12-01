import { useEffect, useState } from 'react';
import { useApp } from '../../app/AppProvider';
import { same } from '../../lib/chain';
import { admissionSessionKey, readSession, requestAdmission } from './admissionSession';

export function usePendingAdmissions() {
  const { data, account, enabled, lastRead } = useApp();
  const isSecretary = enabled && same(data?.admission?.secretary, account);
  const key = isSecretary ? admissionSessionKey(data?.instance, account, true) : undefined;
  const [result, setResult] = useState<{ key: string; count: number }>();

  useEffect(() => {
    if (!key) return;
    const session = readSession(key);
    if (!session) {
      setResult(undefined);
      return;
    }
    const controller = new AbortController();
    const expire = window.setTimeout(() => {
      controller.abort();
      setResult(undefined);
    }, session.expires - Date.now());
    void requestAdmission<{ count: number }>('pending-count', {}, session.token, controller.signal).then(
      ({ count }) => { if (!controller.signal.aborted) setResult({ key, count }); },
      () => { if (!controller.signal.aborted) setResult(undefined); },
    );
    return () => {
      controller.abort();
      window.clearTimeout(expire);
    };
  }, [key, lastRead]);

  const count = key && result?.key === key ? result.count : undefined;
  const description = count === undefined ? 'Consultá los pendientes en la bandeja privada de Secretaría.'
    : count === 1 ? '1 solicitud requiere tu revisión.' : `${count} solicitudes requieren tu revisión.`;
  return { isSecretary, count, description };
}
