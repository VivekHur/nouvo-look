import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { SettingsPatch } from "@/server/schemas/admin";
import { getSettings, settingsDto, updateSettings } from "@/server/services/settings";

export const GET = handler(async (req) => {
  await requireAdmin(req);
  return json(settingsDto(await getSettings()));
});

export const PATCH = handler(async (req) => {
  await requireAdmin(req);
  return json(settingsDto(await updateSettings(await parseJson(req, SettingsPatch))));
});
