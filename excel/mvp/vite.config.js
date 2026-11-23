import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Pages: a light static landing page (no Univer) and one page per case,
// each loading Univer with a dynamic import while the brief is on screen.
export default defineConfig({
  build: {
    chunkSizeWarningLimit: 8000,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        case: resolve(import.meta.dirname, 'case/index.html'),
        budgetVsActual: resolve(import.meta.dirname, 'case/budget-vs-actual/index.html'),
        arAging: resolve(import.meta.dirname, 'case/ar-aging/index.html'),
      },
    },
  },
});
