"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

const MIN_MS = 1150; // let the logo finish building
const MAX_MS = 4000; // never block the app longer than this

/**
 * Launch animation: the Budget mark assembles itself (spine → two bars → coin),
 * the wordmark fades in, then the overlay lifts away once data is ready.
 */
export function Splash({ ready }: { ready: boolean }) {
  const [phase, setPhase] = React.useState<"show" | "leave" | "gone">("show");
  const [minDone, setMinDone] = React.useState(false);
  const id = React.useId().replace(/:/g, "");

  React.useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setMinDone(true), reduce ? 250 : MIN_MS);
    const t2 = setTimeout(() => setPhase((p) => (p === "show" ? "leave" : p)), MAX_MS);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  React.useEffect(() => {
    if (ready && minDone && phase === "show") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- start exit once both conditions are met
      setPhase("leave");
    }
  }, [ready, minDone, phase]);

  React.useEffect(() => {
    if (phase !== "leave") return;
    const t = setTimeout(() => setPhase("gone"), 520);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === "gone") return null;

  return (
    <div
      aria-hidden
      className={cn(
        "splash fixed inset-0 z-[100] grid place-items-center bg-background",
        phase === "leave" && "splash-leave",
      )}
    >
      <div className="pointer-events-none absolute left-1/2 top-1/2 size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(129,140,248,.22),transparent)] splash-glow" />
      <div className="relative flex flex-col items-center">
        <svg viewBox="0 0 1024 1024" className="splash-mark size-24 drop-shadow-[0_12px_40px_rgba(94,234,212,.35)]">
          <defs>
            <linearGradient id={`sb-${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#16161f" /><stop offset="1" stopColor="#07070b" /></linearGradient>
            <radialGradient id={`sg-${id}`} cx="0.7" cy="0.25" r="0.75"><stop offset="0" stopColor="#5eead4" stopOpacity="0.28" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
            <linearGradient id={`st-${id}`} x1="0" x2="1"><stop offset="0" stopColor="#a5f3c8" /><stop offset="1" stopColor="#5eead4" /></linearGradient>
            <linearGradient id={`sbo-${id}`} x1="0" x2="1"><stop offset="0" stopColor="#818cf8" /><stop offset="1" stopColor="#c084fc" /></linearGradient>
          </defs>
          <g className="sp-tile">
            <rect width="1024" height="1024" rx="230" fill={`url(#sb-${id})`} />
            <rect width="1024" height="1024" rx="230" fill={`url(#sg-${id})`} />
          </g>
          <rect className="sp-top" x="282" y="232" width="388" height="256" rx="128" fill={`url(#st-${id})`} />
          <rect className="sp-bot" x="282" y="536" width="470" height="256" rx="128" fill={`url(#sbo-${id})`} />
          <rect className="sp-spine" x="282" y="232" width="128" height="560" rx="64" fill="#f4f4f6" />
          <circle className="sp-coin" cx="760" cy="360" r="46" fill="#f4f4f6" />
        </svg>
        <span className="sp-word mt-5 text-2xl font-semibold tracking-tight">Budget</span>
      </div>
    </div>
  );
}
