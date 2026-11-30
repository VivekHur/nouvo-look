import { prisma } from "@/server/db";
import { handler, json } from "@/server/http/handler";

export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await prisma.$queryRaw`SELECT 1`;
  return json({ status: "ok", db: "ok" });
});
