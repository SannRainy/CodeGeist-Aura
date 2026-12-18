import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';

// Output build diarahkan ke static/codegeist-aura/build agar sesuai dengan
// `path` resource di manifest.yml. Jalankan `npm run build` sebelum deploy.
export default defineConfig(({ command, mode }) => {
  const demo = command === 'serve' && mode === 'demo';
  return {
    define: { __LOCAL_DEMO__: JSON.stringify(demo) },
    cacheDir: demo ? 'node_modules/.vite-demo' : undefined,
    resolve: {
      alias: demo ? {
        '@forge/bridge': fileURLToPath(new URL('./src/demoBridge.ts', import.meta.url)),
      } : {},
    },
    plugins: [react()],
    build: {
      outDir: 'build',
      emptyOutDir: true,
      sourcemap: false,
    },
  };
});
