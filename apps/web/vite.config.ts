import { defineConfig, loadEnv, searchForWorkspaceRoot } from 'vite';
import react from '@vitejs/plugin-react';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { admissions } from './server/admissions';
import { pinataPublication } from './server/pinata';
import { configureServerNetwork } from './src/lib/chain';

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const env = loadEnv(mode, root, ['PINATA_', 'VITE_']);
  const network = { chainId: env.VITE_CHAIN_ID, rpcUrl: env.VITE_RPC_URL, name: env.VITE_CHAIN_NAME };
  configureServerNetwork(network);
  const workspace = searchForWorkspaceRoot(root);
  const admissionsDirectory = resolve(process.env.DAFC_PRIVATE_DIR || resolve(homedir(), '.dafc'), 'admissions');
  return {
    plugins: [react(), pinataPublication(env.PINATA_JWT, env.PINATA_GATEWAY || undefined), admissions(admissionsDirectory)],
    define: { __DAFC_NETWORK__: JSON.stringify(network) },
    server: {
      host: '127.0.0.1', port: 5173, strictPort: true,
      // Admit source assets from the workspace while keeping the admissions database private.
      fs: {
        allow: [workspace],
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/admissions.sqlite*', `${admissionsDirectory}/**`],
      },
    },
  };
});
