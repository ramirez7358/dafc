// Read-only measurement of an already completed local demo, with the same guards as export.
import assert from 'node:assert/strict';
import { client, load, root, save } from './common.mjs';

const manifest = await load();
assert.equal(manifest.status, 'ready', 'Run demo:local on a fresh Anvil first');
const transactions = [];
for (const transaction of manifest.transactions) {
  const receipt = await client.getTransactionReceipt({ hash: transaction.hash });
  assert.equal(receipt.status, transaction.status, transaction.label);
  assert.equal(receipt.blockNumber, BigInt(transaction.blockNumber), transaction.label);
  transactions.push({ ...transaction, gasUsed: receipt.gasUsed.toString() });
}
await save(`${root}docs/evidencia/fase-5/gas-recibos.json`, {
  chainId: manifest.chainId,
  deploymentBlockHash: manifest.deploymentBlockHash,
  transactions,
});
console.log(`${transactions.length} verified local receipts; no transactions sent`);
