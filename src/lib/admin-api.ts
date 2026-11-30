"use client";

/** Error thrown by `api()`; `details` holds field problems or a list of messages. */
export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
  /** Human-readable list of problems (for showing under a form). */
  get problems(): string[] {
    if (Array.isArray(this.details)) {
      return this.details.map((d) => (typeof d === "string" ? d : (d?.message ?? String(d))));
    }
    return [];
  }
}

let refreshing: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  refreshing ??= fetch("/api/v1/auth/refresh", { method: "POST" })
    .then((r) => r.ok)
    .finally(() => setTimeout(() => (refreshing = null), 0));
  return refreshing;
}

type Options = { method?: string; body?: unknown; file?: File };

/**
 * Calls the API from admin pages. Renews the session once if the 15-minute
 * access token has expired; sends the admin to the login page if that fails.
 */
export async function api<T = unknown>(path: string, opts: Options = {}, retried = false): Promise<T> {
  let body: BodyInit | undefined;
  const headers: Record<string, string> = {};
  if (opts.file) {
    const form = new FormData();
    form.append("file", opts.file);
    body = form;
  } else if (opts.body !== undefined) {
    body = JSON.stringify(opts.body);
    headers["content-type"] = "application/json";
  }

  let res: Response;
  try {
    res = await fetch(path, { method: opts.method ?? (body ? "POST" : "GET"), headers, body });
  } catch {
    throw new ApiClientError(0, "NETWORK", "Network error. Check your connection and try again.");
  }

  if (res.status === 401 && !retried) {
    if (await refreshSession()) return api<T>(path, opts, true);
    window.location.href = `/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`;
    throw new ApiClientError(401, "UNAUTHORIZED", "Your session expired. Please log in again.");
  }
  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 413) throw new ApiClientError(413, "TOO_LARGE", "This file is too large (max 15 MB)");
    throw new ApiClientError(
      res.status,
      data?.error?.code ?? "ERROR",
      data?.error?.message ?? `Request failed (${res.status})`,
      data?.error?.details,
    );
  }
  return data as T;
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "Something went wrong";
}
