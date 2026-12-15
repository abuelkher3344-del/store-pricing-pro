import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  const isDemo = mode === 'demo';
  return {
    base: './',
    plugins: [react(), viteSingleFile()],
    build: {
      target: 'es2020',
      assetsInlineLimit: 100_000_000,
      cssCodeSplit: false,
      outDir: 'dist',
      emptyOutDir: !isDemo,
      rollupOptions: {
        input: isDemo ? 'demo.html' : 'index.html',
      },
    },
  };
});
