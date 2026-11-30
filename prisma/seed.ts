/**
 * Seed script. Safe to run on every start (it's idempotent).
 * - Ensures the single admin account exists (from ADMIN_* in .env).
 * - Ensures the settings row exists (delivery fee Rs 100, sold items visible 2 days).
 * - Adds default categories when there are none.
 * - With SEED_SAMPLE_DATA=true, adds sample products the first time (when there are no products).
 */
import { prisma } from "../src/server/db";
import { hashPassword, MIN_PASSWORD_LENGTH } from "../src/server/auth/password";
import { seedCategories, seedSampleProducts } from "./sample-data";

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  const name = process.env.ADMIN_NAME?.trim() || "Admin";
  const resetPassword = process.env.ADMIN_RESET_PASSWORD === "true";

  if (!email) throw new Error("ADMIN_EMAIL is not set in .env");

  const existingAdmin = await prisma.user.findFirst({ where: { role: "ADMIN" } });

  if (!existingAdmin) {
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }
    const clash = await prisma.user.findUnique({ where: { email } });
    if (clash) throw new Error(`A customer account already uses ${email}; choose another ADMIN_EMAIL`);
    await prisma.user.create({
      data: { email, name, role: "ADMIN", passwordHash: await hashPassword(password) },
    });
    console.log(`[seed] Admin account created: ${email}`);
    return;
  }

  // Only one admin: keep the existing account in sync with .env.
  const data: { email?: string; name?: string; passwordHash?: string } = {};
  if (existingAdmin.email !== email) data.email = email;
  if (existingAdmin.name !== name) data.name = name;
  if (resetPassword) {
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }
    data.passwordHash = await hashPassword(password);
  }
  if (Object.keys(data).length) {
    await prisma.user.update({ where: { id: existingAdmin.id }, data });
    if (data.passwordHash) {
      await prisma.refreshToken.updateMany({
        where: { userId: existingAdmin.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    console.log(`[seed] Admin account updated (${Object.keys(data).join(", ")})`);
    if (resetPassword) console.log("[seed] Password was reset. Set ADMIN_RESET_PASSWORD=false in .env now.");
  } else {
    console.log(`[seed] Admin account OK: ${existingAdmin.email}`);
  }
}

async function seedSettings() {
  await prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  console.log("[seed] Settings OK");
}

async function main() {
  await seedAdmin();
  await seedSettings();
  await seedCategories();
  if (process.env.SEED_SAMPLE_DATA === "true") await seedSampleProducts();
}

main()
  .catch((e) => {
    console.error("[seed] Failed:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
