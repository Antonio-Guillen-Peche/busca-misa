import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { arranqueEsencial } from './src/menus/Arranque.mjs';
export default defineConfig({
  base: './',
  plugins: [react(), arranqueEsencial({ blanco: ['#ffedf4', '#fff'], claro: ['#fae9e4', '#f8f2e6'], noche: ['#33202a', '#151519'] })],
  build: { outDir: 'docs', target: ['es2022', 'safari16'], assetsInlineLimit: 0 },
});
