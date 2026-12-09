import { defineConfig } from 'vite';

export default defineConfig({
 esbuild: {jsx: 'automatic'},
 publicDir: false,
 build: {
  outDir: 'public',
  emptyOutDir: false,
  rollupOptions: {input: 'frontend/app.tsx', output: {entryFileNames: 'app.js'}}
 },
 define: {'process.env.NODE_ENV': JSON.stringify('production')}
});

