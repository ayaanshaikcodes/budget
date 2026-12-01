"use client";
import { useId } from "react";
import { cn } from "@/lib/utils";

/** The Budget mark: a "B" built from two allocation bars and a saved coin. */
export function LogoMark({ className }: { className?: string }) {
  const u = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 1024 1024" className={cn("size-8", className)} aria-hidden>
      <defs>
        <linearGradient id={`lg-bg-${u}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#16161f" /><stop offset="1" stopColor="#07070b" /></linearGradient>
        <radialGradient id={`lg-glow-${u}`} cx="0.7" cy="0.25" r="0.75"><stop offset="0" stopColor="#5eead4" stopOpacity="0.28" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <linearGradient id={`lg-top-${u}`} x1="0" x2="1"><stop offset="0" stopColor="#a5f3c8" /><stop offset="1" stopColor="#5eead4" /></linearGradient>
        <linearGradient id={`lg-bot-${u}`} x1="0" x2="1"><stop offset="0" stopColor="#818cf8" /><stop offset="1" stopColor="#c084fc" /></linearGradient>
      </defs>
      <rect width="1024" height="1024" rx="230" fill={`url(#lg-bg-${u})`} />
      <rect width="1024" height="1024" rx="230" fill={`url(#lg-glow-${u})`} />
      <rect x="282" y="232" width="388" height="256" rx="128" fill={`url(#lg-top-${u})`} />
      <rect x="282" y="536" width="470" height="256" rx="128" fill={`url(#lg-bot-${u})`} />
      <rect x="282" y="232" width="128" height="560" rx="64" fill="#f4f4f6" />
      <circle cx="760" cy="360" r="46" fill="#f4f4f6" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="size-8 rounded-[9px] shadow-[0_4px_20px_-4px_rgba(94,234,212,.45)]" />
      <span className="text-[17px] font-semibold tracking-tight">Budget</span>
    </span>
  );
}
