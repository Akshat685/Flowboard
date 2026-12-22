import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.API_PROXY_TARGET || 'http://127.0.0.1:4001';
  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@shared': fileURLToPath(new URL('../shared', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: { '/api': { target }, '/socket.io': { target, ws: true } },
    },
    build: {
      // Generate source maps for production error tracking (hidden = not exposed to users)
      sourcemap: 'hidden',
      // Chunk splitting for optimal caching
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/'))
              return 'vendor-react';
            if (id.includes('node_modules/react-router')) return 'vendor-router';
            if (id.includes('node_modules/@hello-pangea/dnd')) return 'vendor-dnd';
            if (id.includes('node_modules/socket.io')) return 'vendor-socket';
            if (id.includes('node_modules/three')) return 'vendor-three';
            if (id.includes('node_modules/gsap')) return 'vendor-gsap';
            if (id.includes('node_modules/lucide-react')) return 'vendor-icons';
          },
        },
      },
      // three.js standalone chunk is ~600 kB minified (~155 kB gzipped), lazy-loaded only on AuthPage
      chunkSizeWarningLimit: 650,
    },
    test: { environment: 'jsdom', setupFiles: ['./tests/setup.js'] },
  };
});
