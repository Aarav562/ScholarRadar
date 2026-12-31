import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the build works under a GitHub Pages project URL.
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 2500 },
});
