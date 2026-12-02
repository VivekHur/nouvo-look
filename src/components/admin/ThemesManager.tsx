"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiClientError, errorMessage } from "@/lib/admin-api";
import { THEMES, type ThemeKey, type ThemeMode } from "@/lib/themes";
import { Button, Card, ErrorBox, Field, inputCls } from "./ui";

type ThemeRow = {
  key: ThemeKey;
  name: string;
  bannerEn: string;
  bannerFr: string;
  bannerUrl: string | null;
  startDay: string | null;
  endDay: string | null;
  inDates: boolean;
};

type Overview = { mode: ThemeMode; showingNow: ThemeKey | null; themes: ThemeRow[] };

export function ThemesManager({ overview }: { overview: Overview }) {
  const router = useRouter();
  const [mode, setMode] = useState<ThemeMode>(overview.mode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function changeMode(next: ThemeMode) {
    const before = mode;
    setMode(next);
    setBusy(true);
    setError(null);
    try {
      await api("/api/v1/admin/themes", { method: "PATCH", body: { mode: next } });
      router.refresh();
    } catch (err) {
      setMode(before);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const showing = overview.showingNow ? THEMES[overview.showingNow] : null;
  const options: { value: ThemeMode; label: string; hint: string }[] = [
    { value: "AUTO", label: "Automatic", hint: "Each theme shows during its dates below. If dates overlap, the one that started last wins." },
    { value: "OFF", label: "Off", hint: "No theme, whatever the dates." },
    ...overview.themes.map((t) => ({ value: t.key as ThemeMode, label: `${THEMES[t.key].emoji} Show ${t.name} now`, hint: "Ignores the dates until you switch back." })),
  ];

  return (
    <div className="space-y-4">
      <Card title="What the shop shows">
        <p className="mb-4 rounded-lg bg-blush-50 px-3 py-2 text-sm" role="status">
          Showing now: <strong>{showing ? `${showing.emoji} ${showing.name}` : "no theme"}</strong>
        </p>
        <fieldset className="space-y-2" disabled={busy}>
          <legend className="sr-only">Theme mode</legend>
          {options.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line px-3 py-2.5 has-[:checked]:border-rose-600 has-[:checked]:bg-blush-50">
              <input type="radio" name="mode" className="mt-1 accent-rose-600" checked={mode === o.value} onChange={() => changeMode(o.value)} />
              <span>
                <span className="block text-sm font-medium">{o.label}</span>
                <span className="block text-xs text-muted">{o.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <ErrorBox message={error} />
      </Card>

      {overview.themes.map((t) => (
        <ThemeCard key={t.key} theme={t} showing={overview.showingNow === t.key} />
      ))}
    </div>
  );
}

function ThemeCard({ theme, showing }: { theme: ThemeRow; showing: boolean }) {
  const router = useRouter();
  const look = THEMES[theme.key];
  const [bannerEn, setBannerEn] = useState(theme.bannerEn);
  const [bannerFr, setBannerFr] = useState(theme.bannerFr);
  const [bannerUrl, setBannerUrl] = useState(theme.bannerUrl ?? "");
  const [startDay, setStartDay] = useState(theme.startDay ?? "");
  const [endDay, setEndDay] = useState(theme.endDay ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setProblems([]);
    setSaved(false);
    try {
      await api(`/api/v1/admin/themes/${theme.key.toLowerCase()}`, {
        method: "PUT",
        body: { bannerEn, bannerFr, bannerUrl, startDay, endDay },
      });
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiClientError) setProblems(err.problems.filter((x) => x !== errorMessage(err)));
    } finally {
      setBusy(false);
    }
  }

  const preview = bannerEn.trim();
  const gradient =
    theme.key === "CHRISTMAS" ? "linear-gradient(90deg,#8f1d17,#1f5c3f,#8f1d17)" : `linear-gradient(90deg,${look.swatches[0]},${look.swatches[1]},${look.swatches[0]})`;

  return (
    <Card
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span aria-hidden="true">{look.emoji}</span> {theme.name}
          {showing && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white">Showing now</span>}
          {!showing && theme.inDates && <span className="rounded-full bg-blush-100 px-2 py-0.5 text-[11px]">In its dates</span>}
        </span>
      }
      actions={
        <span className="flex gap-1" aria-hidden="true">
          {look.swatches.map((c) => (
            <span key={c} className="h-5 w-5 rounded-full border border-line" style={{ background: c }} />
          ))}
        </span>
      }
    >
      <form onSubmit={save} className="space-y-4">
        <p className="text-sm text-muted">{look.description}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First day" hint="Mauritius time. Leave both dates empty to only use it by hand.">
            <input className={inputCls} type="date" value={startDay} onChange={(e) => setStartDay(e.target.value)} />
          </Field>
          <Field label="Last day (included)">
            <input className={inputCls} type="date" value={endDay} min={startDay || undefined} onChange={(e) => setEndDay(e.target.value)} />
          </Field>
        </div>
        <Field label="Banner message (English)" hint="Shown in a strip above the header. Leave empty for no banner (decorations still show).">
          <input className={inputCls} value={bannerEn} maxLength={140} onChange={(e) => setBannerEn(e.target.value)} />
        </Field>
        <Field label="Banner message (French)" hint="Empty = the English message is used.">
          <input className={inputCls} value={bannerFr} maxLength={140} onChange={(e) => setBannerFr(e.target.value)} />
        </Field>
        <Field label="Banner link (optional)" hint="A page on the shop, e.g. /?sale=1 or /?category=dresses, or a full https:// link.">
          <input className={inputCls} value={bannerUrl} maxLength={300} placeholder="/?sale=1" onChange={(e) => setBannerUrl(e.target.value)} />
        </Field>
        {preview && (
          <div>
            <p className="mb-1 text-xs font-medium text-muted">Preview</p>
            <div className="rounded-lg px-4 py-2 text-center text-sm font-medium text-white" style={{ backgroundImage: gradient }}>
              {look.emoji} {preview}
              {bannerUrl.trim() && " →"} {look.emoji}
            </div>
          </div>
        )}
        <ErrorBox message={error} problems={problems} />
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
          {saved && (
            <span className="text-sm text-muted" role="status">
              Saved.
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}
