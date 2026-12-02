import { beforeEach, describe, expect, it } from "vitest";
import * as themesRoute from "@/app/api/v1/admin/themes/route";
import * as themeKeyRoute from "@/app/api/v1/admin/themes/[key]/route";
import { GET as publicThemeRoute } from "@/app/api/v1/theme/route";
import { prisma } from "@/server/db";
import { activeTheme, listThemes, setThemeMode, updateTheme } from "@/server/services/themes";
import { adminHeaders, ctx, makeRequest, noCtx, resetDb } from "../helpers";

const at = (day: string) => new Date(`${day}T12:00:00+04:00`);
const blank = { bannerEn: "", bannerFr: "", bannerUrl: null, startDay: null, endDay: null };

let H: Record<string, string>;
beforeEach(async () => {
  await resetDb();
  H = await adminHeaders();
});

describe("festive themes", () => {
  it("are created with defaults: Christmas 1–26 Dec, Valentine's 7–14 Feb, others without dates", async () => {
    const rows = await listThemes(at("2026-11-20"));
    expect(rows.map((r) => r.key)).toEqual(["CHRISTMAS", "VALENTINE", "DIWALI", "CNY"]);
    expect(rows[0].bannerEn).toMatch(/Christmas/);
    expect((await activeTheme("en", at("2026-12-01")))?.key).toBe("CHRISTMAS");
    expect((await activeTheme("en", at("2026-12-26")))?.key).toBe("CHRISTMAS");
    expect(await activeTheme("en", at("2026-12-27"))).toBeNull();
    expect((await activeTheme("en", at("2027-02-14")))?.key).toBe("VALENTINE");
    expect(await activeTheme("en", at("2026-11-30"))).toBeNull();
  });

  it("AUTO picks the theme that started last when dates overlap; OFF and forced modes win", async () => {
    await listThemes(at("2026-11-20"));
    await updateTheme("DIWALI", { ...blank, bannerEn: "Diwali", startDay: "2026-12-05", endDay: "2026-12-10" });
    expect((await activeTheme("en", at("2026-12-08")))?.key).toBe("DIWALI");
    expect((await activeTheme("en", at("2026-12-11")))?.key).toBe("CHRISTMAS");

    await setThemeMode("OFF");
    expect(await activeTheme("en", at("2026-12-08"))).toBeNull();
    await setThemeMode("CNY");
    expect((await activeTheme("en", at("2026-07-01")))?.key).toBe("CNY");
  });

  it("shows the banner in French, falling back to English; an empty banner means no strip", async () => {
    await setThemeMode("VALENTINE");
    await updateTheme("VALENTINE", { ...blank, bannerEn: "Love it", bannerFr: "", bannerUrl: "/?sale=1" });
    expect(await activeTheme("fr")).toEqual({ key: "VALENTINE", slug: "valentine", banner: { text: "Love it", url: "/?sale=1" } });
    await updateTheme("VALENTINE", { ...blank, bannerEn: "Love it", bannerFr: "Coup de cœur" });
    expect((await activeTheme("fr"))?.banner?.text).toBe("Coup de cœur");
    await updateTheme("VALENTINE", blank);
    expect((await activeTheme("en"))?.banner).toBeNull();
  });
});

describe("themes API", () => {
  const put = (key: string, body: unknown, headers = H) =>
    themeKeyRoute.PUT(makeRequest(`/api/v1/admin/themes/${key}`, { method: "PUT", headers, body }), ctx({ key }));
  const valid = { bannerEn: "Christmas sale", bannerFr: "Soldes de Noël", bannerUrl: "/?sale=1", startDay: "2026-12-10", endDay: "2026-12-24" };

  it("requires an admin", async () => {
    expect((await themesRoute.GET(makeRequest("/api/v1/admin/themes"), noCtx)).status).toBe(401);
    expect((await put("christmas", valid, {})).status).toBe(401);
  });

  it("validates dates and links", async () => {
    for (const bad of [
      { ...valid, endDay: "2026-12-01" },
      { ...valid, endDay: "" },
      { ...valid, startDay: "2026-13-40" },
      { ...valid, bannerUrl: "javascript:alert(1)" },
      { ...valid, bannerUrl: "//evil.example" },
      { ...valid, bannerUrl: "http://example.com" },
      { ...valid, bannerEn: "x".repeat(141) },
    ]) {
      expect((await put("christmas", bad)).status, JSON.stringify(bad)).toBe(422);
    }
    expect((await put("halloween", valid)).status).toBe(404);
  });

  it("saves a theme, switches mode and serves the public theme", async () => {
    const res = await put("christmas", valid);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ key: "CHRISTMAS", startDay: "2026-12-10", endDay: "2026-12-24", bannerUrl: "/?sale=1" });
    const row = await prisma.theme.findUniqueOrThrow({ where: { key: "CHRISTMAS" } });
    expect(row.endsAt?.toISOString()).toBe("2026-12-24T20:00:00.000Z"); // 00:00 on 25 Dec in Mauritius

    expect((await themesRoute.PATCH(makeRequest("/x", { method: "PATCH", headers: H, body: { mode: "SUMMER" } }), noCtx)).status).toBe(422);
    const patched = await themesRoute.PATCH(makeRequest("/x", { method: "PATCH", headers: H, body: { mode: "CHRISTMAS" } }), noCtx);
    expect(await patched.json()).toMatchObject({ mode: "CHRISTMAS", showingNow: "CHRISTMAS" });

    const pub = await (await publicThemeRoute(makeRequest("/api/v1/theme?locale=fr"), noCtx)).json();
    expect(pub).toEqual({ theme: { key: "CHRISTMAS", slug: "christmas", banner: { text: "Soldes de Noël", url: "/?sale=1" } } });
  });
});
