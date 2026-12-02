import { DatabaseStorage } from "./database";
import { LocalDiskStorage } from "./local";
import type { StorageDriver } from "./types";

let driver: StorageDriver | undefined;

/**
 * The configured storage driver:
 * - STORAGE_DRIVER=local (default): files on disk in UPLOADS_DIR (a Docker volume)
 * - STORAGE_DRIVER=database: files in PostgreSQL (hosts without a persistent disk)
 */
export function storage(): StorageDriver {
  driver ??= process.env.STORAGE_DRIVER === "database" ? new DatabaseStorage() : new LocalDiskStorage(process.env.UPLOADS_DIR || "/data/uploads");
  return driver;
}

/** Public URL for a stored file. */
export function mediaUrl(key: string): string {
  return `/media/${key}`;
}

export type { StorageDriver } from "./types";
