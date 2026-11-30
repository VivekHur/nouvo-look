import { NextRequest } from "next/server";
import { storage } from "@/server/storage";

/**
 * Serves uploaded files. Keys contain a random id that changes whenever a file
 * changes, so they can be cached forever.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  let file;
  try {
    file = await storage().get(key);
  } catch {
    return new Response("Not found", { status: 404 });
  }
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: {
      "content-type": file.contentType,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
