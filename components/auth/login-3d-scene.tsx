"use client";

import { useState, type PointerEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  Quote,
  Sparkles,
} from "lucide-react";

/**
 * Bespoke real-time 3D interactive glass document-intelligence composition
 * built exclusively for the BriefReady login screen (distinct from the hero
 * particle sphere). Uses pure GPU-accelerated CSS 3D transforms + animated
 * SVG filament connectors + pointer-responsive parallax.
 */
export function Login3DScene() {
  const [tilt, setTilt] = useState({ rx: 6, ry: -10, px: 0, py: 0 });

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: 6 - ny * 14,
      ry: -10 + nx * 18,
      px: nx * 12,
      py: ny * 10,
    });
  }

  function handlePointerLeave() {
    setTilt({ rx: 6, ry: -10, px: 0, py: 0 });
  }

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative flex min-h-[260px] w-full items-center justify-center overflow-hidden rounded-[28px] border border-white/[0.1] bg-[#050713]/90 p-5 shadow-[0_32px_90px_-30px_rgba(88,86,240,0.45)] sm:min-h-[380px] lg:min-h-[540px]"
      style={{ perspective: "1400px" }}
    >
      {/* Animated volumetric ambient light wells */}
      <div
        aria-hidden="true"
        className="animate-pulse-ring pointer-events-none absolute -left-16 -top-16 h-72 w-72 rounded-full bg-[#6b68ff]/28 blur-[95px]"
      />
      <div
        aria-hidden="true"
        className="animate-pulse-ring pointer-events-none absolute -bottom-16 -right-12 h-64 w-64 rounded-full bg-[#4a80ff]/24 blur-[95px]"
        style={{ animationDelay: "1.6s" }}
      />
      <div
        aria-hidden="true"
        className="hero-canvas-grid pointer-events-none absolute inset-0 opacity-60"
      />

      {/* Glowing SVG filament network connecting surrounding clusters to central document */}
      <svg
        aria-hidden="true"
        viewBox="0 0 520 520"
        className="pointer-events-none absolute inset-0 h-full w-full"
        fill="none"
      >
        <path
          d="M 105 130 C 165 150, 195 190, 250 225"
          stroke="rgba(110, 231, 183, 0.55)"
          strokeWidth="1.4"
          className="animate-connector-flow"
        />
        <path
          d="M 425 225 C 375 235, 340 245, 295 258"
          stroke="rgba(252, 211, 77, 0.5)"
          strokeWidth="1.4"
          className="animate-connector-flow"
        />
        <path
          d="M 122 390 C 175 360, 205 320, 252 290"
          stroke="rgba(253, 164, 175, 0.5)"
          strokeWidth="1.4"
          className="animate-connector-flow"
        />
        <circle
          cx="260"
          cy="260"
          r="150"
          stroke="rgba(142, 149, 255, 0.14)"
          strokeWidth="1"
          strokeDasharray="4 8"
        />
        <circle
          cx="260"
          cy="260"
          r="204"
          stroke="rgba(90, 141, 255, 0.08)"
          strokeWidth="1"
        />
      </svg>

      {/* 3D Interactive Master Document Stack */}
      <div
        className="relative flex h-[230px] w-[260px] items-center justify-center transition-transform duration-500 ease-out sm:h-[320px] sm:w-[340px] lg:h-[390px] lg:w-[400px]"
        style={{
          transformStyle: "preserve-3d",
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        {/* Back glass plane 2 */}
        <div
          aria-hidden="true"
          className="absolute h-[200px] w-[158px] rounded-[22px] border border-white/[0.08] bg-gradient-to-br from-[#171b3d]/50 to-[#070918]/70 backdrop-blur-md sm:h-[268px] sm:w-[214px]"
          style={{
            transform: "translate3d(-26px, 16px, -48px) rotateZ(-5deg)",
          }}
        />

        {/* Back glass plane 1 */}
        <div
          aria-hidden="true"
          className="absolute h-[200px] w-[158px] rounded-[22px] border border-[#969cff]/20 bg-gradient-to-br from-[#1d2250]/60 to-[#0a0d22]/80 backdrop-blur-lg sm:h-[268px] sm:w-[214px]"
          style={{
            transform: "translate3d(20px, -10px, -22px) rotateZ(4deg)",
          }}
        />

        {/* Central Master Project Brief Glass Document */}
        <div
          className="animate-float-slow relative flex h-[205px] w-[166px] flex-col justify-between overflow-hidden rounded-[22px] border border-[#a8aeff]/40 bg-gradient-to-br from-[#23275a]/85 via-[#0f1330]/90 to-[#07091a]/95 p-4 shadow-[0_28px_60px_-18px_rgba(0,0,0,0.85),0_0_40px_-14px_rgba(110,107,255,0.5),0_1px_0_rgba(255,255,255,0.22)_inset] backdrop-blur-xl sm:h-[278px] sm:w-[224px] sm:p-5"
          style={{ transform: "translateZ(20px)" }}
        >
          {/* Specular sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-10 -top-10 h-28 rotate-[-12deg] bg-gradient-to-b from-white/15 to-transparent blur-md"
          />

          <div className="relative flex items-center justify-between">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#b4b9ff]/40 bg-gradient-to-br from-[#6e6bff] to-[#4351c9] text-white shadow-[0_0_18px_rgba(110,107,255,0.65)]">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="rounded-full border border-confirmed-border bg-confirmed-bg px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-confirmed-ink">
              Verified
            </span>
          </div>

          {/* Etched geometric document lines representing organized brief */}
          <div className="relative space-y-2.5 sm:space-y-3">
            <div className="space-y-1.5">
              <div className="h-2 w-3/4 rounded-full bg-gradient-to-r from-white/80 to-white/30" />
              <div className="h-1.5 w-full rounded-full bg-white/25" />
              <div className="h-1.5 w-5/6 rounded-full bg-white/18" />
            </div>

            <div className="space-y-1.5 rounded-xl border border-white/[0.09] bg-black/25 p-2.5">
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-confirmed-ink shadow-[0_0_6px_#6ee7b7]" />
                <div className="h-1.5 flex-1 rounded-full bg-white/45" />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-unclear-ink shadow-[0_0_6px_#fcd34d]" />
                <div className="h-1.5 w-4/5 rounded-full bg-white/30" />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-missing-ink shadow-[0_0_6px_#fda4af]" />
                <div className="h-1.5 w-2/3 rounded-full bg-white/25" />
              </div>
            </div>

            <div className="hidden items-center justify-between border-t border-white/[0.08] pt-2 text-[9px] font-mono uppercase tracking-[0.1em] text-[#b4b9ff] sm:flex">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                Brief Ready
              </span>
              <Quote className="h-2.5 w-2.5 text-white/50" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Orbiting Group 1: Confirmed (mint glow) */}
        <div
          className="animate-float-delayed glass-panel absolute -left-2 top-3 flex items-center gap-2 rounded-2xl border-confirmed-border/80 px-3 py-2 shadow-[0_18px_36px_-14px_rgba(16,185,129,0.4)] sm:-left-6 sm:top-6"
          style={{
            transform: `translate3d(${tilt.px * -0.45}px, ${tilt.py * -0.35}px, 64px)`,
          }}
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-confirmed-border bg-confirmed-bg text-confirmed-ink">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-white">Confirmed</p>
            <p className="hidden text-[10px] text-confirmed-ink/85 sm:block">
              Exact quote verified
            </p>
          </div>
        </div>

        {/* Orbiting Group 2: Unclear (amber glow) */}
        <div
          className="animate-float-subtle glass-panel absolute -right-2 top-[42%] flex items-center gap-2 rounded-2xl border-unclear-border/80 px-3 py-2 shadow-[0_18px_36px_-14px_rgba(245,158,11,0.35)] sm:-right-7"
          style={{
            transform: `translate3d(${tilt.px * 0.5}px, ${tilt.py * -0.3}px, 48px)`,
          }}
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-unclear-border bg-unclear-bg text-unclear-ink">
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-white">Unclear</p>
            <p className="hidden text-[10px] text-unclear-ink/85 sm:block">
              Needs clarification
            </p>
          </div>
        </div>

        {/* Orbiting Group 3: Missing (coral-rose glow) */}
        <div
          className="animate-float-slow glass-panel absolute -bottom-1 left-2 flex items-center gap-2 rounded-2xl border-missing-border/80 px-3 py-2 shadow-[0_18px_36px_-14px_rgba(244,63,94,0.35)] sm:bottom-4 sm:-left-4"
          style={{
            transform: `translate3d(${tilt.px * -0.35}px, ${tilt.py * 0.45}px, 72px)`,
          }}
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-missing-border bg-missing-bg text-missing-ink">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-white">Missing</p>
            <p className="hidden text-[10px] text-missing-ink/85 sm:block">
              Decision required
            </p>
          </div>
        </div>
      </div>

      {/* Subtle bottom product statement */}
      <div className="absolute inset-x-5 bottom-4 hidden items-center justify-between border-t border-white/[0.08] pt-3 sm:flex">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#b4b9ff]">
          Document Intelligence
        </span>
        <span className="text-[11px] text-ink-muted">
          From scattered notes to structured clarity
        </span>
      </div>
    </div>
  );
}
