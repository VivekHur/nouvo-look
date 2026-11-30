import { LocalDiskStorage } from "./local";
import type { StorageDriver } from "./types";

let driver: StorageDriver | undefined;

/** The configured storage driver (local disk for now). */
export function storage(): StorageDriver {
  driver ??= new LocalDiskStorage(process.env.UPLOADS_DIR || "/data/uploads");
  return driver;
}

/** Public URL for a stored file. */
export function mediaUrl(key: string): string {
  return `/media/${key}`;
}

export type { StorageDriver } from "./types";
