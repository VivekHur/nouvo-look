import { handler, json } from "@/server/http/handler";
import { getSettings, publicContact } from "@/server/services/settings";
import { mediaUrl } from "@/server/storage";

/** Settings customers need before checkout. */
export const GET = handler(async () => {
  const s = await getSettings();
  return json({
    deliveryFee: s.deliveryFee,
    paymentQrAvailable: !!s.paymentQrKey,
    paymentQrUrl: s.paymentQrKey ? mediaUrl(s.paymentQrKey) : null,
    contact: publicContact(s),
  });
});
