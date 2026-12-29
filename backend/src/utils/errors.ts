// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

/** Mensagem de um erro capturado, cujo tipo o TypeScript não conhece. */
export const errorMessage = (error: unknown): string | undefined =>
  (error as { message?: string } | null)?.message;

/** Código de um erro do Firebase, como `auth/user-not-found`. */
export const errorCode = (error: unknown): string | undefined =>
  (error as { code?: string } | null)?.code;
