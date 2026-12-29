// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

interface ErrorDetails {
  name?: string;
  code?: string;
  message?: string;
  response?: { data?: { error?: string; message?: string } };
}

/** Campos usados pela API e pelo Firebase em um erro capturado, cujo tipo o TypeScript não conhece. */
export const errorDetails = (error: unknown): ErrorDetails =>
  typeof error === 'object' && error !== null ? error : {};

/** Indica que o próprio usuário cancelou a requisição. */
export const isCanceled = (error: unknown): boolean => {
  const { name, code } = errorDetails(error);
  return name === 'CanceledError' || name === 'AbortError' || code === 'ERR_CANCELED';
};

/** Motivo da recusa informado pela API, quando existe. */
export const apiErrorMessage = (error: unknown): string | undefined => errorDetails(error).response?.data?.error;
