// Shared fetch error handling for authenticated API calls. Personal guest data
// never enters these requests.

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function readResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === '') return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function errorDetails(body: unknown): { code: string | null; message: string | null } {
  if (!isRecord(body)) return { code: null, message: null };
  const nested = isRecord(body.error) ? body.error : null;
  const code = typeof nested?.code === 'string' ? nested.code : typeof body.code === 'string' ? body.code : null;
  const message =
    typeof nested?.message === 'string'
      ? nested.message
      : typeof body.message === 'string'
        ? body.message
        : null;
  return { code, message };
}

export function apiErrorFromResponse(
  response: Response,
  body: unknown,
  fallbackMessage: string,
): ApiRequestError {
  const { code, message } = errorDetails(body);
  return new ApiRequestError(response.status, code, message ?? fallbackMessage);
}
