"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CART_ADDED_EVENT } from "./cart/CartDrawerProvider";

/**
 * Mimi, the shop's little mascot: walks around next to the logo, watches the
 * pointer, hops when you click somewhere, waves when clicked and cheers when
 * something is added to the cart. With "reduce motion" she just stands still.
 */

type Mode = "idle" | "walk" | "look" | "wave" | "happy";

const MIN_WIDTH = 26; // smallest rendered width (phones), px
const SPEED = 16; // px per second
const LINES = ["line1", "line2", "line3", "line4", "line5", "line6"] as const;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

export function Mascot() {
  const t = useTranslations("mascot");
  const areaRef = useRef<HTMLDivElement>(null);
  const herRef = useRef<HTMLButtonElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pupilsRef = useRef<SVGGElement>(null);
  const sim = useRef({ x: 4, dir: 1 as 1 | -1, range: 0, mode: "idle" as Mode, until: 0, reduced: true });
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [visible, setVisible] = useState(false);
  const [mode, setModeState] = useState<Mode>("idle");
  const [facing, setFacing] = useState<1 | -1>(1);
  const [hop, setHop] = useState(0);
  const [bubble, setBubble] = useState<string | null>(null);
  const [hearts, setHearts] = useState<number[]>([]);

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

  const say = useCallback((text: string) => {
    setBubble(text);
    clearTimeout(bubbleTimer.current);
    bubbleTimer.current = setTimeout(() => setBubble(null), 2600);
  }, []);

  /** Moves the pupils (at most ~1.3 units) toward a point on screen. */
  const lookAt = useCallback((x: number, y: number) => {
    const svg = svgRef.current;
    const pupils = pupilsRef.current;
    if (!svg || !pupils) return;
    const r = svg.getBoundingClientRect();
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

  // Walk / idle loop and pointer reactions (skipped entirely with reduced motion).
  useEffect(() => {
    const s = sim.current;
    s.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (s.reduced) return;

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (now > s.until) {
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
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    let pending = false;
    let px = 0;
    let py = 0;
    const onMove = (e: PointerEvent) => {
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
      const her = herRef.current;
      if (!her || her.contains(e.target as Node)) return;
      const r = her.getBoundingClientRect();
      turn(e.clientX < r.left + r.width / 2 ? -1 : 1);
      setMode("look", 1400);
      setHop((h) => h + 1);
      lookAt(e.clientX, e.clientY);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [lookAt, place, setMode, turn]);

  // Cheer when something goes into the cart.
  useEffect(() => {
    const onAdded = () => {
      if (!sim.current.reduced) {
        setMode("happy", 1800);
        setHop((h) => h + 1);
        const id = Date.now();
        setHearts((hs) => [...hs, id]);
        setTimeout(() => setHearts((hs) => hs.filter((h) => h !== id)), 1500);
      }
      say(t("added"));
    };
    window.addEventListener(CART_ADDED_EVENT, onAdded);
    return () => window.removeEventListener(CART_ADDED_EVENT, onAdded);
  }, [say, setMode, t]);

  useEffect(() => () => clearTimeout(bubbleTimer.current), []);

  const onClickHer = () => {
    if (!sim.current.reduced) {
      setMode("wave", 1600);
      setHop((h) => h + 1);
    }
    say(t(LINES[Math.floor(Math.random() * LINES.length)]));
  };

  const smiling = mode === "happy" || mode === "wave";

  return (
    <div ref={areaRef} className="relative ml-1 min-w-0 flex-1 self-stretch sm:ml-2">
      {visible && (
        <button
          ref={herRef}
          type="button"
          onClick={onClickHer}
          aria-label={t("label")}
          data-mode={mode}
          className="nl-mascot absolute bottom-1 left-0 block h-[37px] w-[26px] rounded-full outline-offset-2 sm:bottom-1.5 sm:h-[45px] sm:w-8"
        >
          <span key={hop} className={`block ${hop ? "nl-hop" : ""}`}>
            <svg
              ref={svgRef}
              viewBox="0 0 40 56"
              aria-hidden="true"
              className="block h-[37px] w-[26px] overflow-visible transition-transform duration-150 sm:h-[45px] sm:w-8"
              style={{ transform: `scaleX(${facing})` }}
            >
              <ellipse cx="20" cy="54.5" rx="9" ry="1.5" fill="#2b2326" opacity="0.12" />
              {/* legs */}
              <g className="nl-leg-l">
                <rect x="15.5" y="44" width="3.4" height="8" rx="1.7" fill="#fbe0cf" />
                <ellipse cx="16.8" cy="52.6" rx="2.6" ry="1.5" fill="#a65853" />
              </g>
              <g className="nl-leg-r">
                <rect x="21.1" y="44" width="3.4" height="8" rx="1.7" fill="#fbe0cf" />
                <ellipse cx="23.2" cy="52.6" rx="2.6" ry="1.5" fill="#a65853" />
              </g>
              <g className="nl-body">
                {/* left arm */}
                <g className="nl-arm-l">
                  <rect x="11.2" y="31.5" width="3.2" height="9.5" rx="1.6" fill="#fbe0cf" />
                </g>
                {/* right arm with a little shopping bag */}
                <g className="nl-arm-r">
                  <rect x="25.6" y="31.5" width="3.2" height="9.5" rx="1.6" fill="#fbe0cf" />
                  <path d="M25.4 41.5h5.6l-.6 5.6h-4.4z" fill="#ffffff" stroke="#dea7a3" strokeWidth="0.8" />
                  <path d="M26.9 41.6v-1a1.3 1.3 0 0 1 2.6 0v1" fill="none" stroke="#dea7a3" strokeWidth="0.8" />
                </g>
                {/* dress */}
                <path d="M15.2 30.5h9.6l5 15.2h-19.6z" fill="#dea7a3" />
                <path d="M17 30.5h6l-3 3.2z" fill="#ffffff" />
                <path d="M11.2 44.2h17.6" stroke="#ffffff" strokeWidth="0.9" strokeDasharray="1.4 1.2" opacity="0.8" />
                {/* hair (back), face, bun, bangs */}
                <path d="M6.5 20c0-9 6-14.5 13.5-14.5S33.5 11 33.5 20v9.5c0 1.2-1 2-2.2 2h-22.6c-1.2 0-2.2-.8-2.2-2z" fill="#231c1f" />
                <circle cx="20" cy="4.6" r="4.2" fill="#231c1f" />
                <path d="M17.6 6.3q2.4 1 4.8 0" stroke="#dea7a3" strokeWidth="1.2" fill="none" strokeLinecap="round" />
                <ellipse cx="20" cy="20.5" rx="11.2" ry="10.6" fill="#fde7d9" />
                <path d="M8.4 19.5C8.4 11 13.4 7.2 20 7.2s11.6 3.8 11.6 12.3l-1.3-3.2-1.5 1.4-1.2-1.9-1.6 1.6-1.4-1.9-1.6 1.7-1.5-1.9-1.6 1.8-1.5-1.8-1.6 1.6-1.3-1.7-1.5 1.5-1.3-1.5z" fill="#231c1f" />
                {/* cheeks */}
                <ellipse cx="12.6" cy="24.4" rx="2.3" ry="1.4" fill="#f2a7a0" opacity="0.7" />
                <ellipse cx="27.4" cy="24.4" rx="2.3" ry="1.4" fill="#f2a7a0" opacity="0.7" />
                {/* eyes */}
                <g className="nl-eyes">
                  <ellipse cx="15.6" cy="21.2" rx="2" ry="2.5" fill="#231c1f" />
                  <ellipse cx="24.4" cy="21.2" rx="2" ry="2.5" fill="#231c1f" />
                  <g ref={pupilsRef}>
                    <circle cx="16.2" cy="20.3" r="0.8" fill="#ffffff" />
                    <circle cx="25" cy="20.3" r="0.8" fill="#ffffff" />
                  </g>
                </g>
                {/* mouth */}
                {smiling ? (
                  <path d="M18 25.3q2 2.6 4 0z" fill="#a65853" />
                ) : (
                  <path d="M18.6 25.5q1.4 1.2 2.8 0" stroke="#a65853" strokeWidth="0.9" fill="none" strokeLinecap="round" />
                )}
              </g>
            </svg>
          </span>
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
    </div>
  );
}
