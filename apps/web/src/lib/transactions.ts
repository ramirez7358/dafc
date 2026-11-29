import { BaseError, ContractFunctionRevertedError, createPublicClient, createWalletClient, custom, type Address, type EIP1193Provider, type Hex } from 'viem';
import { chainConfig, client, contracts, manifest, same, validateDeployment, type ContractName } from './chain';
export type Provider = EIP1193Provider;
declare global { interface Window { ethereum?: Provider } }
export type TxState = { status: 'idle' | 'validating' | 'signing' | 'pending' | 'confirmed' | 'rejected' | 'reverted' | 'error'; message: string; task?: string; account?: Address; detail?: string; hash?: Hex; uncertain?: boolean; receiptBlock?: bigint };
export type Send = (contract: ContractName, fn: string, args?: readonly unknown[], task?: string, observe?: (state: TxState) => void) => Promise<boolean>;
export function txError(error: unknown): TxState {
  const chain = error instanceof BaseError ? error.walk() : error;
  const rejected = (error instanceof BaseError ? error.walk(e => typeof e === 'object' && e !== null && 'code' in e && e.code === 4001) : error) as { code?: number };
  if (rejected?.code === 4001) return { status: 'rejected', message: 'Transacción rechazada en la wallet. Cancelada antes del envío; podés reintentar.' };
  const revert = error instanceof BaseError ? error.walk(e => e instanceof ContractFunctionRevertedError) : chain;
  if (revert instanceof ContractFunctionRevertedError) {
    const name = revert.data?.errorName ?? revert.shortMessage;
    const explanation: Record<string, string> = { Soulbound: 'El carnet no permite transferencias ni aprobaciones.', InvalidMembership: 'La membresía institucional no admite esta operación.', MembershipOverdue: 'La cuota está en mora; regularizá para continuar.', PeriodAlreadyPaid: 'La cuota de este mes ya fue pagada.', MonthlyFeesRequired: 'El alta requiere el pago de la cuota desde la wallet del socio.', LimitExceeded: 'El importe supera el límite por pago.', InsufficientBudget: 'El presupuesto restante o los fondos de Tesorería no alcanzan.', InvalidDelegate: 'El permiso ya no está vigente.', EnforcedPause: 'El módulo está en pausa.', TreasuryPaused: 'Tesorería está en pausa.', UnexpectedTokenBalance: 'El saldo mock no coincide con el movimiento esperado.', ERC20InsufficientAllowance: 'La autorización de tokens no alcanza.', ERC20InsufficientBalance: 'El saldo mock no alcanza.' };
    return { status: 'reverted', message: `Transacción revertida: ${explanation[name] ?? 'Las condiciones actuales del contrato impiden esta operación.'} (${name})` };
  }
  return { status: 'error', message: error instanceof BaseError ? error.shortMessage : error instanceof Error ? error.message : String(error) };
}
export async function checkWallet(provider: Provider, account: Address) {
  const wallet = createWalletClient({ chain: chainConfig, transport: custom(provider) });
  if (await wallet.getChainId() !== manifest.chainId) throw Error(`Red incorrecta. Cambiá la wallet a ${manifest.networkName} (${manifest.chainId}).`);
  if (!same((await wallet.getAddresses())[0], account)) throw Error('La cuenta cambió. Revisá la operación y reintentá.');
  const walletBlock = await createPublicClient({ transport: custom(provider) }).getBlock({ blockTag: 'latest' });
  if (walletBlock.number < BigInt(manifest.deploymentBlock)) throw Error(`La wallet no alcanzó el bloque de despliegue de ${manifest.networkName}.`);
  if (manifest.chainId === 31337) {
    const mismatch = 'No se pudo verificar que la wallet esté en el Anvil actual.';
    if (walletBlock.number > await client.getBlockNumber({ cacheTime: 0 })) throw Error(mismatch);
    const publicBlock = await client.getBlock({ blockNumber: walletBlock.number });
    if (!same(walletBlock.hash, publicBlock.hash)) throw Error(mismatch);
  } else {
    const walletAnchor = await createPublicClient({ chain: chainConfig, transport: custom(provider) })
      .getBlock({ blockNumber: BigInt(manifest.deploymentBlock) });
    if (!same(walletAnchor.hash, manifest.deploymentBlockHash)) throw Error(`La wallet no coincide con el despliegue validado en ${manifest.networkName}.`);
  }
}
export async function transact(provider: Provider, account: Address, name: ContractName, fn: string, args: readonly unknown[], update: (state: TxState) => void) {
  update({ status: 'validating', message: 'Validando despliegue, cuenta y simulación…' });
  let hash: Hex | undefined;
  let requestedSignature = false;
  try {
    await validateDeployment();
    const wallet = createWalletClient({ chain: chainConfig, transport: custom(provider) });
    await checkWallet(provider, account);
    const contract = contracts[name];
    const abi = name === 'ClubBindingProposals' && fn === 'execute'
      ? [...contract.abi, ...contracts.ClubTreasury.abi.filter(item => item.type === 'error')]
      : name === 'ClubRegistry' && fn === 'payMonthlyFee' && contracts.ClubMembership
        ? [...contract.abi, ...contracts.ClubMembership.abi.filter(item => item.type === 'error'), ...contracts.ClubTreasury.abi.filter(item => item.type === 'error')] : contract.abi;
    const request = await client.simulateContract({ ...contract, abi, functionName: fn, args, account });
    await checkWallet(provider, account);
    update({ status: 'signing', message: 'Esperando firma en la wallet…' });
    requestedSignature = true;
    hash = await wallet.writeContract(request.request);
    update({ status: 'pending', message: 'Transacción pendiente de confirmación…', hash });
    const receipt = await client.waitForTransactionReceipt({ hash });
    const success = receipt.status === 'success';
    update({ status: success ? 'confirmed' : 'reverted', message: success ? 'Transacción confirmada.' : `Transacción revertida en ${manifest.networkName}.`, hash: receipt.transactionHash, receiptBlock: receipt.blockNumber });
    return success;
  } catch (error) {
    const state = txError(error);
    const uncertain = !!hash || (requestedSignature && state.status === 'error');
    update({ ...state, status: uncertain ? 'error' : state.status, uncertain, detail: String(error), hash,
      message: uncertain ? 'No se pudo confirmar el resultado de la solicitud.' : state.message });
    return false;
  }
}
