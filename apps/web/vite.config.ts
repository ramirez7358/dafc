import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), '');
  for (const [key, value] of Object.entries(env)) {
    if (key.startsWith('VITE_DAFC_')) process.env[key] = value;
  }
  const { graphqlProxy, pinataPublication } = await import('./server/pinata');
  return {
    define: { __DAFC_LOCAL_FIXTURE__: JSON.stringify(env.VITE_DAFC_MANIFEST === 'localhost') },
    plugins: [react(), pinataPublication(env.PINATA_JWT, env.PINATA_GATEWAY || undefined), graphqlProxy(env.SUBGRAPH_URL, env.GRAPH_API_KEY)],
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
  };
});
