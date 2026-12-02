"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useThemeSlug } from "../theme/ThemeContext";
import type { Mimi3D } from "./mimi3d-scene";

/** Computers only, like Mimi's adventures (a corner figure would cover clothes on phones). */
const DESKTOP = "(min-width: 1024px) and (hover: hover) and (pointer: fine)";

/**
 * 3D Mimi sitting in the bottom-left corner, playing with a ball (three.js).
 * three.js is downloaded only after the page has loaded and the browser is
 * idle, and only on computers with motion allowed. She fades out while the
 * footer is on screen so she never covers its links, and pauses when the tab
 * is hidden. Clicking her makes her wave. The header Mimi is unchanged.
 */
export function Mimi3DCorner() {
  const t = useTranslations("mascot");
  const costume = useThemeSlug();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mimi = useRef<Mimi3D | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia(DESKTOP);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setEnabled(desktop.matches && !reduced.matches);
    update();
    desktop.addEventListener("change", update);
    reduced.addEventListener("change", update);
    return () => {
      desktop.removeEventListener("change", update);
      reduced.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let instance: Mimi3D | null = null;

    const start = async () => {
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      try {
        const { createMimi3D } = await import("./mimi3d-scene");
        if (cancelled) return;
        instance = createMimi3D(canvas, { costume });
        mimi.current = instance;
        instance.setPaused(document.hidden);
        setReady(true);
      } catch {
        // No WebGL: she just doesn't appear.
      }
    };

    const idle = (cb: () => void) =>
      typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(cb, { timeout: 4000 }) : setTimeout(cb, 1500);
    const kick = () => idle(() => void start());
    if (document.readyState === "complete") kick();
    else window.addEventListener("load", kick, { once: true });

    const onVisibility = () => instance?.setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      window.removeEventListener("load", kick);
      document.removeEventListener("visibilitychange", onVisibility);
      instance?.dispose();
      mimi.current = null;
      setReady(false);
    };
  }, [enabled, costume]);

  // Step aside while the footer is visible.
  useEffect(() => {
    if (!enabled) return;
    const footer = document.querySelector("footer");
    if (!footer) return;
    const io = new IntersectionObserver(([e]) => setHidden(e.isIntersecting));
    io.observe(footer);
    return () => io.disconnect();
  }, [enabled]);

  useEffect(() => mimi.current?.setPaused(hidden || document.hidden), [hidden]);

  if (!enabled) return null;

  return (
    <button
      type="button"
      aria-label={t("label")}
      onClick={() => mimi.current?.wave()}
      tabIndex={ready && !hidden ? 0 : -1}
      className={`fixed bottom-2 left-2 z-20 h-[180px] w-[150px] rounded-3xl outline-offset-2 transition-opacity duration-500 motion-reduce:transition-none ${
        ready && !hidden ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <canvas ref={canvasRef} className="h-full w-full" aria-hidden="true" />
    </button>
  );
}
