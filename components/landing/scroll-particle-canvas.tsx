"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils/cn";

export interface ScrollParticleDriver {
  /** Continuous progress 0..1 across all 7 shapes (0=sphere .. 1=sheets) */
  progress: number;
  /** Additional scroll-driven Y rotation in radians */
  rotY: number;
  /** Additional scroll-driven X rotation in radians */
  rotX: number;
  /** Global scale multiplier */
  scale: number;
  /** Canvas draw opacity multiplier (0..1) */
  opacity: number;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
}

function makeRand(seedInit: number) {
  let seed = seedInit;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/**
 * Generates 7 deterministic 3D point-cloud shapes representing the FULL
 * BriefReady landing journey:
 *   0: sphere    — AI intelligence core (Hero & Finale)
 *   1: fragments — Disorganised client request shards (Stage 1 & Problem)
 *   2: triage    — 3 color-coded clusters: Confirmed / Unclear / Missing
 *   3: prism     — Exact quote verification cube & orbital ring
 *   4: bars      — Ascending deliverables & decision columns
 *   5: helix     — Organized structured brief double-helix (Showcase backdrop)
 *   6: sheets    — 5 crisp stacked floating 3D project brief sheets
 */
function buildStages(count: number): Vec3[][] {
  const rand = makeRand(2026);
  const sphere: Vec3[] = [];
  const fragments: Vec3[] = [];
  const triage: Vec3[] = [];
  const prism: Vec3[] = [];
  const bars: Vec3[] = [];
  const helix: Vec3[] = [];
  const sheets: Vec3[] = [];

  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    // 0: Luminous white / lavender / purple 3D sphere
    const y0 = 1 - (i / (count - 1)) * 2;
    const rad0 = Math.sqrt(Math.max(0, 1 - y0 * y0));
    const th0 = golden * i;
    const sh0 = i % 9 === 0 ? 0.56 + rand() * 0.28 : 0.94 + rand() * 0.14;
    const tint0 =
      i % 7 === 0
        ? [255, 255, 255]
        : i % 2 === 0
          ? [216, 210, 255]
          : [139, 124, 246];
    sphere.push({
      x: Math.cos(th0) * rad0 * sh0,
      y: y0 * sh0,
      z: Math.sin(th0) * rad0 * sh0,
      r: tint0[0],
      g: tint0[1],
      b: tint0[2],
    });

    // 1: Disorganised scattered floating document fragments
    const shard = i % 8;
    const scx = Math.cos(shard * 1.95) * 0.98;
    const scy = Math.sin(shard * 1.55) * 0.72;
    const scz = (rand() - 0.5) * 1.25;
    fragments.push({
      x: scx + (rand() - 0.5) * 0.62,
      y: scy + (rand() - 0.5) * 0.46,
      z: scz,
      r: i % 4 === 0 ? 253 : i % 3 === 0 ? 204 : 142,
      g: i % 4 === 0 ? 164 : i % 3 === 0 ? 208 : 148,
      b: i % 4 === 0 ? 175 : i % 3 === 0 ? 250 : 235,
    });

    // 2: 3 distinct triage clusters (Confirmed mint, Unclear amber, Missing coral)
    const group = i % 3;
    const gCenters = [
      { x: -0.78, y: -0.34, z: 0.15, r: 110, g: 231, b: 183 },
      { x: 0.78, y: -0.05, z: -0.1, r: 252, g: 211, b: 77 },
      { x: -0.05, y: 0.68, z: 0.2, r: 253, g: 164, b: 175 },
    ];
    const gc = gCenters[group];
    const u = rand() * Math.PI * 2;
    const v = Math.acos(2 * rand() - 1);
    const rr = 0.34 * Math.cbrt(rand()) + 0.08;
    triage.push({
      x: gc.x + rr * Math.sin(v) * Math.cos(u),
      y: gc.y + rr * Math.sin(v) * Math.sin(u),
      z: gc.z + rr * Math.cos(v),
      r: gc.r,
      g: gc.g,
      b: gc.b,
    });

    // 3: Structured verification cube/prism with inner orbital lens
    if (i % 5 === 0) {
      const ang = (i / count) * Math.PI * 2 * 5;
      const ringR = 0.56 + (rand() - 0.5) * 0.06;
      prism.push({
        x: Math.cos(ang) * ringR,
        y: Math.sin(ang) * ringR,
        z: (rand() - 0.5) * 0.12,
        r: 235,
        g: 240,
        b: 255,
      });
    } else {
      const face = Math.floor(rand() * 6);
      const a = (rand() - 0.5) * 1.56;
      const b = (rand() - 0.5) * 1.56;
      const d = 0.78;
      prism.push({
        x: face === 0 ? d : face === 1 ? -d : a,
        y: face === 2 ? d : face === 3 ? -d : face < 2 ? a : b,
        z: face === 4 ? d : face === 5 ? -d : b,
        r: i % 2 === 0 ? 216 : 139,
        g: i % 2 === 0 ? 210 : 124,
        b: i % 2 === 0 ? 255 : 246,
      });
    }

    // 4: Ascending 3D checklist / deliverables columns
    const col = i % 3;
    const heights = [0.74, 1.24, 1.72];
    const cx = (col - 1) * 0.68;
    bars.push({
      x: cx + (rand() - 0.5) * 0.36,
      y: 0.82 - rand() * heights[col],
      z: (rand() - 0.5) * 0.32,
      r: col === 0 ? 139 : col === 1 ? 186 : 240,
      g: col === 0 ? 124 : col === 1 ? 176 : 238,
      b: col === 0 ? 246 : col === 1 ? 252 : 255,
    });

    // 5: Organised double-strand brief helix
    const t = i / (count - 1);
    const strand = i % 2 === 0 ? 1 : -1;
    const angle = t * Math.PI * 4.2 + (strand === 1 ? 0 : Math.PI);
    const isRung = i % 8 === 0;
    if (isRung) {
      const mix = rand() * 2 - 1;
      helix.push({
        x: Math.cos(angle) * 0.62 * mix,
        y: (t - 0.5) * 1.88,
        z: Math.sin(angle) * 0.62 * mix,
        r: 230,
        g: 236,
        b: 255,
      });
    } else {
      helix.push({
        x: Math.cos(angle) * 0.62 + (rand() - 0.5) * 0.08,
        y: (t - 0.5) * 1.88 + (rand() - 0.5) * 0.04,
        z: Math.sin(angle) * 0.62 + (rand() - 0.5) * 0.08,
        r: strand === 1 ? 139 : 216,
        g: strand === 1 ? 124 : 210,
        b: strand === 1 ? 246 : 255,
      });
    }

    // 6: 5 crisp stacked floating 3D document sheets
    const layers = 5;
    const layer = i % layers;
    const lz = (layer - (layers - 1) / 2) * 0.34;
    const isEdge = rand() < 0.42;
    if (isEdge) {
      const side = Math.floor(rand() * 4);
      const edgeT = (rand() - 0.5) * 1.48;
      sheets.push({
        x: side === 0 ? -0.74 : side === 1 ? 0.74 : edgeT,
        y: side === 2 ? -0.88 : side === 3 ? 0.88 : edgeT * 1.18,
        z: lz,
        r: layer === 2 ? 236 : 148,
        g: layer === 2 ? 242 : 146,
        b: 255,
      });
    } else {
      const row = Math.floor(rand() * 7) - 3;
      sheets.push({
        x: (rand() - 0.5) * 1.14,
        y: row * 0.21 + (rand() - 0.5) * 0.025,
        z: lz,
        r: 168,
        g: 158,
        b: 248,
      });
    }
  }

  return [sphere, fragments, triage, prism, bars, helix, sheets];
}

interface ScrollParticleCanvasProps {
  driverRef: React.MutableRefObject<ScrollParticleDriver>;
  particleCount?: number;
  className?: string;
}

export function ScrollParticleCanvas({
  driverRef,
  particleCount = 520,
  className,
}: ScrollParticleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const stages = buildStages(particleCount);
    const maxStageIdx = stages.length - 1;

    const pool = Array.from({ length: particleCount }, () => ({
      sx: 0,
      sy: 0,
      z: 0,
      alpha: 1,
      size: 1.5,
      r: 140,
      g: 140,
      b: 255,
    }));

    const sizes = new Float32Array(particleCount);
    const phases = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      sizes[i] = i % 13 === 0 ? 2.55 : i % 3 === 0 ? 1.7 : 1.2;
      phases[i] = (i * 0.37) % (Math.PI * 2);
    }

    let width = 1;
    let height = 1;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let mouseX = 0;
    let mouseY = 0;
    let tMouseX = 0;
    let tMouseY = 0;

    const onPointerMove = (e: PointerEvent) => {
      tMouseX = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      tMouseY = e.clientY / Math.max(1, window.innerHeight) - 0.5;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let idleAngle = 0;
    let lastNow = performance.now();
    let rafId = 0;

    let smoothProgress = driverRef.current.progress;
    let smoothRotY = driverRef.current.rotY;
    let smoothRotX = driverRef.current.rotX;
    let smoothScale = driverRef.current.scale;
    let smoothOpacity = driverRef.current.opacity;

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      if (document.hidden) {
        if (!prefersReduced) rafId = requestAnimationFrame(render);
        return;
      }

      if (!prefersReduced) {
        idleAngle += dt * 0.16;
      }

      mouseX += (tMouseX - mouseX) * 0.05;
      mouseY += (tMouseY - mouseY) * 0.05;

      const target = driverRef.current;
      const damp = prefersReduced ? 1 : Math.min(1, dt * 7.5);
      const opacityDamp = prefersReduced
        ? 1
        : target.opacity <= 0.005
          ? Math.min(1, dt * 16)
          : damp;
      smoothProgress += (target.progress - smoothProgress) * damp;
      smoothRotY += (target.rotY - smoothRotY) * damp;
      smoothRotX += (target.rotX - smoothRotX) * damp;
      smoothScale += (target.scale - smoothScale) * damp;
      smoothOpacity += (target.opacity - smoothOpacity) * opacityDamp;

      ctx.clearRect(0, 0, width, height);

      if (smoothOpacity < 0.015) {
        smoothOpacity = 0;
        if (!prefersReduced) rafId = requestAnimationFrame(render);
        return;
      }

      const clamped = Math.max(0, Math.min(1, smoothProgress));
      const scaled = clamped * maxStageIdx;
      const idxA = Math.min(maxStageIdx, Math.floor(scaled));
      const idxB = Math.min(maxStageIdx, idxA + 1);
      const frac = scaled - idxA;
      const ease = frac * frac * (3 - 2 * frac);

      const stageA = stages[idxA];
      const stageB = stages[idxB];

      const angleY = idleAngle + smoothRotY + mouseX * 0.4;
      const angleX = 0.22 + smoothRotX + mouseY * 0.24;
      const cosY = Math.cos(angleY);
      const sinY = Math.sin(angleY);
      const cosX = Math.cos(angleX);
      const sinX = Math.sin(angleX);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const baseScale = Math.min(width, height) * 0.36 * smoothScale;
      const fov = 3.2;

      // Controlled volumetric core glow tightly framing the sculpture
      const glow = ctx.createRadialGradient(
        cx,
        cy,
        baseScale * 0.06,
        cx,
        cy,
        baseScale * 1.28,
      );
      glow.addColorStop(0, `rgba(139, 124, 246, ${(0.22 * smoothOpacity).toFixed(3)})`);
      glow.addColorStop(0.5, `rgba(79, 79, 131, ${(0.09 * smoothOpacity).toFixed(3)})`);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      const tWave = now * 0.0011;

      for (let i = 0; i < particleCount; i++) {
        const a = stageA[i];
        const b = stageB[i];
        const px = a.x + (b.x - a.x) * ease;
        const py = a.y + (b.y - a.y) * ease;
        const pz = a.z + (b.z - a.z) * ease;

        const drift = prefersReduced ? 0 : Math.sin(tWave + phases[i]) * 0.015;

        const x1 = px * cosY - pz * sinY;
        const z1 = px * sinY + pz * cosY;
        const y2 = (py + drift) * cosX - z1 * sinX;
        const z2 = (py + drift) * sinX + z1 * cosX;

        const persp = fov / (fov + z2 + 0.45);
        const slot = pool[i];
        slot.sx = cx + x1 * baseScale * persp;
        slot.sy = cy + y2 * baseScale * persp;
        slot.z = z2;
        slot.alpha =
          Math.max(0.18, Math.min(1, (1.42 - z2) * 0.56)) * smoothOpacity;
        slot.size = sizes[i] * persp;
        slot.r = Math.round(a.r + (b.r - a.r) * ease);
        slot.g = Math.round(a.g + (b.g - a.g) * ease);
        slot.b = Math.round(a.b + (b.b - a.b) * ease);
      }

      const stride = Math.max(4, Math.floor(particleCount / 82));
      const maxDistSq = (baseScale * 0.36) * (baseScale * 0.36);
      ctx.lineWidth = 0.7;

      for (let i = 0; i < particleCount; i += stride) {
        const a = pool[i];
        if (a.z > 0.65) continue;
        for (let j = i + stride; j < particleCount; j += stride) {
          const b = pool[j];
          if (b.z > 0.65) continue;
          const dx = a.sx - b.sx;
          const dy = a.sy - b.sy;
          const dSq = dx * dx + dy * dy;
          if (dSq < maxDistSq) {
            const alpha = (1 - dSq / maxDistSq) * 0.24 * smoothOpacity;
            ctx.strokeStyle = `rgba(${a.r}, ${a.g}, ${a.b}, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }
      }

      pool.sort((a, b) => b.z - a.z);

      for (let i = 0; i < particleCount; i++) {
        const pt = pool[i];
        if (pt.size > 1.85 && pt.alpha > 0.35) {
          ctx.fillStyle = `rgba(${pt.r}, ${pt.g}, ${pt.b}, ${(pt.alpha * 0.22).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, pt.size * 2.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(${pt.r}, ${pt.g}, ${pt.b}, ${pt.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, Math.max(0.7, pt.size), 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [driverRef, particleCount]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("pointer-events-none block h-full w-full", className)}
    />
  );
}
