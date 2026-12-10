/** Réponses JSON homogènes pour les Route Handlers. */
export const jsonError = (error: string, status = 400, extra?: Record<string, unknown>) =>
  Response.json({ error, ...extra }, { status });

/** Erreur métier transportant un code HTTP et un message FR affichable. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly status = 409,
    readonly code?: string,
  ) {
    super(message);
  }
}

export function errorResponse(err: unknown) {
  if (err instanceof AppError) return jsonError(err.message, err.status, err.code ? { code: err.code } : undefined);
  console.error(err);
  return jsonError("Oups, une erreur est survenue. Réessaie.", 500);
}

export async function readJson(request: Request): Promise<unknown> {
  return request.json().catch(() => null);
}
