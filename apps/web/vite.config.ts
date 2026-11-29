import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), '');
  process.env.DAFC_VITE_MODE = mode;
  for (const [key, value] of Object.entries(env)) {
    if (key.startsWith('VITE_DAFC_')) process.env[key] = value;
  }
  const { pinataPublication } = await import('./server/pinata');
  return {
    plugins: [react(), pinataPublication(env.PINATA_JWT, env.PINATA_GATEWAY || undefined)],
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
  };
});
