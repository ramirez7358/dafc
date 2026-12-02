import { createContext, useContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { ProposalEntry } from '../features/voting/proposal';
import type { BindingDraft } from '../features/binding/bindingDraft';
import type { Address } from 'viem';
import { InvalidSnapshotError, RefreshQueue, retryTransientHeaderRead } from '../lib/snapshotStore';
import { client, indexer, loadSnapshot, manifest, type Snapshot } from '../lib/chain';
import { transact, txError, type Provider, type Send, type TxState } from '../lib/transactions';

export interface FlowDraft { amount: string; recipient?: string; category?: string; reviewed?: boolean; allowance?: bigint; review?: { block: bigint; balance?: bigint; remaining?: bigint; limit?: bigint; expiresAt?: bigint }; done?: boolean }
interface AppState {
  proposalEntries: ProposalEntry[]; rememberProposal: (entry: ProposalEntry) => void;
  bindingDrafts: Record<string, BindingDraft>; setBindingDraft: (key: string, draft: BindingDraft) => void;
  flows: Record<string, FlowDraft>; setFlow: (id: string, draft: FlowDraft) => void; identity: number; isCurrent: (id: number) => boolean;
  lastRead?: number; data?: Snapshot; account?: Address; network?: number; error: string; walletError: string;
  tx: TxState; refreshing: boolean; busy: boolean; enabled: boolean;
  reconcileTx: (previous: TxState, result: TxState) => void;
  refresh: (replace?: boolean) => Promise<void>; connect: () => void; send: Send;
  switchNetwork: () => Promise<void>; switchingNetwork: boolean;
}
const Context = createContext<AppState | undefined>(undefined);
export function useApp() {
  const state = useContext(Context);
  if (!state) throw Error('AppProvider requerido');
  return state;
}
export function AppProvider({ children }: { children: ReactNode }) {
  const [proposalEntries, setProposalEntries] = useState<ProposalEntry[]>([]);
  const rememberProposal = useCallback((entry: ProposalEntry) => setProposalEntries(old => old.some(e => e.hash === entry.hash && e.consultationId === entry.consultationId) ? old : [...old, entry]), []);
  const [flows, setFlows] = useState<Record<string, FlowDraft>>({});
  const [bindingDrafts, setBindingDrafts] = useState<Record<string, BindingDraft>>({});
  const setBindingDraft = useCallback((key: string, draft: BindingDraft) => setBindingDrafts(current => ({ ...current, [key]: draft })), []);
  const bindingInFlight = Object.values(bindingDrafts).some(({ submission }) =>
    !!submission && (!!submission.tx.uncertain || ['validating', 'signing', 'pending'].includes(submission.tx.status)));
  useEffect(() => {
    if (!bindingInFlight) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [bindingInFlight]);
  const identityRef = useRef(0);
  const [identity, setIdentity] = useState(0);
  const invalidateFlows = (clear = true) => { setFlows(current => clear ? {} : Object.fromEntries(Object.entries(current).map(([id, draft]) => [id, { ...draft, reviewed: false, allowance: undefined }]))); setIdentity(++identityRef.current); };
  const [lastRead, setLastRead] = useState<number>();
  const [storedData, setData] = useState<Snapshot>();
  const [dataWallet, setDataWallet] = useState('');
  const [account, setAccount] = useState<Address>();
  const [network, setNetwork] = useState<number>();
  const walletKey = `${account ?? 'public'}:${network ?? ''}`;
  const data = dataWallet === walletKey ? storedData : undefined;
  const [error, setError] = useState('');
  const [walletError, setWalletError] = useState('');
  const [switchingNetwork, setSwitchingNetwork] = useState(false);
  const switching = useRef(false);
  const [tx, setTx] = useState<TxState>({ status: 'idle', message: '' });
  const reconcileTx = useCallback((previous: TxState, result: TxState) =>
    setTx(current => current === previous ? { ...current, ...result } : current), []);
  const [refreshing, setRefreshing] = useState(false);
  const [settling, setSettling] = useState(false);
  const generation = useRef(0);
  const walletGeneration = useRef(0);
  const sending = useRef(false);
  const busy = settling || tx.status === 'validating' || tx.status === 'signing' || tx.status === 'pending';
  const queue = useRef(new RefreshQueue());
  const currentWallet = useRef({ account, network });
  currentWallet.current = { account, network };
  const lastSnapshot = useRef<Snapshot | undefined>(undefined);
  const readingBlocked = useRef(true);
  const refresh = useCallback((replace = false) => {
    const request = generation.current;
    const wallet = currentWallet.current;
    return queue.current.run(async () => {
      if (request !== generation.current) return;
      readingBlocked.current = true; setRefreshing(true);
      try {
        const next = await retryTransientHeaderRead(() => loadSnapshot(wallet.account));
        if (request === generation.current) {
          const previous = lastSnapshot.current;
          if (previous && (previous.instance !== next.instance || previous.lineage !== next.lineage)) { invalidateFlows(); setProposalEntries([]); }
          lastSnapshot.current = next;
          setDataWallet(`${wallet.account ?? 'public'}:${wallet.network ?? ''}`); setData(next); setLastRead(Date.now()); setError(''); readingBlocked.current = false;
        }
      } catch (e) {
        if (request === generation.current) {
          if (e instanceof InvalidSnapshotError) { setData(undefined); setProposalEntries([]); }
          invalidateFlows(false); setError(e instanceof Error ? e.message : String(e));
        }
      } finally { if (request === generation.current) setRefreshing(false); }
    }, replace);
  }, []);
  useEffect(() => {
    ++generation.current; readingBlocked.current = true;
    setData(undefined); setLastRead(undefined); setError('');
    void refresh(true);
    return () => { ++generation.current; readingBlocked.current = true; };
  }, [account, network, refresh]);
  const snapshotBlock = useRef<bigint | undefined>(undefined);
  snapshotBlock.current = data?.block;
  useEffect(() => {
    if (manifest.chainId === 31337) {
      const timer = setInterval(() => void refresh(), 10000);
      return () => { clearInterval(timer); ++generation.current; };
    }
    // Sepolia: no RPC polling (free RPCs rate-limit). With the indexer, ask its CDN-cached endpoint every 30 s
    // whether any club log landed after the current snapshot, and refresh only then.
    const source = indexer;
    if (!source) return;
    const timer = setInterval(async () => {
      const block = snapshotBlock.current;
      if (block === undefined || document.hidden) return;
      try { if (await source.hasLogsAfter(block, await source.meta())) void refresh(); } catch { /* manual refresh still works */ }
    }, 30000);
    return () => clearInterval(timer);
  }, [refresh]);
  const syncWallet = useCallback(async (provider: Provider, request = false) => {
    const walletRequest = ++walletGeneration.current;
    try {
      const accounts = await provider.request({ method: request ? 'eth_requestAccounts' : 'eth_accounts' });
      const chain = await provider.request({ method: 'eth_chainId' });
      if (walletRequest !== walletGeneration.current) return;
      setAccount(accounts[0]); setNetwork(Number(chain)); setWalletError('');
    } catch (e) { if (walletRequest === walletGeneration.current) { setAccount(undefined); setNetwork(undefined); setWalletError(txError(e).message); } }
  }, []);
  useEffect(() => {
    const provider = window.ethereum;
    if (!provider) return;
    void syncWallet(provider);
    const change = () => { invalidateFlows(); readingBlocked.current = true; ++generation.current; setData(undefined); setAccount(undefined); setNetwork(undefined); void syncWallet(provider); };
    const disconnect = () => { invalidateFlows(); readingBlocked.current = true; ++walletGeneration.current; ++generation.current; setData(undefined); setAccount(undefined); setNetwork(undefined); };
    provider.on?.('accountsChanged', change); provider.on?.('chainChanged', change); provider.on?.('disconnect', disconnect);
    return () => { provider.removeListener?.('accountsChanged', change); provider.removeListener?.('chainChanged', change); provider.removeListener?.('disconnect', disconnect); };
  }, [syncWallet]);
  const enabled = !!account && network === client.chain.id && !!data && !error;
  const refreshLatest = useRef(refresh);
  refreshLatest.current = refresh;
  const send: Send = async (name, fn, args = [], task = `${name} · ${fn}`, observe) => {
    if (!window.ethereum || !account || sending.current) return false;
    if (identity !== identityRef.current) {
      setTx({ status: 'error', task, account, message: 'La identidad de esta preparación cambió. Revisá nuevamente la acción con la cuenta y lectura actuales.' });
      return false;
    }
    sending.current = true; setSettling(true);
    try {
      // Use current refs rather than the render that created an async form callback.
      // A periodic refresh may start during an explicit form's async preflight.
      // Wait for it; never silently discard that intent or sign against stale data.
      if (readingBlocked.current) await refreshLatest.current();
      if (readingBlocked.current || identity !== identityRef.current
        || currentWallet.current.network !== client.chain.id
        || currentWallet.current.account?.toLowerCase() !== account.toLowerCase()) {
        setTx({ status: 'error', task, account, message: 'La cuenta, red o lectura cambió durante la preparación. Actualizá el estado y revisá nuevamente la acción.' });
        return false;
      }
      const success = await transact(window.ethereum, account, name, fn, args, state => {
        const next = { ...state, task, account };
        setTx(next);
        observe?.(next);
      });
      await refreshLatest.current(true);
      return success;
    }
    finally { sending.current = false; setSettling(false); }
  };
  const connect = () => window.ethereum ? void syncWallet(window.ethereum, true) : setWalletError(`No se detectó wallet EIP-1193. Instalá una wallet y configurá ${manifest.networkName}.`);
  const switchNetwork = async () => {
    const provider = window.ethereum;
    if (!provider || switching.current || sending.current || busy) return;
    const { id, name, nativeCurrency } = client.chain;
    const chainId = `0x${id.toString(16)}` as const;
    const walletRequest = walletGeneration.current;
    switching.current = true;
    setSwitchingNetwork(true);
    setWalletError('');
    try {
      try {
        await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
      } catch (error) {
        if ((error as { code?: number } | null)?.code !== 4902) throw error;
        await provider.request({
          method: 'wallet_addEthereumChain',
          params: [{ chainId, chainName: name, rpcUrls: [manifest.rpcUrl], nativeCurrency }],
        });
        if (Number(await provider.request({ method: 'eth_chainId' })) !== id) {
          await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
        }
      }
      if (walletRequest === walletGeneration.current) {
        invalidateFlows();
        readingBlocked.current = true;
        await syncWallet(provider);
      }
    } catch (error) {
      setWalletError((error as { code?: number } | null)?.code === 4001
        ? 'Cancelaste la solicitud en la wallet. Podés volver a intentarlo.'
        : `La wallet no pudo cambiar a la red de la plataforma. Configurala manualmente (chainId ${id}, RPC ${manifest.rpcUrl}).`);
    } finally {
      switching.current = false;
      setSwitchingNetwork(false);
    }
  };
  return <Context value={{ proposalEntries, rememberProposal, bindingDrafts, setBindingDraft, flows, setFlow: (id, draft) => { if (identity === identityRef.current) setFlows(current => ({ ...current, [id]: draft })); }, isCurrent: id => id === identityRef.current, identity, lastRead: dataWallet === walletKey ? lastRead : undefined, data, account, network, error, walletError, tx, reconcileTx, refreshing, busy, enabled, refresh, connect, switchNetwork, switchingNetwork, send }}>{children}</Context>;
}
