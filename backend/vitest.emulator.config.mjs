import { defineConfig } from 'vitest/config';

// Testes que precisam do emulador do Firestore. Rode pela raiz: npm run test:emulators
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.emulator.ts'],
    testTimeout: 30000,
  },
});
