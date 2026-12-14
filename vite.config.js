import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Output stays in build/ — wrangler.jsonc serves ./build as static assets.
export default defineConfig({
  plugins: [react()],
  build: { outDir: 'build' },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
    include: ['src/**/*.test.{js,jsx}'],
  },
});
