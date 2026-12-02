// Produces .vercel/output (Vercel Build Output API v3) from the Vite build:
//   static/     ← dist/ (SPA)
//   functions/  ← self-contained Node bundles of server/vercelEntry.ts (IPFS publishing)
//   config.json ← routes: security headers, immutable assets, API functions, SPA fallback.
// Bundling ourselves avoids relying on Vercel's per-file TS compilation (extensionless ESM imports, JSON import attributes).
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const web = fileURLToPath(new URL('..', import.meta.url));
const out = `${web}.vercel/output`;
const runtime = process.env.DAFC_VERCEL_RUNTIME ?? 'nodejs22.x';

rmSync(out, { recursive: true, force: true });
cpSync(`${web}dist`, `${out}/static`, { recursive: true });

const bundleDir = `${web}.vercel/bundle`;
await build({
  configFile: false, root: web, logLevel: 'warn',
  define: { __DAFC_LOCAL_FIXTURE__: 'false' },
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: 'server/vercelEntry.ts', outDir: bundleDir, emptyOutDir: true, minify: false, target: 'node22',
    rollupOptions: { output: { format: 'es', entryFileNames: 'bundle.mjs', codeSplitting: false } },
  },
});

const functions = {
  'api/consultations/publish': 'consultation',
  'api/binding/publish': 'binding',
  'api/binding/content': 'content',
  'api/graphql': 'graphql',
};
for (const [path, kind] of Object.entries(functions)) {
  const dir = `${out}/functions/${path}.func`;
  mkdirSync(dir, { recursive: true });
  cpSync(`${bundleDir}/bundle.mjs`, `${dir}/bundle.mjs`);
  writeFileSync(`${dir}/index.mjs`, `import { handler } from './bundle.mjs';\nexport default handler('${kind}');\n`);
  writeFileSync(`${dir}/package.json`, '{ "type": "module" }\n');
  writeFileSync(`${dir}/.vc-config.json`, JSON.stringify({
    runtime, handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 30,
  }, null, 2));
}
rmSync(bundleDir, { recursive: true, force: true });

const security = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
writeFileSync(`${out}/config.json`, JSON.stringify({
  version: 3,
  routes: [
    { src: '/(.*)', headers: security, continue: true },
    { src: '/assets/(.*)', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '/api/binding/content/(?<digest>0x[0-9a-f]{64})', dest: '/api/binding/content?digest=$digest' },
    { handle: 'filesystem' },
    { src: '/api/(.*)', status: 404, dest: '/404' },
    { src: '/(.*)', dest: '/index.html' },
  ],
}, null, 2));
console.log(`Vercel output listo en ${out} (${Object.keys(functions).length} funciones, ${runtime}).`);
