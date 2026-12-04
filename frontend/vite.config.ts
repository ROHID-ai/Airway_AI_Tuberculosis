import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  server: {
    // The backend only accepts requests from this port (ALLOWED_ORIGINS),
    // so fail loudly instead of moving to another one.
    port: 5173,
    strictPort: true,
  },
});
