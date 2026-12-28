import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { arranqueEsencial } from './src/menus/Arranque.mjs';
export default defineConfig({
  base: './',
  plugins: [react(), arranqueEsencial({ blanco: ['#dff4f2', '#fff'], claro: ['#e3efe4', '#f8f2e6'], noche: ['#12302f', '#151519'] })],
  build: { outDir: 'docs', target: ['es2022', 'safari16'], assetsInlineLimit: 0 },
});
