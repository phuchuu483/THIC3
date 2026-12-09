/// <reference types="vitest/config" />
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Giao diện chính (Học vui): mã ở frontend/hoc-vui, build ra public/index.html + public/hoc-vui/static.
// Ảnh của các gói tài nguyên nằm sẵn ở public/hoc-vui (npm run assets:hoc-vui), không chép lại khi build.
// Trang admin cũ của THIC3 là public/admin.html + public/app.js (vite.config.mjs).
const root = import.meta.dirname;
const thic3 = process.env.THIC3_URL || 'http://127.0.0.1:3000';

/** Xoá bundle cũ (tên có hash) trước khi build để public/hoc-vui/static không phình ra. */
const cleanStatic = (): Plugin => ({
  name: 'clean-hoc-vui-static',
  apply: 'build',
  buildStart() { rmSync(resolve(root, 'public/hoc-vui/static'), { recursive: true, force: true }); },
});

export default defineConfig(({ command }) => ({
  root: resolve(root, 'frontend/hoc-vui'),
  base: '/',
  plugins: [react(), cleanStatic()],
  // Dev: Vite phục vụ public/ của THIC3 (ảnh /hoc-vui/..., /assets/...). Build: outDir chính là public nên tắt publicDir.
  publicDir: command === 'serve' ? resolve(root, 'public') : false,
  server: {
    port: 5173,
    // /api và trang admin cũ đi qua server THIC3 để dùng chung cookie đăng nhập
    proxy: { '/api': { target: thic3 }, '/admin': { target: thic3 }, '/app.js': { target: thic3 }, '/style.css': { target: thic3 } },
  },
  build: { outDir: resolve(root, 'public'), emptyOutDir: false, assetsDir: 'hoc-vui/static' },
  test: { root: resolve(root, 'frontend/hoc-vui') },
}));
