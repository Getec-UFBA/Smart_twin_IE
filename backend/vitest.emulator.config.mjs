// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { defineConfig } from 'vitest/config';

// Testes que precisam do emulador do Firestore. Rode pela raiz: npm run test:emulators
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.emulator.ts'],
    testTimeout: 30000,
  },
});
