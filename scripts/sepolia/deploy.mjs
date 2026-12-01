import assert from 'node:assert/strict';
import { access, mkdir, open, readFile, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPublicClient, createWalletClient, getAddress, http, keccak256, parseEventLogs, stringToHex, zeroAddress } from 'viem';
import { mnemonicToAccount, privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';

const root = fileURLToPath(new URL('../../', import.meta.url));
const unit = 1_000_000n;
const fee = 10n * unit;
const budget = 100n * unit;
const deposit = 200n * unit;
const cancha = keccak256(stringToHex('Cancha'));
const signerRoles = ['presidente', 'secretario', 'socioA'];
const addressRoles = [...signerRoles, 'vocal', 'solicitante'];
const contractNames = [
  'ClubGovernance', 'ClubRegistry', 'ClubMembership', 'ClubEligibility', 'MockToken',
  'ClubTreasury', 'ClubBindingProposals', 'CommunityProjects', 'ClubVoting',
];
const serialize = value => `${JSON.stringify(value, (_, item) => typeof item === 'bigint' ? item.toString() : item, 2)}\n`;

function rpcUrl(variable, rehearsal) {
  const value = process.env[variable];
  assert(value && URL.canParse(value), `Configurá ${variable} con la URL RPC.`);
  const url = new URL(value);
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  assert(rehearsal ? local && url.protocol === 'http:' : !local && url.protocol === 'https:',
    rehearsal ? 'El ensayo requiere un RPC HTTP de loopback.' : 'El despliegue requiere un RPC remoto HTTPS.');
  assert(!url.username && !url.password && !url.search && !url.hash,
    `${variable} debe estar libre de credenciales HTTP, parámetros y fragmentos.`);
  return url.href;
}

async function deploy() {
  const options = new Set(process.argv.slice(2));
  assert([...options].every(option => ['--broadcast', '--rehearsal'].includes(option)),
    'Uso: npm run demo:sepolia -- [--broadcast] [--rehearsal]');
  const rehearsal = options.has('--rehearsal');
  const broadcast = options.has('--broadcast');
  const transport = url => http(url, { retryCount: 0, fetchOptions: { redirect: 'error' } });
  const signingRpc = rpcUrl('DAFC_SEPOLIA_RPC_URL', rehearsal);
  const browserRpc = rpcUrl('DAFC_SEPOLIA_WEB_RPC_URL', rehearsal);
  const client = createPublicClient({ chain: sepolia, transport: transport(signingRpc) });
  const web = createPublicClient({ chain: sepolia, transport: transport(browserRpc) });
  const guard = async () => {
    assert.equal(await client.getChainId(), sepolia.id, 'El RPC de firma debe responder chainId 11155111.');
  };
  await guard();
  assert.equal(await web.getChainId(), sepolia.id, 'El RPC público debe responder chainId 11155111.');
  const [signingGenesis, browserGenesis] = await Promise.all([client, web].map(rpc => rpc.getBlock({ blockNumber: 0n })));
  assert.equal(signingGenesis.hash, browserGenesis.hash, 'Los RPC deben apuntar a la misma cadena.');
  if (rehearsal) {
    for (const rpc of [client, web]) {
      assert.match(await rpc.request({ method: 'web3_clientVersion' }), /anvil/i, 'El ensayo solo admite Anvil.');
    }
  }

  const addressesFile = process.env.DAFC_SEPOLIA_ACCOUNTS;
  assert(addressesFile, 'Configurá DAFC_SEPOLIA_ACCOUNTS con la ruta al JSON de direcciones públicas.');
  const configured = JSON.parse(await readFile(addressesFile, 'utf8'));
  const roles = [...addressRoles, ...(configured.beneficiario ? ['beneficiario'] : [])];
  const addresses = Object.fromEntries(roles.map(role => {
    const candidate = role === 'vocal' ? process.env.DAFC_SEPOLIA_VOCAL ?? configured.vocal : configured[role];
    assert(typeof candidate === 'string' && /^0x[\da-f]{40}$/i.test(candidate), `Falta una dirección válida para ${role}.`);
    const address = getAddress(candidate);
    assert.notEqual(address, zeroAddress, `La dirección de ${role} es cero.`);
    return [role, address];
  }));
  assert.equal(new Set(Object.values(addresses)).size, roles.length, 'Cada rol debe tener su propia dirección.');
  if (!rehearsal) {
    const mnemonic = 'test test test test test test test test test test test junk';
    const knownAnvil = new Set(Array.from({ length: 10 }, (_, addressIndex) => mnemonicToAccount(mnemonic, { addressIndex }).address));
    assert(Object.values(addresses).every(address => !knownAnvil.has(address)), 'Sepolia no admite las cuentas públicas de Anvil.');
  }

  for (const role of [...signerRoles, 'solicitante']) {
    assert(await client.getBalance({ address: addresses[role] }) > 0n, `La cuenta ${role} necesita ETH de prueba en Sepolia.`);
  }
  const artifacts = Object.fromEntries(await Promise.all(contractNames.map(async name => [
    name, JSON.parse(await readFile(resolve(root, 'contracts/out', `${name}.sol`, `${name}.json`), 'utf8')),
  ])));
  const outputDir = resolve(process.env.DAFC_SEPOLIA_OUTPUT_DIR || resolve(root, 'deployments'));
  const output = resolve(outputDir, 'sepolia.json');
  const progress = resolve(outputDir, 'sepolia.progress.ndjson');
  for (const path of [output, progress]) {
    try {
      await access(path);
      assert.fail(`Ya existe ${path}. Revisalo o usá una carpeta de salida nueva.`);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  if (!broadcast) {
    console.log('Preflight correcto. Para firmar y enviar transacciones, agregá --broadcast.');
    return;
  }
  const wallets = Object.fromEntries(signerRoles.map(role => {
    const variable = `DAFC_SEPOLIA_${role.toUpperCase()}_KEY`;
    const key = process.env[variable];
    assert(/^0x[\da-f]{64}$/i.test(key ?? ''), `Configurá la clave de ${role} en ${variable}.`);
    const account = privateKeyToAccount(key);
    assert.equal(account.address, addresses[role], `La clave de ${role} no corresponde a su dirección pública.`);
    return [role, createWalletClient({ account, chain: sepolia, transport: transport(signingRpc) })];
  }));

  await mkdir(outputDir, { recursive: true });
  const journal = await open(progress, 'wx');
  const m = {
    schemaVersion: 7, chainId: sepolia.id, rpcUrl: browserRpc, accounts: addresses,
    contracts: {}, categories: { Cancha: cancha }, projects: [], transactions: [], status: 'ready',
  };
  async function record(label, hash) {
    // Save the hash before waiting, so a stopped run can be inspected on-chain.
    await journal.appendFile(`${JSON.stringify({ label, hash })}\n`);
    console.log(`${label}: ${hash}`);
    const receipt = await client.waitForTransactionReceipt({ hash, timeout: 180_000 });
    assert.equal(receipt.status, 'success', `La transacción revirtió: ${label}.`);
    m.transactions.push({ label, hash, blockNumber: receipt.blockNumber, status: receipt.status });
    return receipt;
  }
  const read = (name, functionName, args = []) => client.readContract({ ...m.contracts[name], functionName, args });
  async function deployContract(name, args = []) {
    await guard();
    const { abi, bytecode } = artifacts[name];
    const receipt = await record(`deploy ${name}`, await wallets.presidente.deployContract({
      abi, bytecode: bytecode.object, args,
    }));
    assert(receipt.contractAddress, `Falta la dirección de ${name}.`);
    m.contracts[name] = { address: receipt.contractAddress, abi, transactionHash: receipt.transactionHash };
    return receipt;
  }
  async function registerChild(name, parent, getter) {
    m.contracts[name] = {
      address: await read(parent, getter), abi: artifacts[name].abi,
      transactionHash: m.contracts[parent].transactionHash,
    };
  }
  async function send(name, functionName, args = [], role = 'presidente') {
    await guard();
    const wallet = wallets[role];
    const { request } = await client.simulateContract({ ...m.contracts[name], functionName, args, account: wallet.account });
    return record(`${name}.${functionName} (${role})`, await wallet.writeContract(request));
  }
  async function govern(functionName, args) {
    const name = 'ClubGovernance';
    const proposed = await send(name, functionName, args);
    const [event] = parseEventLogs({ abi: m.contracts[name].abi, logs: proposed.logs, eventName: 'OperationProposed' });
    assert(event, `No se encontró la operación ${functionName}.`);
    const id = event.args.id;
    await send(name, 'approve', [id]);
    await send(name, 'approve', [id], 'secretario');
    await send(name, 'execute', [id]);
  }

  try {
    const first = await deployContract('ClubGovernance', [[addresses.presidente, addresses.secretario, addresses.vocal]]);
    m.deploymentBlock = first.blockNumber;
    m.deploymentBlockHash = first.blockHash;
    await registerChild('ClubRegistry', 'ClubGovernance', 'registry');
    await registerChild('ClubMembership', 'ClubRegistry', 'membership');
    await registerChild('ClubEligibility', 'ClubRegistry', 'eligibility');
    await deployContract('MockToken');
    const moduleArgs = [m.contracts.ClubGovernance.address, m.contracts.MockToken.address];
    await deployContract('ClubTreasury', moduleArgs);
    await registerChild('ClubBindingProposals', 'ClubTreasury', 'bindingProposals');
    await deployContract('CommunityProjects', moduleArgs);
    await deployContract('ClubVoting', [m.contracts.ClubGovernance.address]);
    await govern('proposeLinkVoting', [m.contracts.ClubVoting.address]);
    await govern('proposeLinkTreasury', [m.contracts.ClubTreasury.address, m.contracts.MockToken.address]);
    await govern('proposeLinkProjects', [m.contracts.CommunityProjects.address, m.contracts.MockToken.address]);
    await govern('proposeEnableMonthlyFees', [fee]);

    const treasury = m.contracts.ClubTreasury.address;
    await send('MockToken', 'mint', [addresses.presidente, deposit + fee]);
    await send('MockToken', 'mint', [addresses.secretario, fee]);
    await send('MockToken', 'mint', [addresses.vocal, fee]);
    await send('MockToken', 'mint', [addresses.socioA, fee * 2n]);
    await send('MockToken', 'mint', [addresses.solicitante, fee]);
    await send('ClubRegistry', 'approveAdmission', [addresses.socioA], 'secretario');
    await send('MockToken', 'approve', [treasury, fee], 'socioA');
    await send('ClubRegistry', 'payMonthlyFee', [], 'socioA');
    await send('MockToken', 'approve', [treasury, deposit]);
    await send('ClubTreasury', 'deposit', [deposit]);
    await govern('proposeCreateCategory', [cancha]);
    await govern('proposeAllocateBudget', [cancha, budget]);

    assert.equal(await read('ClubGovernance', 'threshold'), 2);
    assert.equal(await read('ClubRegistry', 'secretary'), addresses.secretario);
    assert.equal(await read('ClubRegistry', 'monthlyFee'), fee);
    assert.equal(await read('ClubEligibility', 'canJoinNewVote', [addresses.socioA]), true);
    assert.equal(await read('ClubRegistry', 'isMember', [addresses.solicitante]), false);
    assert.equal(await read('ClubRegistry', 'admissionApproved', [addresses.solicitante]), false);
    assert.equal(await read('MockToken', 'balanceOf', [addresses.solicitante]), fee);
    assert.equal(await read('ClubTreasury', 'remainingBudget', [cancha]), budget);
    for (const [name, contract] of Object.entries(m.contracts)) {
      const deployed = await client.getCode({ address: contract.address });
      assert(deployed && deployed !== '0x', `No hay código desplegado para ${name}.`);
      contract.codeHash = keccak256(deployed);
      contract.buildHash = keccak256(artifacts[name].bytecode.object);
    }
    m.capabilities = {
      councilResponses: {
        action: 18, abiHash: keccak256(stringToHex(JSON.stringify(m.contracts.ClubGovernance.abi))),
        buildHash: m.contracts.ClubGovernance.buildHash,
      },
      monthlyMembership: { fee, graceDays: 10, registryBuildHash: m.contracts.ClubRegistry.buildHash },
      bindingProposals: { buildHash: m.contracts.ClubBindingProposals.buildHash },
      soulboundMembership: {
        membershipBuildHash: m.contracts.ClubMembership.buildHash,
        eligibilityBuildHash: m.contracts.ClubEligibility.buildHash,
      },
    };
    m.completedBlock = m.transactions.at(-1).blockNumber;
    const temp = await open(`${output}.tmp`, 'wx');
    try {
      await temp.writeFile(serialize(m));
    } finally {
      await temp.close();
    }
    await rename(`${output}.tmp`, output);
    console.log(`Manifiesto listo: ${output}. Destinatario sugerido: ${addresses.beneficiario ?? addresses.socioA}.`);
  } finally {
    await journal.close();
  }
}

try {
  await deploy();
} catch (error) {
  // viem errors can include request details and the private RPC URL.
  console.error(error instanceof assert.AssertionError ? error.message : `Falló el despliegue (${error.name}). Revisá el último paso y sepolia.progress.ndjson.`);
  process.exitCode = 1;
}
