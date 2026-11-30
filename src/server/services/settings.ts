import { prisma } from "@/server/db";
import { processQrImage, randomId } from "@/server/images";
import { mediaUrl, storage } from "@/server/storage";
import type { z } from "zod";
import type { SettingsPatch } from "@/server/schemas/admin";

export async function getSettings() {
  return prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
}

export async function updateSettings(patch: z.infer<typeof SettingsPatch>) {
  await getSettings();
  return prisma.setting.update({ where: { id: 1 }, data: patch });
}

export async function setPaymentQr(input: Buffer) {
  const png = await processQrImage(input);
  const key = `settings/payment-qr-${randomId()}.png`;
  await storage().put(key, png, "image/png");
  const old = await getSettings();
  const updated = await prisma.setting.update({ where: { id: 1 }, data: { paymentQrKey: key } });
  if (old.paymentQrKey) await storage().delete(old.paymentQrKey);
  return updated;
}

export async function removePaymentQr() {
  const old = await getSettings();
  const updated = await prisma.setting.update({ where: { id: 1 }, data: { paymentQrKey: null } });
  if (old.paymentQrKey) await storage().delete(old.paymentQrKey);
  return updated;
}

export function settingsDto(s: Awaited<ReturnType<typeof getSettings>>) {
  return {
    deliveryFee: s.deliveryFee,
    soldVisibleDays: s.soldVisibleDays,
    paymentQrUrl: s.paymentQrKey ? mediaUrl(s.paymentQrKey) : null,
    updatedAt: s.updatedAt,
  };
}
