import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { MessageInput, MessagesQuery, postMessage, readMessages } from "@/server/services/chat";

type P = { id: string };

/** Chat messages for an order (marks them read for the admin). */
export const GET = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  const { since } = MessagesQuery.parse(Object.fromEntries(req.nextUrl.searchParams));
  return json({ messages: await readMessages((await params).id, "ADMIN", since) });
});

export const POST = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  const { body } = await parseJson(req, MessageInput);
  return json(await postMessage((await params).id, "ADMIN", body), { status: 201 });
});
