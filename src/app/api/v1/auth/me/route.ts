import { getUserById } from "@/server/auth/service";
import { requireUser } from "@/server/http/auth";
import { ApiError } from "@/server/http/errors";
import { handler, json } from "@/server/http/handler";

export const GET = handler(async (req) => {
  const auth = await requireUser(req);
  const user = await getUserById(auth.sub);
  if (!user) throw new ApiError(401, "UNAUTHORIZED", "Please log in");
  return json({ user });
});
