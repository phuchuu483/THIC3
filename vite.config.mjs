import postcss from 'postcss';
import { defineConfig } from 'vite';

/**
 * Bản xem trước trong UI cấu hình giao diện dựng lại giao diện học viên Học vui, cần styles/global.css của Học vui.
 * Trong trang admin, CSS đó được thu phạm vi vào .adm-embed để không đè style.css của admin THIC3.
 */
const scopeHocVuiBase = () => ({
 name: 'scope-hoc-vui-base',
 enforce: 'pre',
 transform(code, id) {
  if (!id.split('?')[0].replace(/\\/g, '/').endsWith('frontend/hoc-vui/src/styles/global.css')) return;
  const root = postcss.parse(code);
  root.walkRules(rule => {
   if (rule.parent?.type === 'atrule' && /keyframes/i.test(rule.parent.name)) return;
   rule.selectors = rule.selectors.map(s => /^(html|body|:root)$/.test(s.trim()) ? '.adm-embed' : '.adm-embed ' + s.trim());
  });
  return { code: root.toString(), map: null };
 },
});

// Trang admin THIC3: frontend/app.tsx -> public/app.js.
// Mục Cấu hình giao diện / Gói chủ đề nhúng UI của Học vui (frontend/hoc-vui/src/admin), CSS của phần đó ra public/admin-ui.css
// (tên cố định, không được trùng public/style.css của admin).
export default defineConfig({
 esbuild: {jsx: 'automatic'},
 plugins: [scopeHocVuiBase()],
 publicDir: false,
 build: {
  outDir: 'public',
  emptyOutDir: false,
  cssCodeSplit: false,
  rollupOptions: {
   input: 'frontend/app.tsx',
   output: {
    entryFileNames: 'app.js',
    chunkFileNames: 'hoc-vui/static/admin-[name]-[hash].js',
    assetFileNames: asset => (asset.names ?? [asset.name]).some(n => n?.endsWith('.css')) ? 'admin-ui.css' : 'hoc-vui/static/admin-[name]-[hash][extname]',
   },
  },
 },
 define: {'process.env.NODE_ENV': JSON.stringify('production')}
});
