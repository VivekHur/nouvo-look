import { requireAdmin } from "@/server/http/auth";
import { handler, json } from "@/server/http/handler";
import { readUploadedFile } from "@/server/images";
import { removePaymentQr, setPaymentQr, settingsDto } from "@/server/services/settings";

export const POST = handler(async (req) => {
  await requireAdmin(req);
  return json(settingsDto(await setPaymentQr(await readUploadedFile(req))));
});

export const DELETE = handler(async (req) => {
  await requireAdmin(req);
  return json(settingsDto(await removePaymentQr()));
});
