import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'coverage/**', 'playwright-report/**', 'test-results/**', 'next-env.d.ts']),
  {
    rules: {
      // El contenido nunca se inserta como HTML: evita XSS por construcción.
      'react/no-danger': 'error',
      // Un elemento con rol interactivo y manejadores de teclado debe poder recibir el foco (igual que Sonar S6852).
      'jsx-a11y/interactive-supports-focus': 'error',
      // Permite descartar propiedades con `{ campo: _omitido, ...resto }`.
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },
]);
