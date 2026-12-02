"use client";

import { forwardRef, useId } from "react";

/**
 * Mimi, drawn in SVG (stand-in until the pose images arrive).
 * Every pose has a name; swapping to images later means rendering
 * `/mimi/<pose>.webp` here instead of the drawing.
 */
export type MimiPose = "stand" | "walk" | "wave" | "cheer" | "peek" | "jump" | "pull" | "sleep" | "pose" | "tryon";

const SKIN = "#fde3d3";
const HAIR = "#5b3a2c";
const HAIR_LIGHT = "#74503f";
const DENIM = "#3f5f8f";
const DENIM_DARK = "#2f4a70";
const DENIM_LIGHT = "#7895c2";
const INK = "#231c1f";

type Props = {
  pose: MimiPose;
  facing?: 1 | -1;
  className?: string;
  /** Photo she holds against herself in the "tryon" pose. */
  holding?: string | null;
  /** Festive costume (theme slug). */
  costume?: "christmas" | "valentine" | "diwali" | "cny" | null;
};

/** The pupil highlights group is exposed so the header Mimi can follow the pointer. */
export const MimiFigure = forwardRef<SVGGElement, Props>(function MimiFigure({ pose, facing = 1, className = "", holding, costume }, pupilsRef) {
  const clipId = useId();
  const glassesOnEyes = pose === "pose";
  const eyesClosed = pose === "sleep";
  const puppy = pose === "peek";
  const happy = pose === "cheer" || pose === "wave" || pose === "jump";

  const head = (
    <g className="nl-head">
      {/* pigtails + back hair */}
      <g fill={HAIR}>
        <ellipse cx="6.6" cy="26.5" rx="3.4" ry="6.8" transform="rotate(14 6.6 26.5)" />
        <ellipse cx="33.4" cy="26.5" rx="3.4" ry="6.8" transform="rotate(-14 33.4 26.5)" />
        <ellipse cx="20" cy="17.5" rx="13.2" ry="12.6" />
      </g>
      <circle cx="8.6" cy="20.6" r="1.4" fill="#a65853" />
      <circle cx="31.4" cy="20.6" r="1.4" fill="#a65853" />
      {/* face */}
      <ellipse cx="20" cy="19.6" rx="11" ry="10.4" fill={SKIN} />
      <ellipse cx="12.2" cy="22.5" rx="1.3" ry="1.9" fill={SKIN} />
      <ellipse cx="27.8" cy="22.5" rx="1.3" ry="1.9" fill={SKIN} />
      {/* wispy bangs */}
      <path
        d="M8.6 17.5C8.4 9.6 13.4 6 20 6s11.6 3.6 11.4 11.5c-1.6-2.6-3.6-3.9-5.8-3.5-1.4-1.1-3.4-1.1-5 .2-1.7-1.3-3.7-1.3-5.2-.2-2.3-.4-4.3.9-6.8 3.5z"
        fill={HAIR_LIGHT}
      />
      <path d="M13.5 8.6q6.5-3.2 13 0" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      {/* cheeks */}
      <ellipse cx="13" cy="24.2" rx="2.4" ry="1.5" fill="#f4a3a0" opacity="0.65" />
      <ellipse cx="27" cy="24.2" rx="2.4" ry="1.5" fill="#f4a3a0" opacity="0.65" />
      {/* eyes */}
      {eyesClosed ? (
        <g stroke={INK} strokeWidth="0.9" fill="none" strokeLinecap="round">
          <path d="M13.8 20.6q1.8 1.5 3.6 0" />
          <path d="M22.6 20.6q1.8 1.5 3.6 0" />
        </g>
      ) : puppy ? (
        <g className="nl-eyes">
          <ellipse cx="15.4" cy="20.6" rx="2.7" ry="3.3" fill="#2a1d18" />
          <ellipse cx="24.6" cy="20.6" rx="2.7" ry="3.3" fill="#2a1d18" />
          <circle cx="16.3" cy="19.3" r="1.3" fill="#ffffff" />
          <circle cx="25.5" cy="19.3" r="1.3" fill="#ffffff" />
          <circle cx="14.6" cy="22" r="0.6" fill="#ffffff" />
          <circle cx="23.8" cy="22" r="0.6" fill="#ffffff" />
          <path d="M12.6 16.4q2.3-1.5 4.5-.5M27.4 16.4q-2.3-1.5-4.5-.5" stroke={HAIR} strokeWidth="0.8" fill="none" strokeLinecap="round" />
        </g>
      ) : (
        <g className="nl-eyes">
          <ellipse cx="15.6" cy="20.8" rx="2.1" ry="2.6" fill="#2a1d18" />
          <ellipse cx="24.4" cy="20.8" rx="2.1" ry="2.6" fill="#2a1d18" />
          <g ref={pupilsRef}>
            <circle cx="16.3" cy="19.8" r="0.9" fill="#ffffff" />
            <circle cx="25.1" cy="19.8" r="0.9" fill="#ffffff" />
          </g>
        </g>
      )}
      {/* mouth */}
      {happy ? (
        <path d="M18 25q2 2.8 4 0z" fill="#a65853" />
      ) : puppy ? (
        <path d="M18.4 25.4q.8.8 1.6 0q.8.8 1.6 0" stroke="#a65853" strokeWidth="0.7" fill="none" strokeLinecap="round" />
      ) : eyesClosed ? (
        <ellipse cx="20" cy="25.6" rx="0.8" ry="0.6" fill="#a65853" />
      ) : (
        <path d="M18.8 25.4q1.2 1 2.4 0" stroke="#a65853" strokeWidth="0.8" fill="none" strokeLinecap="round" />
      )}
      {/* round sunglasses: on her head, or on her eyes when posing (the Santa hat replaces them on her head) */}
      <g transform={glassesOnEyes ? "translate(0 11.6)" : undefined} display={costume === "christmas" && !glassesOnEyes ? "none" : undefined}>
        <circle cx="15.4" cy="9.2" r="3.3" fill="#1d1a1c" />
        <circle cx="24.6" cy="9.2" r="3.3" fill="#1d1a1c" />
        <path d="M18.7 9.1h2.6" stroke="#1d1a1c" strokeWidth="0.8" />
        <path d="M13.8 7.9q1-1 2.2-1.1M23 7.9q1-1 2.2-1.1" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="0.6" fill="none" strokeLinecap="round" />
      </g>
      {costume && <Costume kind={costume} />}
    </g>
  );

  if (pose === "peek") {
    // Only her head shows above the photo she hides behind.
    return (
      <svg viewBox="0 0 40 56" aria-hidden="true" className={`block overflow-visible ${className}`} style={{ transform: `scaleX(${facing})` }}>
        <g className="nl-mimi-sway">{head}</g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 40 56" aria-hidden="true" className={`block overflow-visible ${className}`} style={{ transform: `scaleX(${facing})` }}>
      <ellipse cx="20" cy="54.6" rx="9" ry="1.4" fill={INK} opacity="0.12" />
      <g className="nl-figure">
        {/* legs: rolled-up denim + white sneakers */}
        <g className="nl-leg-l">
          <rect x="14.4" y="42.5" width="5" height="7" rx="1" fill={DENIM} />
          <rect x="14.2" y="48.3" width="5.4" height="1.7" rx="0.6" fill={DENIM_LIGHT} />
          <ellipse cx="16.6" cy="52.6" rx="3.1" ry="1.7" fill="#ffffff" stroke="#c9c3c5" strokeWidth="0.6" />
        </g>
        <g className="nl-leg-r">
          <rect x="20.6" y="42.5" width="5" height="7" rx="1" fill={DENIM} />
          <rect x="20.4" y="48.3" width="5.4" height="1.7" rx="0.6" fill={DENIM_LIGHT} />
          <ellipse cx="23.4" cy="52.6" rx="3.1" ry="1.7" fill="#ffffff" stroke="#c9c3c5" strokeWidth="0.6" />
        </g>
        {/* white tee */}
        <path d="M13 30h14l3.6 3.8-2.6 2.2-1.5-1.2V40h-13v-5.2L12 36l-2.6-2.2z" fill="#ffffff" stroke="#e6dcdd" strokeWidth="0.5" />
        {/* overalls */}
        <path d="M13.4 39.4h13.2l.9 4.4H12.5z" fill={DENIM} />
        <rect x="15" y="33" width="10" height="7.2" rx="1" fill={DENIM} />
        <path d="M15.6 33.4l-1.2-3.4M24.4 33.4l1.2-3.4" stroke={DENIM} strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="15.7" cy="33.8" r="0.6" fill="#c9a46b" />
        <circle cx="24.3" cy="33.8" r="0.6" fill="#c9a46b" />
        <rect x="17.5" y="34.6" width="5" height="3" rx="0.6" fill="none" stroke={DENIM_DARK} strokeWidth="0.5" />
        {/* arms */}
        <g className="nl-arm-l">
          <rect x="10.4" y="33" width="3" height="7.6" rx="1.5" fill={SKIN} />
          <circle cx="11.9" cy="40.6" r="1.6" fill={SKIN} />
        </g>
        <g className="nl-arm-r">
          <rect x="26.6" y="33" width="3" height="7.6" rx="1.5" fill={SKIN} />
          <circle cx="28.1" cy="40.6" r="1.6" fill={SKIN} />
        </g>
        {head}
        {pose === "tryon" && holding && (
          <g className="nl-holding">
            <clipPath id={clipId}>
              <rect x="13.5" y="30.5" width="13" height="17" rx="1.6" />
            </clipPath>
            <rect x="13" y="30" width="14" height="18" rx="2" fill="#ffffff" stroke="#ece4e5" strokeWidth="0.6" />
            <image href={holding} x="13.5" y="30.5" width="13" height="17" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clipId})`} />
            <circle cx="13.6" cy="38" r="1.6" fill={SKIN} />
            <circle cx="26.4" cy="38" r="1.6" fill={SKIN} />
          </g>
        )}
      </g>
    </svg>
  );
});

/** Two little hands gripping an edge (drawn in front of the photo while she peeks). */
export function MimiHands({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 8" aria-hidden="true" className={`block ${className}`}>
      <g fill={SKIN} stroke="#e9c3b2" strokeWidth="0.4">
        <ellipse cx="11.5" cy="4" rx="3.4" ry="2.4" />
        <ellipse cx="28.5" cy="4" rx="3.4" ry="2.4" />
      </g>
      <g stroke="#e3b5a3" strokeWidth="0.35" strokeLinecap="round">
        <path d="M10.4 3v2M12.6 3v2M27.4 3v2M29.6 3v2" />
      </g>
    </svg>
  );
}

/** Festive accessories, drawn on her head. */
function Costume({ kind }: { kind: "christmas" | "valentine" | "diwali" | "cny" }) {
  if (kind === "christmas")
    return (
      <g>
        <path d="M8.4 11.6Q10.6 2.2 21.6 2.2q8.2.2 13.8 6.4l-2.2 1.8q-3.4-3-6.8-2.6 2.8 2 5 5.8z" fill="#c62828" />
        <path d="M14 5.6q4-2.4 9-2" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="1" fill="none" strokeLinecap="round" />
        <rect x="7.4" y="10.2" width="25.2" height="3.6" rx="1.8" fill="#ffffff" />
        <circle cx="35.6" cy="9.4" r="2.3" fill="#ffffff" />
      </g>
    );
  if (kind === "valentine")
    return <path d="M29.6 12.2l-2.8-2.7a1.6 1.6 0 0 1 2.8-2.1 1.6 1.6 0 0 1 2.8 2.1z" fill="#e0245e" stroke="#ffffff" strokeWidth="0.5" />;
  if (kind === "diwali")
    return (
      <g>
        {Array.from({ length: 8 }, (_, i) => (
          <ellipse key={i} cx="30.4" cy="8.2" rx="1.1" ry="2.2" fill="#f59e0b" transform={`rotate(${i * 45} 30.4 10.4)`} />
        ))}
        <circle cx="30.4" cy="10.4" r="1.5" fill="#ea580c" />
      </g>
    );
  return (
    <g>
      <ellipse cx="16.4" cy="4.4" rx="3.4" ry="2.1" fill="#c62828" transform="rotate(-12 16.4 4.4)" />
      <ellipse cx="23.6" cy="4.4" rx="3.4" ry="2.1" fill="#c62828" transform="rotate(12 23.6 4.4)" />
      <circle cx="20" cy="4.6" r="1.4" fill="#d4a017" />
    </g>
  );
}
