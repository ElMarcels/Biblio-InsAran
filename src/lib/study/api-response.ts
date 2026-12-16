export async function readStudyResponse<T>(response: Response, fallbackMessage: string): Promise<T> {
  const body = await response.text();
  try {
    return JSON.parse(body) as T;
  } catch {
    throw new Error(fallbackMessage);
  }
}

export async function fetchStudyWithRetry(
  input: RequestInfo | URL,
  init: RequestInit = {},
  fetcher: typeof fetch = fetch,
  retryDelayMs = 250,
): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  const requestInit = method === "GET" ? { ...init, cache: "no-store" as RequestCache } : init;

  try {
    return await fetcher(input, requestInit);
  } catch (error) {
    if (method !== "GET" || !(error instanceof TypeError)) throw error;
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    return fetcher(input, requestInit);
  }
}

export function studyErrorMessage(error: unknown, fallback: string, connectionError: string): string {
  if (error instanceof TypeError) return connectionError;
  return error instanceof Error ? error.message : fallback;
}