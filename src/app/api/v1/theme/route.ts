import { handler, json } from "@/server/http/handler";
import { requestLocale } from "@/server/http/locale";
import { activeTheme } from "@/server/services/themes";

/** The festive theme showing now (null when none), with its banner in the requested language. */
export const GET = handler(async (req) => json({ theme: await activeTheme(requestLocale(req)) }));
