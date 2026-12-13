"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

const MIN_MS = 640; // let the logo finish building
const MAX_MS = 3000; // never block the app longer than this

/**
 * Launch animation. The mark is built from plain divs and only animates
 * `transform` and `opacity`, so the GPU runs it smoothly even while the app
 * is busy loading data underneath.
 */
export function Splash({ ready }: { ready: boolean }) {
  const [phase, setPhase] = React.useState<"show" | "leave" | "gone">("show");
  const [minDone, setMinDone] = React.useState(false);
  const [run, setRun] = React.useState(false);

  // Start the animation only after the app has loaded and painted once. Starting it during
  // startup (when iPhones drop frames) made parts of the logo jump instead of glide.
  React.useEffect(() => {
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setRun(true)); });
    const t2 = setTimeout(() => setPhase((p) => (p === "show" ? "leave" : p)), MAX_MS);
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); clearTimeout(t2); };
  }, []);

  React.useEffect(() => {
    if (!run) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setMinDone(true), reduce ? 150 : MIN_MS);
    return () => clearTimeout(t1);
  }, [run]);

  React.useEffect(() => {
    if (ready && minDone && phase === "show") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- start exit once both conditions are met
      setPhase("leave");
    }
  }, [ready, minDone, phase]);

  React.useEffect(() => {
    if (phase !== "leave") return;
    const t = setTimeout(() => setPhase("gone"), 320);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === "gone") return null;

  return (
    <div aria-hidden data-run={run || undefined} className={cn("splash fixed inset-0 z-[100] grid place-items-center bg-background", phase === "leave" && "splash-leave")}>
      <div className="sp-glow pointer-events-none absolute left-1/2 top-1/2 -ml-[260px] -mt-[260px] size-[520px] rounded-full bg-[radial-gradient(closest-side,rgba(129,140,248,.22),transparent)]" />
      <div className="sp-stage relative flex flex-col items-center">
        <div className="sp-tile relative size-24 overflow-hidden rounded-[22.5%] shadow-[0_14px_40px_-8px_rgba(94,234,212,.4)]">
          <div className="absolute inset-0 bg-[linear-gradient(135deg,#16161f,#07070b)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(94,234,212,.28),transparent_75%)]" />
          {/* bars slide out from under the spine */}
          <div className="absolute overflow-hidden" style={{ left: "27.54%", top: "22.66%", width: "40%", height: "25%" }}>
            <div className="sp-top h-full w-[94.7%] rounded-full bg-[linear-gradient(90deg,#a5f3c8,#5eead4)]" />
          </div>
          <div className="absolute overflow-hidden" style={{ left: "27.54%", top: "52.34%", width: "47%", height: "25%" }}>
            <div className="sp-bot h-full w-[97.7%] rounded-full bg-[linear-gradient(90deg,#818cf8,#c084fc)]" />
          </div>
          <div className="sp-spine absolute rounded-full bg-[#f4f4f6]" style={{ left: "27.54%", top: "22.66%", width: "12.5%", height: "54.69%" }} />
          <div className="sp-coin absolute rounded-full bg-[#f4f4f6]" style={{ left: "69.73%", top: "30.66%", width: "8.98%", height: "8.98%" }} />
        </div>
        <span className="sp-word mt-5 text-2xl font-semibold tracking-tight">Budget</span>
      </div>
    </div>
  );
}
