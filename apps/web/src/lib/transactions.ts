import { BaseError, ContractFunctionRevertedError, createPublicClient, createWalletClient, custom, type Address, type EIP1193Provider, type Hex } from 'viem';
import { foundry } from 'viem/chains';
import { client, contracts, same, validateDeployment, type ContractName } from './chain';
export type Provider = EIP1193Provider;
declare global { interface Window { ethereum?: Provider } }
export type TxState = { status: 'idle' | 'validating' | 'signing' | 'pending' | 'confirmed' | 'rejected' | 'reverted' | 'error'; message: string; task?: string; account?: Address; detail?: string; hash?: Hex };
export type Send = (contract: ContractName, fn: string, args?: readonly unknown[], task?: string) => Promise<boolean>;
export function txError(error: unknown): TxState {
  const chain = error instanceof BaseError ? error.walk() : error;
  const rejected = (error instanceof BaseError ? error.walk(e => typeof e === 'object' && e !== null && 'code' in e && e.code === 4001) : error) as { code?: number };
  if (rejected?.code === 4001) return { status: 'rejected', message: 'Transacción rechazada en la wallet. Cancelada antes del envío; podés reintentar.' };
  const revert = error instanceof BaseError ? error.walk(e => e instanceof ContractFunctionRevertedError) : chain;
  if (revert instanceof ContractFunctionRevertedError) {
    const name = revert.data?.errorName ?? revert.shortMessage;
    const explanation: Record<string, string> = { MembershipOverdue: 'La cuota está en mora; regularizá para continuar.', PeriodAlreadyPaid: 'La cuota de este mes ya fue pagada.', MonthlyFeesRequired: 'El alta requiere el pago de la cuota desde la wallet del socio.', LimitExceeded: 'El importe supera el límite por pago.', InsufficientBudget: 'El presupuesto restante no alcanza.', InvalidDelegate: 'El permiso ya no está vigente.', EnforcedPause: 'El módulo está en pausa.', ERC20InsufficientAllowance: 'La autorización de tokens no alcanza.', ERC20InsufficientBalance: 'El saldo mock no alcanza.' };
    return { status: 'reverted', message: `Transacción revertida: ${explanation[name] ?? 'Las condiciones actuales del contrato impiden esta operación.'} (${name})` };
  }
  return { status: 'error', message: error instanceof BaseError ? error.shortMessage : error instanceof Error ? error.message : String(error) };
}
export async function transact(provider: Provider, account: Address, name: ContractName, fn: string, args: readonly unknown[], update: (state: TxState) => void) {
  update({ status: 'validating', message: 'Validando despliegue, cuenta y simulación…' });
  let hash: Hex | undefined;
  try {
    await validateDeployment();
    const wallet = createWalletClient({ chain: foundry, transport: custom(provider) });
    async function checkWallet() {
      if (await wallet.getChainId() !== 31337) throw Error('Red incorrecta. Cambiá la wallet a Anvil (31337).');
      if (!same((await wallet.getAddresses())[0], account)) throw Error('La cuenta cambió. Revisá la operación y reintentá.');
      // Check the wallet sees the same ephemeral chain, not another chain with the same ID.
      const block = await createPublicClient({ transport: custom(provider) }).getBlock({ blockNumber: 1n });
      const publicBlock = await client.getBlock({ blockNumber: 1n });
      if (block?.hash !== publicBlock.hash) throw Error('La wallet apunta a otra instancia de Anvil.');
    }
    await checkWallet();
    const request = await client.simulateContract({ ...contracts[name], functionName: fn, args, account });
    await checkWallet();
    update({ status: 'signing', message: 'Esperando firma en la wallet…' });
    hash = await wallet.writeContract(request.request);
    update({ status: 'pending', message: 'Transacción pendiente de confirmación…', hash });
    const receipt = await client.waitForTransactionReceipt({ hash });
    const success = receipt.status === 'success';
    update({ status: success ? 'confirmed' : 'reverted', message: success ? 'Transacción confirmada.' : 'Transacción revertida en Anvil.', hash });
    return success;
  } catch (error) { const state = txError(error); update({ ...state, message: hash && state.status === 'rejected' ? 'Error de confirmación después del envío; consultá el hash antes de reintentar.' : state.message, status: hash && state.status === 'rejected' ? 'error' : state.status, detail: String(error), hash }); return false; }
}
