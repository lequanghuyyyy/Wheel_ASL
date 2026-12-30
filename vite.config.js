import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // three.js nằm ở chunk riêng, chỉ tải khi mở lồng cầu
    chunkSizeWarningLimit: 800,
  },
});
