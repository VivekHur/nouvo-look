"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MimiFigure, MimiHands, type MimiPose } from "./MimiFigure";
import { useThemeSlug } from "../theme/ThemeContext";

/**
 * Mimi's little adventures out on the page (computer only). Each one is a
 * short scripted scene that ends by calling onDone(). Movement uses the Web
 * Animations API (CSS animations driven from code); no animation library.
 */

export const ACT_W = 52;
export const ACT_H = 72;

export type Act =
  | { kind: "peek"; card: HTMLElement; text: string }
  | { kind: "tryon"; card: HTMLElement; text: string }
  | { kind: "hop"; cards: HTMLElement[] }
  | { kind: "pull"; tab: HTMLElement; text: string };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Speech bubble above her head. */
export function Bubble({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`nl-bubble-in pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-xs text-white shadow-md after:absolute after:-bottom-1 after:left-1/2 after:h-2 after:w-2 after:-translate-x-1/2 after:rotate-45 after:bg-ink ${className}`}
    >
      {text}
    </span>
  );
}

/** Runs a scene while mounted; stops quietly if unmounted halfway. */
function useScene(scene: (alive: () => boolean) => Promise<void>, onDone: () => void) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let live = true;
    scene(() => live)
      .catch(() => undefined)
      .finally(() => live && done.current());
    return () => {
      live = false;
    };
    // The scene is fixed for the life of the component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function openCard(card: HTMLElement) {
  card.querySelector<HTMLAnchorElement>("a[href]")?.click();
}

const cardImage = (card: HTMLElement) => card.querySelector<HTMLElement>("[data-mimi-img]");

// ---------------------------------------------------------------- Peek

/** Peeks out from behind a photo with puppy eyes: "This one?" */
export function PeekAct({ act, onDone }: { act: Extract<Act, { kind: "peek" }>; onDone: () => void }) {
  const costume = useThemeSlug();
  const riseRef = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(false);
  const img = cardImage(act.card);
  const left = useMemo(() => Math.round(rand(0.12, 0.62) * (img?.clientWidth ?? 200)), [img]);
  const visible = Math.round(ACT_H * 0.58); // her head, above the photo's top edge

  useScene(async (alive) => {
    const rise = riseRef.current;
    if (!rise) return;
    await rise.animate([{ transform: `translateY(${visible + 4}px)` }, { transform: "translateY(0)" }], {
      duration: 750,
      easing: "cubic-bezier(.3,1.35,.5,1)",
      fill: "forwards",
    }).finished;
    if (!alive()) return;
    setUp(true);
    await wait(4600);
    if (!alive()) return;
    setUp(false);
    await rise.animate([{ transform: "translateY(0)" }, { transform: `translateY(${visible + 4}px)` }], { duration: 450, easing: "ease-in", fill: "forwards" })
      .finished;
  }, onDone);

  if (!img) return null;
  return createPortal(
    <>
      {/* Behind the photo (the photo is z-[1]). */}
      <div className="pointer-events-none absolute z-0" style={{ left, top: -visible, width: ACT_W, height: ACT_H }}>
        <div ref={riseRef} style={{ transform: `translateY(${visible + 4}px)` }}>
          <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => openCard(act.card)} className="pointer-events-auto block">
            <MimiFigure costume={costume} pose="peek" className="h-[72px] w-[52px]" />
          </button>
        </div>
      </div>
      {/* Hands gripping the edge and the bubble, in front of the photo. */}
      <div
        className={`pointer-events-none absolute z-[2] transition-opacity duration-200 ${up ? "opacity-100" : "opacity-0"}`}
        style={{ left, top: -4, width: ACT_W }}
      >
        <MimiHands className="h-[10px] w-[52px]" />
        {up && <Bubble text={act.text} className="mb-[46px]" />}
      </div>
    </>,
    act.card,
  );
}

// ---------------------------------------------------------------- Try on

/** Pops up in front of a photo, holds a tiny copy against herself, then cheers. */
export function TryOnAct({ act, onDone }: { act: Extract<Act, { kind: "tryon" }>; onDone: () => void }) {
  const costume = useThemeSlug();
  const boxRef = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState<MimiPose>("tryon");
  const [talk, setTalk] = useState(false);
  const img = cardImage(act.card);
  const photo = img?.querySelector("img")?.currentSrc || img?.querySelector("img")?.getAttribute("src") || null;
  const top = (img?.clientHeight ?? 300) - ACT_H - 6;

  useScene(async (alive) => {
    const box = boxRef.current;
    if (!box) return;
    await box.animate([{ transform: "scale(0)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: 450, easing: "ease-out", fill: "forwards" })
      .finished;
    if (!alive()) return;
    setTalk(true);
    await wait(2600);
    if (!alive()) return;
    setTalk(false);
    setPose("cheer");
    await wait(1300);
    if (!alive()) return;
    await box.animate([{ transform: "scale(1)" }, { transform: "scale(0)" }], { duration: 300, easing: "ease-in", fill: "forwards" }).finished;
  }, onDone);

  if (!img) return null;
  return createPortal(
    <div ref={boxRef} className="absolute left-2 z-[2] origin-bottom" style={{ top, width: ACT_W, height: ACT_H, transform: "scale(0)" }}>
      <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => openCard(act.card)} className="nl-mimi block" data-pose={pose}>
        <MimiFigure costume={costume} pose={pose} holding={photo} className="h-[72px] w-[52px]" />
      </button>
      {talk && <Bubble text={act.text} />}
      {pose === "cheer" && <Sparkles />}
    </div>,
    act.card,
  );
}

// ---------------------------------------------------------------- Hop

/** Hops from the top of one photo to the next, then jumps away. */
export function HopAct({ act, onDone }: { act: Extract<Act, { kind: "hop" }>; onDone: () => void }) {
  const costume = useThemeSlug();
  const boxRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState<MimiPose>("stand");
  const [facing, setFacing] = useState<1 | -1>(1);

  useScene(async (alive) => {
    const box = boxRef.current;
    const body = bodyRef.current;
    if (!box || !body) return;
    const spot = (card: HTMLElement) => {
      const r = (cardImage(card) ?? card).getBoundingClientRect();
      return { x: r.left + scrollX + r.width * rand(0.3, 0.6) - ACT_W / 2, y: r.top + scrollY - ACT_H + 2 };
    };
    const at = (p: { x: number; y: number }) => `translate(${p.x}px, ${p.y}px)`;
    const arc = (a: { x: number; y: number }, b: { x: number; y: number }, height: number) =>
      Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        return { transform: at({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - 4 * height * t * (1 - t) }) };
      });

    let here = spot(act.cards[0]);
    box.style.transform = at(here);
    await body.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 350, easing: "ease-out", fill: "forwards" }).finished;
    for (const card of act.cards.slice(1)) {
      if (!alive()) return;
      await wait(650);
      const next = spot(card);
      setFacing(next.x >= here.x ? 1 : -1);
      setPose("jump");
      await box.animate(arc(here, next, 40 + Math.min(45, Math.abs(next.x - here.x) / 8)), { duration: 650, easing: "linear", fill: "forwards" }).finished;
      if (!alive()) return;
      setPose("stand");
      body.animate([{ transform: "scale(1.12, .86)" }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" });
      here = next;
    }
    await wait(800);
    if (!alive()) return;
    setPose("jump");
    const away = { x: here.x + 40 * (Math.random() < 0.5 ? -1 : 1), y: here.y - 30 };
    box.animate(arc(here, away, 60), { duration: 500, easing: "linear", fill: "forwards" });
    await body.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.4)" }], { duration: 500, easing: "ease-in", fill: "forwards" }).finished;
  }, onDone);

  return createPortal(
    <div ref={boxRef} className="pointer-events-none absolute left-0 top-0 z-20" style={{ width: ACT_W, height: ACT_H }}>
      <div ref={bodyRef} className="nl-mimi origin-bottom" data-pose={pose} style={{ transform: "scale(0)" }}>
        <MimiFigure costume={costume} pose={pose} facing={facing} className="h-[72px] w-[52px]" />
      </div>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------- Pull the cart tab

/** Grabs the floating cart tab and tries to drag it open. It's too heavy. */
export function PullAct({ act, onDone }: { act: Extract<Act, { kind: "pull" }>; onDone: () => void }) {
  const costume = useThemeSlug();
  const boxRef = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState<MimiPose>("stand");
  const [talk, setTalk] = useState(false);
  const r = act.tab.getBoundingClientRect();
  const left = r.left - ACT_W + 12;
  const top = r.top + r.height / 2 - ACT_H * 0.62;

  useScene(async (alive) => {
    const box = boxRef.current;
    if (!box) return;
    await box.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 350, easing: "ease-out", fill: "forwards" }).finished;
    if (!alive()) return;
    await wait(400);
    setPose("pull");
    setTalk(true);
    const tug = [0, -14, -5, -20, -8, -26, -12, 0].map((x) => ({ transform: `translateX(${x}px)` }));
    const timing = { duration: 2000, easing: "ease-in-out" };
    act.tab.animate(tug, timing);
    await box.animate(
      tug.map((k, i) => (i === tug.length - 1 ? { transform: "translateX(-26px)" } : k)),
      { ...timing, fill: "forwards" },
    ).finished;
    if (!alive()) return;
    // The tab snaps back and she tumbles off.
    setTalk(false);
    setPose("jump");
    await box.animate(
      [
        { transform: "translateX(-26px) rotate(0)", opacity: 1 },
        { transform: "translate(-70px, -20px) rotate(-35deg)", opacity: 1, offset: 0.4 },
        { transform: "translate(-110px, 60px) rotate(-90deg)", opacity: 0 },
      ],
      { duration: 800, easing: "ease-in", fill: "forwards" },
    ).finished;
  }, onDone);

  return createPortal(
    <div ref={boxRef} className="pointer-events-none fixed z-40 origin-bottom" style={{ left, top, width: ACT_W, height: ACT_H, transform: "scale(0)" }}>
      <div className="nl-mimi" data-pose={pose}>
        <MimiFigure costume={costume} pose={pose} className="h-[72px] w-[52px]" />
      </div>
      {talk && <Bubble text={act.text} />}
    </div>,
    document.body,
  );
}

/** A few sparkles around her (sunglasses pose, try-on). */
export function Sparkles() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span className="nl-sparkle absolute -left-2 top-1 text-xs">✨</span>
      <span className="nl-sparkle absolute -right-2 top-4 text-[10px] [animation-delay:.25s]">✨</span>
      <span className="nl-sparkle absolute -right-1 -top-2 text-[9px] [animation-delay:.5s]">✦</span>
    </span>
  );
}

/** "z z z" while she naps. */
export function Zzz() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute -right-2 -top-2 font-display text-sm text-muted">
      <span className="nl-zzz absolute left-0 top-2">z</span>
      <span className="nl-zzz absolute left-2 top-0 text-xs [animation-delay:.8s]">z</span>
      <span className="nl-zzz absolute left-4 -top-2 text-[10px] [animation-delay:1.6s]">z</span>
    </span>
  );
}
