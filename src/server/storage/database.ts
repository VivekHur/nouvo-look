import { prisma } from "@/server/db";
import { assertValidKey, contentTypeFor, type StorageDriver } from "./types";

/**
 * Stores files in PostgreSQL (StoredFile table). For hosts without a persistent
 * disk, such as Render's free tier. Fine for a demo or a small catalogue; for a
 * large shop prefer disk or object storage (photos are already small WebP files).
 */
export class DatabaseStorage implements StorageDriver {
  async put(key: string, data: Buffer, contentType?: string) {
    assertValidKey(key);
    const type = contentType || contentTypeFor(key);
    const bytes = new Uint8Array(data);
    await prisma.storedFile.upsert({
      where: { key },
      update: { data: bytes, contentType: type, size: data.length },
      create: { key, data: bytes, contentType: type, size: data.length },
    });
  }

  async get(key: string) {
    assertValidKey(key);
    const file = await prisma.storedFile.findUnique({ where: { key } });
    return file ? { data: Buffer.from(file.data), contentType: file.contentType } : null;
  }

  async delete(key: string) {
    assertValidKey(key);
    await prisma.storedFile.deleteMany({ where: { key } });
  }

  async copy(fromKey: string, toKey: string) {
    const file = await this.get(fromKey);
    if (!file) throw new Error(`File not found: ${fromKey}`);
    await this.put(toKey, file.data, file.contentType);
  }
}
