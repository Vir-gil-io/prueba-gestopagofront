import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const alias = {
  'server-only': fileURLToPath(new URL('./pruebas/vacio.ts', import.meta.url)),
  '@': fileURLToPath(new URL('./src', import.meta.url)),
};

export default defineConfig({
  plugins: [react()],
  resolve: { alias },
  test: {
    // En pruebas, las clases de CSS Modules conservan su nombre (p. ej. "datos") para poder afirmarlas.
    css: { include: [/\.module\.css$/], modules: { classNameStrategy: 'non-scoped' } },
    projects: [
      {
        extends: true,
        test: {
          name: 'servidor',
          environment: 'node',
          include: ['**/*.test.ts'],
          exclude: ['node_modules/**', '.next/**', 'e2e/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'navegador',
          environment: 'jsdom',
          include: ['**/*.test.tsx'],
          exclude: ['node_modules/**', '.next/**', 'e2e/**'],
          setupFiles: ['pruebas/configuracion.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**', 'app/api/**', 'proxy.ts'],
      exclude: [
        '**/*.test.ts',
        '**/*.test.tsx',
        'e2e/**',
        'app/**/page.tsx',
        'app/**/layout.tsx',
        'app/**/error.tsx',
        'app/**/not-found.tsx',
      ],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 75 },
    },
  },
});
