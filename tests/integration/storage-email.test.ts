import { afterEach, describe, expect, it } from "vitest";
import { DatabaseStorage } from "@/server/storage/database";
import { emailEnabled, sendMail } from "@/server/email/mailer";
import { prisma } from "@/server/db";
import { resetDb } from "../helpers";

describe("database file storage (hosts without a disk, e.g. Render)", () => {
  afterEach(resetDb);

  it("stores, reads, copies and deletes files", async () => {
    const s = new DatabaseStorage();
    const data = Buffer.from([1, 2, 3, 250, 0, 255]);
    await s.put("products/p1/abc-lg.webp", data, "image/webp");
    expect(await s.get("products/p1/abc-lg.webp")).toEqual({ data, contentType: "image/webp" });

    await s.copy("products/p1/abc-lg.webp", "snapshots/p1-copy.webp");
    expect((await s.get("snapshots/p1-copy.webp"))?.data).toEqual(data);

    await s.put("products/p1/abc-lg.webp", Buffer.from([9]), "image/webp"); // overwrite
    expect((await s.get("products/p1/abc-lg.webp"))?.data).toEqual(Buffer.from([9]));

    await s.delete("products/p1/abc-lg.webp");
    expect(await s.get("products/p1/abc-lg.webp")).toBeNull();
    expect(await prisma.storedFile.count()).toBe(1);
  });

  it("refuses unsafe keys", async () => {
    const s = new DatabaseStorage();
    await expect(s.put("../etc/passwd", Buffer.from("x"))).rejects.toThrow();
    await expect(s.get("a//b")).rejects.toThrow();
  });
});

describe("email switch", () => {
  const original = process.env.SMTP_HOST;
  afterEach(() => {
    process.env.SMTP_HOST = original;
  });

  it("skips sending when no SMTP server is configured", async () => {
    process.env.SMTP_HOST = "";
    expect(emailEnabled()).toBe(false);
    await expect(sendMail({ to: "x@example.com", subject: "s", html: "h", text: "t" })).resolves.toBeUndefined();
  });

  it("is on when SMTP_HOST is set (Mailpit in development)", () => {
    expect(original).toBeTruthy();
    expect(emailEnabled()).toBe(true);
  });
});
