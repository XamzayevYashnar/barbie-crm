import { STORE_NAME } from '@bella/shared';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'inject-store-name',
      transformIndexHtml(html) {
        const initial = STORE_NAME.trim().charAt(0).toUpperCase() || 'B';
        return html
          .replaceAll('__STORE_NAME__', STORE_NAME)
          .replaceAll('__STORE_INITIAL__', encodeURIComponent(initial));
      },
    },
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  build: {
    sourcemap: false,
    target: 'es2022',
  },
});
