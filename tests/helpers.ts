import { NextRequest } from "next/server";
import { prisma } from "@/server/db";
import { hashPassword } from "@/server/auth/password";

/**
 * Wipes all tables in the test database.
 * Uses DELETE with foreign-key checks paused (fast on small tables;
 * TRUNCATE takes seconds on Docker volumes).
 */
export async function resetDb() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$transaction([
    prisma.$executeRawUnsafe(`SET LOCAL session_replication_role = replica`),
    ...tables.map((t) => prisma.$executeRawUnsafe(`DELETE FROM "${t.tablename}"`)),
  ]);
}

export async function createUser(opts: { email: string; password: string; role?: "ADMIN" | "CUSTOMER" }) {
  return prisma.user.create({
    data: {
      email: opts.email,
      name: "Test User",
      role: opts.role ?? "CUSTOMER",
      passwordHash: await hashPassword(opts.password),
    },
  });
}

export function makeRequest(
  url: string,
  init: {
    method?: string;
    body?: unknown;
    form?: FormData;
    headers?: Record<string, string>;
    cookies?: Record<string, string>;
  } = {},
) {
  const headers = new Headers(init.headers);
  headers.set("host", "localhost:3000");
  if (init.body !== undefined) headers.set("content-type", "application/json");
  if (init.cookies) {
    headers.set(
      "cookie",
      Object.entries(init.cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join("; "),
    );
  }
  return new NextRequest(new URL(url, "http://localhost:3000"), {
    method: init.method ?? "GET",
    headers,
    body: init.form ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
  });
}

/** Authorization header for an admin (tokens are verified without a DB lookup). */
export async function adminHeaders() {
  const { signAccessToken } = await import("@/server/auth/jwt");
  return { authorization: `Bearer ${await signAccessToken({ sub: "test-admin", role: "ADMIN" })}` };
}

/** Builds route params the way Next.js passes them. */
export const ctx = <P extends Record<string, string>>(params: P) => ({ params: Promise.resolve(params) });

export async function testJpeg(color = "#e8c4c0", width = 800, height = 1000) {
  const sharp = (await import("sharp")).default;
  return sharp({ create: { width, height, channels: 3, background: color } }).jpeg().toBuffer();
}

export function photoForm(data: Buffer, name = "photo.jpg", type = "image/jpeg") {
  const form = new FormData();
  form.append("file", new File([new Uint8Array(data)], name, { type }));
  return form;
}

export const noCtx = { params: Promise.resolve({}) };

/** Extracts Set-Cookie values from a response into a name → value map. */
export function cookiesFrom(res: Response): Record<string, string> {
  const out: Record<string, string> = {};
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(";");
    const idx = pair.indexOf("=");
    out[pair.slice(0, idx)] = pair.slice(idx + 1);
  }
  return out;
}
