import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: at('../src/client'),
  base: '/',
  plugins: [react()],
  resolve: { alias: { '@devvit/web/client': at('./devvit-stub.ts') } },
  build: {
    outDir: at('./dist'),
    emptyOutDir: true,
    rollupOptions: { input: { splash: at('../src/client/splash.html'), game: at('../src/client/game.html') } },
  },
});
