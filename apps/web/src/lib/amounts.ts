import { formatUnits, getAddress, parseUnits, zeroAddress } from 'viem';
export function amount(value: string, decimals: number): bigint {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) throw Error('Decimales del token inválidos.');
  if (!new RegExp(decimals === 0 ? '^\\d+$' : `^\\d+(?:\\.\\d{1,${decimals}})?$`).test(value)) throw Error(`Importe inválido: usá punto y hasta ${decimals} decimales.`);
  const result = parseUnits(value, decimals);
  if (result <= 0n) throw Error('El importe debe ser mayor que cero.');
  if (result >= 2n ** 256n) throw Error('El importe debe ser menor que 2²⁵⁶.');
  return result;
}
export const format = (value: bigint, decimals: number) => formatUnits(value, decimals);
export function address(value: string) {
  const result = getAddress(value);
  if (result === zeroAddress) throw Error('La dirección cero no está permitida.');
  return result;
}
export const date = (timestamp: bigint) => timestamp === 0n ? 'Sin vigencia' : new Date(Number(timestamp) * 1000).toLocaleString('es-AR');
