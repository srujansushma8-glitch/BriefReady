"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import {
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { Login3DScene } from "@/components/auth/login-3d-scene";
import { BrandMark } from "@/components/ui/brand-mark";
import { signInWithGoogleAction } from "@/lib/auth/actions";

interface LoginExperienceProps {
  callbackUrl: string;
  errorMessage: string | null;
  configured: boolean;
  missingVars: string[];
}

export function LoginExperience({
  callbackUrl,
  errorMessage,
  configured,
  missingVars,
}: LoginExperienceProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      tl.fromTo(
        ".js-login-scene",
        { opacity: 0, scale: 0.92, y: 24 },
        { opacity: 1, scale: 1, y: 0, duration: 0.85 },
        0,
      )
        .fromTo(
          ".js-login-card",
          { opacity: 0, y: 26, scale: 0.97 },
          { opacity: 1, y: 0, scale: 1, duration: 0.72 },
          0.12,
        )
        .fromTo(
          ".js-login-stagger",
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.52, stagger: 0.07 },
          0.26,
        );
    }, node);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={containerRef}
      className="grid w-full max-w-5xl items-center gap-8 lg:grid-cols-12 lg:gap-10"
    >
      {/* Left: New original animated 3D document intelligence scene */}
      <div className="js-login-scene lg:col-span-6">
        <Login3DScene />
      </div>

      {/* Right: Sleek dark glass authentication panel */}
      <div className="js-login-card glass-panel mx-auto w-full max-w-md rounded-[28px] p-6 sm:p-8 lg:col-span-6">
        <div className="mb-7 flex flex-col items-start">
          <div className="js-login-stagger mb-5 flex items-center gap-2.5">
            <BrandMark className="h-9 w-9 rounded-xl" />
            <span className="text-sm font-semibold uppercase tracking-[0.16em] text-ink">
              BriefReady
            </span>
          </div>
          <h1 className="js-login-stagger text-3xl font-medium leading-tight tracking-[-0.03em] text-white">
            Welcome to BriefReady.
          </h1>
          <p className="js-login-stagger mt-2 text-sm leading-relaxed text-ink-secondary">
            Turn unclear client requirements into clear, actionable project
            briefs.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="js-login-stagger mb-5 flex items-start gap-2.5 rounded-xl border border-missing-border bg-missing-bg px-3.5 py-3 text-xs leading-relaxed text-missing-ink"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {!configured && (
          <div
            role="status"
            className="js-login-stagger mb-5 space-y-2.5 rounded-xl border border-unclear-border bg-unclear-bg p-4 text-xs leading-relaxed text-ink-secondary"
          >
            <div className="flex items-center gap-2 font-semibold text-unclear-ink">
              <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Google OAuth configuration required</span>
            </div>
            <p>
              Google sign-in is disabled until these environment variables are
              configured in{" "}
              <code className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[11px] text-white">
                .env.local
              </code>
              :
            </p>
            <ul className="list-disc space-y-1 pl-4 font-mono text-[11px] text-white">
              {missingVars.map((envVar) => (
                <li key={envVar}>{envVar}</li>
              ))}
            </ul>
            <p className="border-t border-unclear-border/40 pt-2 text-[11px]">
              Authorized redirect URI:{" "}
              <code className="break-all rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10.5px] text-white">
                http://localhost:3000/api/auth/callback/google
              </code>
            </p>
          </div>
        )}

        <form action={signInWithGoogleAction} className="js-login-stagger">
          <input type="hidden" name="callbackUrl" value={callbackUrl} />
          <GoogleSignInButton disabled={!configured} />
        </form>

        <div className="js-login-stagger mt-6 flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-3 text-xs leading-relaxed text-ink-muted">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[#9ea4ff]"
            aria-hidden="true"
          />
          <p>
            Your project requests are analysed to generate your brief. Avoid
            submitting passwords or sensitive personal information.
          </p>
        </div>

        <div className="js-login-stagger mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.08] pt-4 text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <CheckCircle2
              className="h-3 w-3 text-confirmed-ink"
              aria-hidden="true"
            />
            Google OAuth 2.0
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2
              className="h-3 w-3 text-confirmed-ink"
              aria-hidden="true"
            />
            Encrypted JWT session
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2
              className="h-3 w-3 text-confirmed-ink"
              aria-hidden="true"
            />
            No database
          </span>
        </div>
      </div>
    </div>
  );
}
