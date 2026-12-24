export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function authorizedFetch(url: string, init?: RequestInit): Promise<Response> {
  return fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${import.meta.env.VITE_BEARER_TOKEN}`,
      ...(init?.headers ?? {}),
    },
  });
}

async function toApiError(res: Response): Promise<ApiError> {
  let message = `Request failed (${res.status})`;
  try {
    const body = (await res.json()) as { message?: unknown; error?: unknown };
    if (typeof body?.message === "string") message = body.message;
    else if (typeof body?.error === "string") message = body.error;
  } catch {
    // Response body was not JSON; keep the generic message.
  }
  return new ApiError(res.status, message);
}

export async function fetcher<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const res = await authorizedFetch(url, init);
  if (!res.ok) throw await toApiError(res);
  return (await res.json()) as T;
}

// Fetches a binary body (e.g. audio/wav) with the same auth as `fetcher`.
export async function fetchAudio(url: string, init?: RequestInit): Promise<ArrayBuffer> {
  const res = await authorizedFetch(url, init);
  if (!res.ok) throw await toApiError(res);
  return await res.arrayBuffer();
}
