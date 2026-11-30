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
  init: { method?: string; body?: unknown; headers?: Record<string, string>; cookies?: Record<string, string> } = {},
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
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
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
