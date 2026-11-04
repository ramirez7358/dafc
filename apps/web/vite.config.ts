import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { pinataPublication } from './server/pinata';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'PINATA_');
  return {
    plugins: [react(), pinataPublication(env.PINATA_JWT, env.PINATA_GATEWAY || undefined)],
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
  };
});
