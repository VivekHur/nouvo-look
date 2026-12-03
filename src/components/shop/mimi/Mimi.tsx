"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CART_ADDED_EVENT } from "../cart/CartDrawerProvider";
import { WISH_ADDED_EVENT } from "../WishlistButton";
import { MimiFigure, type MimiPose } from "./MimiFigure";
import { useThemeSlug } from "../theme/ThemeContext";
import { type Act, HopAct, PeekAct, PullAct, Sparkles, TryOnAct, Zzz } from "./adventures";

/**
 * Mimi, the shop mascot. Lives in the header next to the logo: walks around,
 * watches the pointer, hops toward clicks, waves when clicked, cheers when
 * something goes into the cart.
 *
 * On computers she also has little adventures every 20–35 s: peeking from
 * behind a photo with puppy eyes, hopping across photos, trying a piece on,
 * pulling the cart tab, a sunglasses pose; and she naps when nobody moves.
 * With "reduce motion" none of that runs and she stands still.
 */

type Mode = "idle" | "walk" | "look" | "wave" | "happy" | "sleep" | "pose";

const POSE: Record<Mode, MimiPose> = { idle: "stand", walk: "walk", look: "stand", wave: "wave", happy: "cheer", sleep: "sleep", pose: "pose" };
const MIN_WIDTH = 32; // smallest rendered width (phones), px
const SPEED = 18; // px per second
const NAP_AFTER = 25_000;
const LINES = ["line1", "line2", "line3", "line4", "line5", "line6"] as const;
const PEEK_LINES = ["peek1", "peek2", "peek3"] as const;
const DESKTOP = "(min-width: 1024px) and (hover: hover) and (pointer: fine)";

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];

export function Mimi() {
  const t = useTranslations("mascot");
  const costume = useThemeSlug();
  const areaRef = useRef<HTMLDivElement>(null);
  const herRef = useRef<HTMLButtonElement>(null);
  const svgWrapRef = useRef<HTMLSpanElement>(null);
  const pupilsRef = useRef<SVGGElement>(null);
  const sim = useRef({ x: 4, dir: 1 as 1 | -1, range: 0, mode: "idle" as Mode, until: 0, reduced: true, desktop: false, away: false, lastActive: 0 });
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [visible, setVisible] = useState(false);
  const [mode, setModeState] = useState<Mode>("idle");
  const [facing, setFacing] = useState<1 | -1>(1);
  const [hop, setHop] = useState(0);
  const [bubble, setBubble] = useState<string | null>(null);
  const [hearts, setHearts] = useState<number[]>([]);
  const [act, setAct] = useState<Act | null>(null);

  const place = useCallback(() => {
    if (herRef.current) herRef.current.style.transform = `translateX(${Math.round(sim.current.x)}px)`;
  }, []);

  const setMode = useCallback((m: Mode, ms: number) => {
    sim.current.mode = m;
    sim.current.until = performance.now() + ms;
    setModeState(m);
  }, []);

  const turn = useCallback((d: 1 | -1) => {
    sim.current.dir = d;
    setFacing(d);
  }, []);

  const say = useCallback((text: string, ms = 2600) => {
    setBubble(text);
    clearTimeout(bubbleTimer.current);
    bubbleTimer.current = setTimeout(() => setBubble(null), ms);
  }, []);

  /** Moves the eye highlights (at most ~1.3 units) toward a point on screen. */
  const lookAt = useCallback((x: number, y: number) => {
    const wrap = svgWrapRef.current;
    const pupils = pupilsRef.current;
    if (!wrap || !pupils) return;
    const r = wrap.getBoundingClientRect();
    const dx = x - (r.left + r.width / 2);
    const dy = y - (r.top + r.height * 0.38);
    const len = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, len / 120);
    const ux = (dx / len) * 1.3 * k * sim.current.dir; // the drawing is mirrored when facing left
    const uy = (dy / len) * 1.1 * k;
    pupils.setAttribute("transform", `translate(${ux.toFixed(2)} ${uy.toFixed(2)})`);
  }, []);

  /** Fits the walking range to the free space in the header. */
  const measure = useCallback(() => {
    const area = areaRef.current;
    if (!area) return;
    const w = area.clientWidth;
    const her = herRef.current?.offsetWidth ?? MIN_WIDTH;
    sim.current.range = Math.max(0, w - her - 8);
    sim.current.x = Math.min(sim.current.x, sim.current.range);
    setVisible(w >= MIN_WIDTH + 2);
    place();
  }, [place]);

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const ro = new ResizeObserver(measure);
    ro.observe(area);
    return () => ro.disconnect();
  }, [measure]);

  useEffect(() => {
    if (visible) measure();
  }, [visible, measure]);

  const wake = useCallback(() => {
    const s = sim.current;
    s.lastActive = performance.now();
    if (s.mode === "sleep") {
      setMode("look", 1200);
      setHop((h) => h + 1);
    }
  }, [setMode]);

  // Walk / idle / nap loop and pointer reactions (skipped entirely with reduced motion).
  useEffect(() => {
    const s = sim.current;
    s.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (s.reduced) return;
    const mq = window.matchMedia(DESKTOP);
    s.desktop = mq.matches;
    const onMq = () => (s.desktop = mq.matches);
    mq.addEventListener("change", onMq);
    s.lastActive = performance.now();

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!s.away) {
        if (s.desktop && s.mode !== "sleep" && now - s.lastActive > NAP_AFTER) {
          setMode("sleep", Infinity);
        } else if (now > s.until) {
          const canWalk = s.range > 24;
          if (canWalk && (s.mode !== "walk" ? Math.random() < 0.7 : Math.random() < 0.4)) {
            if (Math.random() < 0.3) turn(s.dir === 1 ? -1 : 1);
            setMode("walk", rand(2500, 6000));
          } else {
            setMode("idle", rand(1500, 3500));
          }
        }
        if (s.mode === "walk") {
          s.x += s.dir * SPEED * dt;
          if (s.x >= s.range) {
            s.x = s.range;
            turn(-1);
          } else if (s.x <= 0) {
            s.x = 0;
            turn(1);
          }
          place();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    let pending = false;
    let px = 0;
    let py = 0;
    const onMove = (e: PointerEvent) => {
      wake();
      px = e.clientX;
      py = e.clientY;
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        lookAt(px, py);
      });
    };
    const onDown = (e: PointerEvent) => {
      wake();
      const her = herRef.current;
      if (!her || her.contains(e.target as Node) || s.away) return;
      const r = her.getBoundingClientRect();
      turn(e.clientX < r.left + r.width / 2 ? -1 : 1);
      setMode("look", 1400);
      setHop((h) => h + 1);
      lookAt(e.clientX, e.clientY);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("keydown", wake);
    window.addEventListener("scroll", wake, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      mq.removeEventListener("change", onMq);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", wake);
      window.removeEventListener("scroll", wake);
    };
  }, [lookAt, place, setMode, turn, wake]);

  // Cheer when something goes into the cart.
  useEffect(() => {
    const onAdded = () => {
      if (!sim.current.reduced && !sim.current.away) {
        setMode("happy", 1800);
        setHop((h) => h + 1);
        const id = Date.now();
        setHearts((hs) => [...hs, id]);
        setTimeout(() => setHearts((hs) => hs.filter((h) => h !== id)), 1500);
      }
      if (!sim.current.away) say(t("added"));
    };
    window.addEventListener(CART_ADDED_EVENT, onAdded);
    window.addEventListener(WISH_ADDED_EVENT, onAdded);
    return () => {
      window.removeEventListener(CART_ADDED_EVENT, onAdded);
      window.removeEventListener(WISH_ADDED_EVENT, onAdded);
    };
  }, [say, setMode, t]);

  useEffect(() => () => clearTimeout(bubbleTimer.current), []);

  // ------------------------------------------------------------ Adventures (computer only)

  /** Starts an adventure, or returns false when it can't happen right now. */
  const startAdventure = useCallback(
    (kind: "peek" | "hop" | "tryon" | "pull" | "pose"): boolean => {
      const s = sim.current;
      if (s.away || s.mode === "sleep") return false;
      if (kind === "pose") {
        setMode("pose", 3000);
        return true;
      }
      // Photos fully on screen, below the sticky header.
      const onScreen = Array.from(document.querySelectorAll<HTMLElement>("[data-mimi-card]")).filter((card) => {
        const r = card.querySelector("[data-mimi-img]")?.getBoundingClientRect();
        return !!r && r.top > 110 && r.bottom < innerHeight - 10 && r.left >= 0 && r.right <= innerWidth;
      });
      const available = onScreen.filter((c) => c.dataset.available === "1");
      let next: Act | null = null;
      if (kind === "peek" && available.length) next = { kind, card: pick(available), text: t(pick(PEEK_LINES)) };
      if (kind === "tryon" && available.length) next = { kind, card: pick(available), text: t("tryon") };
      if (kind === "hop" && onScreen.length >= 2) {
        const start = Math.floor(Math.random() * (onScreen.length - 1));
        next = { kind, cards: onScreen.slice(start, start + 2 + Math.floor(Math.random() * 2)) };
      }
      if (kind === "pull") {
        const tab = document.querySelector<HTMLElement>("[data-cart-tab]");
        if (tab && tab.getBoundingClientRect().width > 0) next = { kind, tab, text: t("pull") };
      }
      if (!next) return false;
      s.away = true;
      setBubble(null);
      setAct(next);
      return true;
    },
    [setMode, t],
  );

  const endAdventure = useCallback(() => {
    sim.current.away = false;
    setAct(null);
    setMode("look", 900);
    setHop((h) => h + 1);
  }, [setMode]);

  // Every 18–35 s, maybe an adventure (computer only, page visible, nobody typing).
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = (ms: number) => {
      timer = setTimeout(() => {
        const busy =
          document.visibilityState !== "visible" ||
          !sim.current.desktop ||
          document.activeElement?.matches("input, textarea, select") ||
          document.querySelector('aside[role="dialog"][aria-hidden="false"]');
        if (!busy) {
          const order = ["peek", "hop", "tryon", "pull", "pose", "peek", "hop"].sort(() => Math.random() - 0.5) as Parameters<typeof startAdventure>[0][];
          order.some((k) => startAdventure(k));
        }
        schedule(rand(18_000, 35_000));
      }, ms);
    };
    schedule(rand(9_000, 16_000));
    if (process.env.NODE_ENV !== "production") {
      // Development helper: window.__mimi("peek") etc.
      (window as unknown as { __mimi?: typeof startAdventure }).__mimi = startAdventure;
    }
    return () => clearTimeout(timer);
  }, [startAdventure]);

  const onClickHer = () => {
    if (!sim.current.reduced) {
      setMode("wave", 1600);
      setHop((h) => h + 1);
    }
    say(t(pick(LINES)));
  };

  const away = act !== null;

  return (
    <div ref={areaRef} className="relative ml-1 min-w-0 flex-1 self-stretch max-[359px]:invisible sm:ml-2">
      {visible && (
        <button
          ref={herRef}
          type="button"
          onClick={onClickHer}
          aria-label={t("label")}
          data-pose={POSE[mode]}
          className={`nl-mimi absolute bottom-1 left-0 block h-[45px] w-8 rounded-full outline-offset-2 transition-opacity duration-300 sm:bottom-1 sm:h-[56px] sm:w-10 ${away ? "pointer-events-none opacity-0" : "opacity-100"}`}
        >
          <span ref={svgWrapRef} key={hop} className={`block ${hop ? "nl-hop" : ""}`}>
            <MimiFigure ref={pupilsRef} pose={POSE[mode]} facing={facing} costume={costume} className="h-[45px] w-8 transition-transform duration-150 sm:h-[56px] sm:w-10" />
          </span>
          {mode === "pose" && <Sparkles />}
          {mode === "sleep" && <Zzz />}
          {hearts.map((id) => (
            <span key={id} aria-hidden="true" className="nl-heart pointer-events-none absolute -top-1 left-1/2 text-sm text-rose-600">
              ♥
            </span>
          ))}
          {bubble && (
            <span
              aria-hidden="true"
              className="nl-bubble pointer-events-none absolute left-1/2 top-full z-10 mt-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-xs text-white shadow-md before:absolute before:-top-1 before:left-1/2 before:h-2 before:w-2 before:-translate-x-1/2 before:rotate-45 before:bg-ink"
            >
              {bubble}
            </span>
          )}
        </button>
      )}
      <span className="sr-only" aria-live="polite">
        {bubble}
      </span>
      {act?.kind === "peek" && <PeekAct act={act} onDone={endAdventure} />}
      {act?.kind === "tryon" && <TryOnAct act={act} onDone={endAdventure} />}
      {act?.kind === "hop" && <HopAct act={act} onDone={endAdventure} />}
      {act?.kind === "pull" && <PullAct act={act} onDone={endAdventure} />}
    </div>
  );
}
