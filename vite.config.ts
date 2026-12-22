import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    laravel({ input: 'resources/js/app.tsx', refresh: true }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    // One copy of React, otherwise hooks break when a library pulls its own.
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
  },
  server: {
    host: '127.0.0.1',
    watch: { ignored: ['**/storage/**', '**/vendor/**', '**/data/**'] },
  },
});
