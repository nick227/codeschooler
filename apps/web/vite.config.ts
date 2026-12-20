import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // The language packages run in Workers and sandboxes, not as React
  // components. Fast Refresh code reads window, which a Worker does not have,
  // and plugin-react adds it to any module that mentions React (docs/40).
  plugins: [react({ exclude: [/\/packages\/language-(typescript|react)\//] })],
  server: { port: 5173 },
  // Pre-bundle the TypeScript compiler so its first use in the compiler
  // Worker does not make the dev server reload the page (docs/39).
  optimizeDeps: { include: ['typescript'] },
  worker: { format: 'es' },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
    // scripts/*.test.mjs use node:test and run through `node --test` in the test script.
    exclude: ['e2e/**', 'node_modules/**', 'dist/**', 'scripts/**'],
  },
})
