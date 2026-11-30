/**
 * Where uploaded files live. The app only talks to this interface, so moving
 * to cloud storage (S3, R2, Cloudinary...) later means adding one new driver.
 */
export interface StorageDriver {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  /** Returns null if the file doesn't exist. */
  get(key: string): Promise<{ data: Buffer; contentType: string } | null>;
  delete(key: string): Promise<void>;
  copy(fromKey: string, toKey: string): Promise<void>;
}

/** Keys look like "products/abc123/x9f2-lg.webp": lowercase, no "..". */
export function assertValidKey(key: string) {
  if (!/^[a-z0-9][a-z0-9/_.-]*$/i.test(key) || key.includes("..") || key.includes("//")) {
    throw new Error(`Invalid storage key: ${key}`);
  }
}

export function contentTypeFor(key: string): string {
  const ext = key.split(".").pop()?.toLowerCase();
  return (
    { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" }[ext ?? ""] ??
    "application/octet-stream"
  );
}
