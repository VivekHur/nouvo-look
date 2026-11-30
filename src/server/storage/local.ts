import { mkdir, readFile, rm, copyFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import { assertValidKey, contentTypeFor, type StorageDriver } from "./types";

/** Stores files on local disk (a Docker volume in development). */
export class LocalDiskStorage implements StorageDriver {
  constructor(private root: string) {}

  private resolve(key: string) {
    assertValidKey(key);
    const full = path.resolve(this.root, key);
    if (!full.startsWith(path.resolve(this.root) + path.sep)) throw new Error(`Invalid storage key: ${key}`);
    return full;
  }

  async put(key: string, data: Buffer) {
    const full = this.resolve(key);
    await mkdir(path.dirname(full), { recursive: true });
    const tmp = `${full}.tmp-${process.pid}-${Date.now()}`;
    await writeFile(tmp, data);
    await rename(tmp, full); // atomic: never serve half-written files
  }

  async get(key: string) {
    try {
      return { data: await readFile(this.resolve(key)), contentType: contentTypeFor(key) };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }

  async delete(key: string) {
    await rm(this.resolve(key), { force: true });
  }

  async copy(fromKey: string, toKey: string) {
    const to = this.resolve(toKey);
    await mkdir(path.dirname(to), { recursive: true });
    await copyFile(this.resolve(fromKey), to);
  }
}
