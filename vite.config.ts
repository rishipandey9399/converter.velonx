import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/pdf-lib')) return 'vendor-pdf-lib';
          if (id.includes('node_modules/pdfjs-dist')) return 'vendor-pdfjs';
          if (id.includes('node_modules/read-excel-file') || id.includes('node_modules/write-excel-file')) {
            return 'vendor-excel';
          }
          if (id.includes('node_modules/jszip') || id.includes('node_modules/fflate')) return 'vendor-archive';
          if (id.includes('node_modules/mammoth') || id.includes('node_modules/marked') || id.includes('node_modules/dompurify')) {
            return 'vendor-docs';
          }
          if (id.includes('node_modules/@ffmpeg')) return 'vendor-ffmpeg';
          if (id.includes('node_modules/heic2any')) return 'vendor-heic';
          if (id.includes('node_modules/three')) return 'vendor-three';
          if (id.includes('node_modules/gsap') || id.includes('node_modules/lenis')) return 'vendor-motion';
          if (id.includes('node_modules/react')) return 'vendor-react';
        },
      },
    },
  },
});
