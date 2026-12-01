import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Output build diarahkan ke static/codegeist-aura/build agar sesuai dengan
// `path` resource di manifest.yml. Jalankan `npm run build` sebelum deploy.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'build',
    emptyOutDir: true,
    sourcemap: false,
  },
});
