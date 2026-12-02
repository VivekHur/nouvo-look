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
    newBadgeDays: s.newBadgeDays,
    paymentQrUrl: s.paymentQrKey ? mediaUrl(s.paymentQrKey) : null,
    contactEmail: s.contactEmail,
    contactPhone: s.contactPhone,
    instagramUrl: s.instagramUrl,
    facebookUrl: s.facebookUrl,
    updatedAt: s.updatedAt,
  };
}

/** Contact details for the public Contact page; WhatsApp link built from the phone (Mauritius +230). */
export function publicContact(s: { contactEmail: string | null; contactPhone: string | null; instagramUrl: string | null; facebookUrl: string | null }) {
  const digits = s.contactPhone?.replace(/\D/g, "") ?? "";
  const intl = digits.length === 7 || digits.length === 8 ? `230${digits}` : digits;
  return {
    email: s.contactEmail,
    phone: s.contactPhone,
    phoneHref: s.contactPhone ? `tel:${s.contactPhone.replace(/[^\d+]/g, "")}` : null,
    whatsappUrl: intl ? `https://wa.me/${intl}` : null,
    instagramUrl: s.instagramUrl,
    facebookUrl: s.facebookUrl,
  };
}
