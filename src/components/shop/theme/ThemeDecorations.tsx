"use client";

import { useEffect, useState } from "react";
import { useThemeSlug } from "./ThemeContext";

/**
 * Light festive decorations, CSS only: falling snow (Christmas), rising
 * hearts (Valentine's), twinkling sparkles (Diwali), lanterns and gold
 * sparkles (Chinese New Year). Never clickable, fewer on phones, and no
 * moving particles with "reduce motion".
 */

type Particle = { left: number; top: number; size: number; duration: number; delay: number; drift: number };

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function makeParticles(n: number, size: [number, number], duration: [number, number]): Particle[] {
  return Array.from({ length: n }, () => ({
    left: rand(0, 100),
    top: rand(5, 95),
    size: rand(...size),
    duration: rand(...duration),
    delay: -rand(0, duration[1]),
    drift: rand(-30, 30),
  }));
}

export function ThemeDecorations() {
  const slug = useThemeSlug();
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!slug || reduced) return setParticles([]);
    const phone = window.matchMedia("(max-width: 639px)").matches;
    const n = (desktop: number) => (phone ? Math.ceil(desktop / 2) : desktop);
    if (slug === "christmas") setParticles(makeParticles(n(18), [8, 16], [10, 20]));
    if (slug === "valentine") setParticles(makeParticles(n(12), [10, 18], [12, 22]));
    if (slug === "diwali") setParticles(makeParticles(n(16), [8, 14], [2, 4.5]));
    if (slug === "cny") setParticles(makeParticles(n(10), [7, 12], [11, 20]));
  }, [slug]);

  if (!slug) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[5] overflow-hidden">
      {particles.map((p, i) => {
        const style = {
          left: `${p.left}%`,
          fontSize: p.size,
          animationDuration: `${p.duration}s`,
          animationDelay: `${p.delay}s`,
          ["--drift" as string]: `${p.drift}px`,
        };
        if (slug === "christmas")
          return (
            <span key={i} className="nl-fall absolute -top-6 text-[#a9bdd6]" style={style}>
              ❄
            </span>
          );
        if (slug === "valentine")
          return (
            <span key={i} className={`nl-rise absolute -bottom-8 ${i % 3 ? "text-[#e05589]/60" : "text-rose-600/50"}`} style={style}>
              ♥
            </span>
          );
        if (slug === "diwali")
          return (
            <span key={i} className="nl-twinkle absolute text-[#e0a020]" style={{ ...style, top: `${p.top}%` }}>
              ✦
            </span>
          );
        return (
          <span key={i} className="nl-fall absolute -top-6 text-[#d4a017]/80" style={style}>
            ✦
          </span>
        );
      })}
      {slug === "cny" && (
        <>
          <Lantern className="left-3 top-28" />
          <Lantern className="right-3 top-28 [animation-delay:-1.3s]" />
        </>
      )}
    </div>
  );
}

function Lantern({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 30 64" className={`nl-lantern absolute hidden h-16 w-8 origin-top lg:block ${className}`}>
      <path d="M15 0v10" stroke="#8a6d1f" strokeWidth="1.2" />
      <rect x="9" y="9" width="12" height="4" rx="1.5" fill="#b8860b" />
      <ellipse cx="15" cy="27" rx="13" ry="15" fill="#c62828" />
      <path d="M15 12q-7 15 0 30M15 12q7 15 0 30M15 12v30" stroke="#a11f1f" strokeWidth="0.8" fill="none" />
      <ellipse cx="11" cy="22" rx="3" ry="6" fill="#ffffff" opacity="0.15" />
      <rect x="9" y="41" width="12" height="4" rx="1.5" fill="#b8860b" />
      <path d="M12 45v14M15 45v17M18 45v14" stroke="#d4a017" strokeWidth="1" />
    </svg>
  );
}

/** A festive garland hanging just under the header. */
export function HeaderTrim() {
  const slug = useThemeSlug();
  if (!slug) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-full h-4 overflow-visible">
      <Garland slug={slug} count={12} className="flex sm:hidden" />
      <Garland slug={slug} count={24} className="hidden sm:flex" />
    </div>
  );
}

const WIRE: Record<string, string> = { christmas: "#1f5c3f", valentine: "#e8a3bb", diwali: "#c8962a", cny: "#b8860b" };
const BULBS = ["#d62828", "#2a9d5c", "#f2b705", "#3a7bd5"];

function Garland({ slug, count, className }: { slug: string; count: number; className: string }) {
  const wire = Array.from({ length: count }, (_, i) => {
    const x0 = (i / count) * 1000;
    const x1 = ((i + 1) / count) * 1000;
    return `M${x0} 1Q${(x0 + x1) / 2} 10 ${x1} 1`;
  }).join("");
  return (
    <div className={`absolute inset-0 ${className}`}>
      <svg viewBox="0 0 1000 12" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-3 w-full">
        <path d={wire} stroke={WIRE[slug]} strokeWidth="1.2" fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="absolute inset-x-0 top-[5px] flex justify-around">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className="flex w-0 justify-center" style={{ animationDelay: `${(i % 5) * 0.37}s` }}>
            <Ornament slug={slug} i={i} />
          </span>
        ))}
      </div>
    </div>
  );
}

function Ornament({ slug, i }: { slug: string; i: number }) {
  const delay = { animationDelay: `${(i % 6) * 0.45}s` };
  if (slug === "christmas")
    return (
      <svg viewBox="0 0 8 12" className="nl-bulb h-3 w-2 shrink-0" style={delay}>
        <rect x="2.6" y="0" width="2.8" height="2.6" rx="0.6" fill="#5d6b63" />
        <ellipse cx="4" cy="7" rx="3" ry="4.3" fill={BULBS[i % BULBS.length]} />
        <ellipse cx="3" cy="5.6" rx="0.9" ry="1.5" fill="#ffffff" opacity="0.5" />
      </svg>
    );
  if (slug === "valentine")
    return (
      <span className="nl-bulb shrink-0 text-[11px] leading-none" style={{ ...delay, color: i % 2 ? "#e05589" : "#c2185b" }}>
        ♥
      </span>
    );
  if (slug === "diwali")
    return (
      <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0">
        <path d="M6 1.2q2 2.4 0 4.6q-2-2.2 0-4.6z" fill="#f59e0b" className="nl-flicker" style={delay} />
        <path d="M1 6.4h10q-.6 3.8-5 4.2q-4.4-.4-5-4.2z" fill="#b45309" />
      </svg>
    );
  return (
    <svg viewBox="0 0 10 14" className="nl-bulb h-3.5 w-2.5 shrink-0" style={delay}>
      <rect x="3.5" y="0" width="3" height="2" fill="#b8860b" />
      <ellipse cx="5" cy="7" rx="4.4" ry="4.8" fill="#c62828" />
      <rect x="3.5" y="11.4" width="3" height="1.6" fill="#b8860b" />
    </svg>
  );
}
