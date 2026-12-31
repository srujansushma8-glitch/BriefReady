"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  FileEdit,
  FileQuestion,
  FileText,
  GitBranch,
  HelpCircle,
  Quote,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  FeatureVisual,
  type FeatureVisualKey,
} from "@/components/landing/feature-visuals";
import {
  ScrollParticleCanvas,
  type ScrollParticleDriver,
} from "@/components/landing/scroll-particle-canvas";
import { cn } from "@/lib/utils/cn";

gsap.registerPlugin(ScrollTrigger);

// 5 exact How It Works stages
const PROCESS_STAGES = [
  {
    number: "01",
    tag: "Stage 01 · Unstructured Input",
    title: "Paste Client Request",
    description:
      "Drop in raw emails, Slack threads, discovery notes, or RFP excerpts—mixing confirmed asks with tentative remarks.",
    pills: ["Raw Text", "Zero Formatting"],
    icon: FileText,
    snippet:
      "“We want a bakery site with online ordering… maybe loyalty later… launch May 15.”",
  },
  {
    number: "02",
    tag: "Stage 02 · Structured Extraction",
    title: "AI Analyses Requirements",
    description:
      "Gemini extraction maps stated goals, constraints, timeline hints, and deliverables into a strict Zod-validated schema.",
    pills: ["Gemini API", "Zod Validated"],
    icon: Sparkles,
    snippet: "Extracting requirements without inventing unstated scope…",
  },
  {
    number: "03",
    tag: "Stage 03 · Deterministic Checks",
    title: "Verify Evidence",
    description:
      "Every confirmed requirement is matched verbatim against the original client text—hedged wording is flagged unclear.",
    pills: ["Exact Quotes", "3-Tier Triage"],
    icon: ShieldCheck,
    snippet: "Verified: “online ordering for our cakes and pastries”",
  },
  {
    number: "04",
    tag: "Stage 04 · Gap Detection",
    title: "Identify Missing Decisions",
    description:
      "Open product, technical, and fulfilment decisions are surfaced and ranked by delivery impact with discussion options.",
    pills: ["Impact Ranked", "Team Notes"],
    icon: Scale,
    snippet: "High impact: Payment provider & delivery vs. pickup",
  },
  {
    number: "05",
    tag: "Stage 05 · Kickoff-Ready Brief",
    title: "Generate Project Brief",
    description:
      "Polish the editable project brief, review deliverables manually, and copy prioritised questions or the 12-section report.",
    pills: ["Editable Brief", "12-Section Export"],
    icon: FileEdit,
    snippet: "Ready to copy straight into your kickoff email.",
  },
] as const;

const PROBLEM_CARDS = [
  {
    number: "01",
    icon: FileQuestion,
    title: "Missing Information",
    description:
      "Payment methods, user roles, or launch years get left out of early messages—only surfacing mid-build when fixes cost the most.",
    fragment: "“launch by May 15” — no year specified",
    accent: "text-missing-ink border-missing-border bg-missing-bg",
  },
  {
    number: "02",
    icon: HelpCircle,
    title: "Unclear Expectations",
    description:
      "Tentative phrases like “maybe later” or “modern look” mean something different to the client than to the team delivering it.",
    fragment: "“maybe add loyalty if budget allows”",
    accent: "text-unclear-ink border-unclear-border bg-unclear-bg",
  },
  {
    number: "03",
    icon: GitBranch,
    title: "Scope Confusion",
    description:
      "When confirmed commitments blur together with assumptions, estimates rely on guesswork and scope creep follows right after kickoff.",
    fragment: "“online ordering” — pickup or delivery?",
    accent: "text-[#b8bbff] border-accent-border bg-accent-soft",
  },
] as const;

const FEATURE_DECK: ReadonlyArray<{
  number: string;
  kind: FeatureVisualKey;
  title: string;
  description: string;
  tag: string;
  shapeProgress: number;
}> = [
  {
    number: "01",
    kind: "extraction",
    title: "Evidence-backed requirement extraction",
    description:
      "Convert unstructured client messages into structured scope using Gemini extraction paired with strict schema validation.",
    tag: "Gemini + Zod",
    shapeProgress: 0.0, // sphere
  },
  {
    number: "02",
    kind: "classification",
    title: "Confirmed, unclear, and missing classifications",
    description:
      "Instantly separate firm commitments from hedged phrasing and absent details before anyone commits to an estimate.",
    tag: "3-Tier Triage",
    shapeProgress: 2 / 6, // triage
  },
  {
    number: "03",
    kind: "quotes",
    title: "Exact client quote verification",
    description:
      "Deterministic verification checks every supporting quote verbatim against the submitted request and highlights it in place.",
    tag: "Verbatim Match",
    shapeProgress: 3 / 6, // prism
  },
  {
    number: "04",
    kind: "editor",
    title: "Editable project briefs",
    description:
      "Refine summaries, objectives, constraints, and exclusions while keeping clear attribution on every user-edited field.",
    tag: "Edit Attribution",
    shapeProgress: 1.0, // sheets
  },
  {
    number: "05",
    kind: "checklist",
    title: "Deliverables checklist",
    description:
      "Every proposed deliverable starts unchecked so nothing slips into scope until you verify and sign it off manually.",
    tag: "Manual Sign-off",
    shapeProgress: 4 / 6, // bars
  },
  {
    number: "06",
    kind: "decisions",
    title: "Missing decision tracking",
    description:
      "Surface unresolved product and technical trade-offs ranked by impact, explore options, and record private team notes.",
    tag: "Impact Ranked",
    shapeProgress: 1 / 6, // fragments -> organized
  },
  {
    number: "07",
    kind: "questions",
    title: "Prioritised client questions",
    description:
      "Generate plain-language follow-up questions ordered by priority—copy one item or the entire list directly before kickoff.",
    tag: "1-Click Copy",
    shapeProgress: 5 / 6, // helix
  },
];

interface ScrollExperienceProps {
  workspacePreviewSlot: ReactNode;
}

export function ScrollExperience({
  workspacePreviewSlot,
}: ScrollExperienceProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const particleRef = useRef<HTMLDivElement | null>(null);
  const processTriggerRef = useRef<ScrollTrigger | null>(null);
  const featureTriggerRef = useRef<ScrollTrigger | null>(null);
  const driverRef = useRef<ScrollParticleDriver>({
    progress: 0,
    rotY: 0,
    rotX: 0,
    scale: 1,
    opacity: 1,
  });

  function scrollToProcessStage(index: number) {
    const trigger = processTriggerRef.current;
    if (!trigger) return;
    const ratio = index / (PROCESS_STAGES.length - 1);
    window.scrollTo({
      top: trigger.start + (trigger.end - trigger.start) * ratio,
      behavior: "smooth",
    });
  }

  function scrollToFeature(index: number) {
    const trigger = featureTriggerRef.current;
    if (!trigger) return;
    const ratio = index / (FEATURE_DECK.length - 1);
    window.scrollTo({
      top: trigger.start + (trigger.end - trigger.start) * ratio,
      behavior: "smooth",
    });
  }

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const ctx = gsap.context(() => {
      if (prefersReduced) {
        driverRef.current.progress = 0;
        driverRef.current.opacity = 1;
        return;
      }

      const mm = gsap.matchMedia();

      // =================================================================
      // DESKTOP (>= 1024px) — Continuous Full-Page 3D Scroll Journey
      // The shared particle canvas NEVER disappears halfway down!
      // =================================================================
      mm.add("(min-width: 1024px)", () => {
        // Helpers to toggle DOM classes cleanly without React re-renders
        const setProcessActiveDOM = (p: number) => {
          const activeIdx = Math.min(
            PROCESS_STAGES.length - 1,
            Math.max(0, Math.round(p * (PROCESS_STAGES.length - 1))),
          );

          root
            .querySelectorAll<HTMLElement>(".js-stage-card")
            .forEach((card, i) => {
              const isActive = i === activeIdx;
              card.classList.toggle("violet-active-card", isActive);
              card.classList.toggle("text-white", isActive);
              card.classList.toggle("border-white/[0.1]", !isActive);
              card.classList.toggle("bg-[#070914]/90", !isActive);
              card.classList.toggle("text-ink", !isActive);
            });

          root
            .querySelectorAll<HTMLElement>(".js-stage-dot")
            .forEach((dot, i) => {
              dot.dataset.active = i === activeIdx ? "true" : "false";
            });

          const counter = root.querySelector<HTMLElement>(".js-stage-counter");
          if (counter) {
            counter.textContent = `0${activeIdx + 1} / 0${PROCESS_STAGES.length}`;
          }

          const bar = root.querySelector<HTMLElement>(".js-stage-bar");
          if (bar) {
            bar.style.transform = `scaleX(${Math.max(0.08, p).toFixed(3)})`;
          }

          const chip = (sel: string, s: number, e: number) => {
            const el = root.querySelector<HTMLElement>(sel);
            if (!el) return;
            const on = p >= s && p <= e;
            el.style.opacity = on ? "1" : "0";
            el.style.transform = on
              ? "translate3d(0,0,0) scale(1)"
              : "translate3d(0,14px,0) scale(0.95)";
          };
          chip(".js-chip-frag", 0.0, 0.24);
          chip(".js-chip-confirmed", 0.26, 0.72);
          chip(".js-chip-unclear", 0.3, 0.74);
          chip(".js-chip-missing", 0.34, 0.76);
          chip(".js-chip-evidence", 0.44, 0.8);
          chip(".js-chip-brief", 0.78, 1.01);

          const svg = root.querySelector<HTMLElement>(".js-evidence-svg");
          if (svg) svg.style.opacity = p >= 0.4 && p <= 0.82 ? "0.95" : "0";
        };

        const setFeatureActiveDOM = (p: number) => {
          const count = FEATURE_DECK.length;
          const activeIdx = Math.min(
            count - 1,
            Math.max(0, Math.round(p * (count - 1))),
          );

          root
            .querySelectorAll<HTMLElement>(".js-feat-card")
            .forEach((card, i) => {
              const isActive = i === activeIdx;
              card.classList.toggle("violet-active-card", isActive);
              card.classList.toggle("border-[#9ea4ff]/50", isActive);
              card.classList.toggle("opacity-100", isActive);
              card.classList.toggle("border-white/[0.1]", !isActive);
              card.classList.toggle("bg-[#070916]", !isActive);
              card.classList.toggle("opacity-75", !isActive);
            });

          root
            .querySelectorAll<HTMLElement>(".js-feat-dot")
            .forEach((dot, i) => {
              dot.dataset.active = i === activeIdx ? "true" : "false";
            });

          const counter = root.querySelector<HTMLElement>(".js-feat-counter");
          if (counter) {
            counter.textContent = `0${activeIdx + 1} / 0${count}`;
          }

          const featBar = root.querySelector<HTMLElement>(".js-feat-bar");
          if (featBar) {
            featBar.style.transform = `scaleX(${Math.max(0.08, p).toFixed(3)})`;
          }
        };

        setProcessActiveDOM(0);
        setFeatureActiveDOM(0);

        // Compute pixel-exact horizontal offset so the particle sphere always
        // centers cleanly inside its dedicated left or right visual column
        const getSlotOffsetX = (selector: string): number => {
          const slot = root.querySelector<HTMLElement>(selector);
          if (!slot) return 0;
          const rect = slot.getBoundingClientRect();
          const slotCenterX = rect.left + rect.width / 2;
          return Math.round(slotCenterX - window.innerWidth / 2);
        };

        // --- ACT I: PINNED HERO (Sphere center -> docks inside Act II left visual slot) ---
        const heroTl = gsap.timeline({
          scrollTrigger: {
            trigger: "#product",
            start: "top top",
            end: "+=110%",
            pin: true,
            scrub: 0.7,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const p = self.progress;
              driverRef.current.progress = p * (1 / 6); // sphere -> fragments
              driverRef.current.rotY = p * 1.1;
              driverRef.current.rotX = p * 0.16;
              driverRef.current.scale = 1 - p * 0.18;
              driverRef.current.opacity = 1;
            },
          },
        });

        heroTl
          .to(
            ".js-hero-watermark",
            { opacity: 0, scale: 1.14, ease: "none" },
            0,
          )
          .to(
            ".js-hero-line-left",
            { xPercent: -18, opacity: 0, filter: "blur(6px)", ease: "none" },
            0,
          )
          .to(
            ".js-hero-line-right",
            { xPercent: 18, opacity: 0, filter: "blur(6px)", ease: "none" },
            0,
          )
          .to(".js-hero-meta", { y: 42, opacity: 0, ease: "none" }, 0)
          .to(".js-hero-eyebrow", { y: -24, opacity: 0, ease: "none" }, 0)
          .to(
            particleRef.current,
            {
              x: () => getSlotOffsetX(".js-process-visual-slot"),
              scale: 0.78,
              ease: "power1.inOut",
            },
            0.08,
          )
          .to(
            ".js-hero-spotlight",
            { opacity: 0.9, x: "10vw", scale: 1.2, ease: "none" },
            0,
          );

        // --- ACT II: PINNED 5-STAGE TRANSFORMATION (#how-it-works) ---
        const track = root.querySelector<HTMLElement>(".js-stage-track");
        const trackWrap = root.querySelector<HTMLElement>(".js-stage-wrap");
        const getProcessDist = () => {
          if (!track || !trackWrap) return 1100;
          return Math.max(0, track.scrollWidth - trackWrap.clientWidth + 24);
        };

        const processTl = gsap.timeline({
          scrollTrigger: {
            trigger: "#how-it-works",
            start: "top top",
            end: "+=360%",
            pin: true,
            scrub: 0.75,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const p = self.progress;
              // fragments (1/6) -> triage (2/6) -> prism (3/6) -> bars (4/6) -> helix (5/6)
              driverRef.current.progress = 1 / 6 + p * (4 / 6);
              driverRef.current.rotY = 1.1 + p * Math.PI * 1.4;
              driverRef.current.rotX = 0.16 + Math.sin(p * Math.PI) * 0.2;
              driverRef.current.scale = 0.82 - p * 0.06;
              driverRef.current.opacity = 0.96;
              setProcessActiveDOM(p);
            },
          },
        });
        processTriggerRef.current = processTl.scrollTrigger ?? null;

        if (track) {
          processTl.to(track, { x: () => -getProcessDist(), ease: "none" }, 0);
        }

        // --- ACT III: PINNED 3D PROBLEM COMPOSITION (#problem) ---
        // Sphere sits gently dimmed as background atmosphere strictly BELOW solid glass cards
        const problemTl = gsap.timeline({
          scrollTrigger: {
            trigger: "#problem",
            start: "top top",
            end: "+=175%",
            pin: true,
            scrub: 0.75,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const p = self.progress;
              driverRef.current.progress = 5 / 6 - p * (4 / 6); // helix -> fragments
              driverRef.current.rotY = Math.PI * 1.8 - p * 1.25;
              driverRef.current.rotX = Math.sin(p * Math.PI) * 0.24;
              driverRef.current.scale = 0.9;
              driverRef.current.opacity = 0.26;
            },
          },
        });

        problemTl
          .to(
            particleRef.current,
            { x: 0, scale: 0.92, ease: "power1.inOut", immediateRender: false },
            0,
          )
          .fromTo(
            ".js-problem-heading",
            { y: 50, opacity: 0, filter: "blur(6px)" },
            { y: 0, opacity: 1, filter: "blur(0px)", ease: "power2.out" },
            0,
          )
          .fromTo(
            ".js-problem-card-0",
            { x: -90, y: 80, rotateY: 22, rotateX: 12, opacity: 0 },
            { x: 0, y: 0, rotateY: 6, rotateX: 0, opacity: 1, ease: "power2.out" },
            0.12,
          )
          .fromTo(
            ".js-problem-card-1",
            { y: 110, z: -80, rotateX: 18, opacity: 0, scale: 0.92 },
            { y: 0, z: 24, rotateX: 0, opacity: 1, scale: 1.02, ease: "power2.out" },
            0.22,
          )
          .fromTo(
            ".js-problem-card-2",
            { x: 90, y: 80, rotateY: -22, rotateX: 12, opacity: 0 },
            { x: 0, y: 0, rotateY: -6, rotateX: 0, opacity: 1, ease: "power2.out" },
            0.32,
          )
          .fromTo(
            ".js-problem-fracture",
            { opacity: 0, scaleX: 0.3 },
            { opacity: 0.85, scaleX: 1, ease: "none" },
            0.4,
          )
          .fromTo(
            ".js-problem-shard",
            { y: 40, opacity: 0, rotateZ: -12 },
            { y: -24, opacity: 0.9, rotateZ: 6, stagger: 0.08, ease: "none" },
            0.18,
          )
          .to(
            ".js-problem-stage",
            { y: -36, opacity: 0.25, ease: "power1.in" },
            0.84,
          );

        // --- TRANSITION #problem -> #features: Dock sphere into right column BEFORE pinning! ---
        // Prevents the sphere from ever dragging across headings or feature cards.
        gsap.to(particleRef.current, {
          x: () => getSlotOffsetX(".js-feature-visual-slot"),
          scale: 0.72,
          ease: "power2.inOut",
          immediateRender: false,
          scrollTrigger: {
            trigger: "#features",
            start: "top bottom",
            end: "top top",
            scrub: 0.75,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const p = self.progress;
              driverRef.current.opacity = 0.26 + p * 0.69;
              driverRef.current.scale = 0.9 - p * 0.2;
            },
          },
        });

        // --- ACT IV: PINNED 7-FEATURE 3D DECK (#features) ---
        // Sphere stays cleanly parked inside its dedicated right-side visual column!
        const featTrack = root.querySelector<HTMLElement>(".js-feat-track");
        const featWrap = root.querySelector<HTMLElement>(".js-feat-wrap");
        const getFeatDist = () => {
          if (!featTrack || !featWrap) return 1400;
          return Math.max(0, featTrack.scrollWidth - featWrap.clientWidth + 24);
        };

        const featTl = gsap.timeline({
          scrollTrigger: {
            trigger: "#features",
            start: "top top",
            end: "+=380%",
            pin: true,
            scrub: 0.75,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const p = self.progress;
              const idx = p * (FEATURE_DECK.length - 1);
              const iA = Math.min(FEATURE_DECK.length - 1, Math.floor(idx));
              const iB = Math.min(FEATURE_DECK.length - 1, iA + 1);
              const f = idx - iA;
              const sA = FEATURE_DECK[iA].shapeProgress;
              const sB = FEATURE_DECK[iB].shapeProgress;
              driverRef.current.progress = sA + (sB - sA) * f;
              driverRef.current.rotY = 0.6 + p * Math.PI * 2;
              driverRef.current.rotX = Math.cos(p * Math.PI * 2) * 0.2;
              driverRef.current.scale = 0.68;
              driverRef.current.opacity = 0.95;
              setFeatureActiveDOM(p);
            },
          },
        });
        featureTriggerRef.current = featTl.scrollTrigger ?? null;

        if (featTrack) {
          featTl.to(
            featTrack,
            { x: () => -getFeatDist(), ease: "none" },
            0,
          );
        }

        // --- ACT V: SCRUBBED 3D FLOATING WORKSPACE SHOWCASE (#showcase) ---
        gsap.to(particleRef.current, {
          x: 0,
          scale: 1.18,
          ease: "none",
          immediateRender: false,
          scrollTrigger: {
            trigger: "#showcase",
            start: "top 95%",
            end: "top 25%",
            scrub: 0.8,
            onUpdate: (self) => {
              const p = self.progress;
              driverRef.current.progress = 5 / 6;
              driverRef.current.opacity = 0.92 - p * 0.74; // soft backdrop 0.18
              driverRef.current.rotY = Math.PI * 2.6 + p * 0.5;
            },
          },
        });

        gsap.fromTo(
          ".js-showcase-heading",
          { y: 48, opacity: 0, filter: "blur(5px)" },
          {
            y: 0,
            opacity: 1,
            filter: "blur(0px)",
            ease: "none",
            scrollTrigger: {
              trigger: "#showcase",
              start: "top 86%",
              end: "top 46%",
              scrub: 0.65,
            },
          },
        );

        gsap.fromTo(
          ".js-showcase-frame",
          { rotateX: 20, rotateY: -7, y: 90, scale: 0.88, opacity: 0.55 },
          {
            rotateX: 0,
            rotateY: 0,
            y: 0,
            scale: 1,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: "#showcase",
              start: "top 82%",
              end: "center 52%",
              scrub: 0.8,
            },
          },
        );

        gsap.fromTo(
          ".js-showcase-callout-left",
          { x: -64, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: "#showcase",
              start: "top 68%",
              end: "center 50%",
              scrub: 0.75,
            },
          },
        );

        gsap.fromTo(
          ".js-showcase-callout-right",
          { x: 64, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: "#showcase",
              start: "top 62%",
              end: "center 44%",
              scrub: 0.75,
            },
          },
        );

        // --- ACT VI: FINAL CINEMATIC 3D FINALE (#cta) ---
        // Sphere returns bright & front-center — full circular story!
        gsap.fromTo(
          ".js-cta-content",
          { y: 58, opacity: 0, filter: "blur(6px)" },
          {
            y: 0,
            opacity: 1,
            filter: "blur(0px)",
            ease: "none",
            scrollTrigger: {
              trigger: "#cta",
              start: "top 82%",
              end: "center 54%",
              scrub: 0.75,
            },
          },
        );

        gsap.fromTo(
          ".js-cta-artwork",
          { y: -48, scale: 1.12 },
          {
            y: 48,
            scale: 1.0,
            ease: "none",
            scrollTrigger: {
              trigger: "#cta",
              start: "top bottom",
              end: "bottom top",
              scrub: 0.8,
            },
          },
        );

        gsap.fromTo(
          ".js-cta-sheet",
          { y: 70, opacity: 0, rotateZ: -6 },
          {
            y: -18,
            opacity: 0.92,
            rotateZ: 3,
            stagger: 0.12,
            ease: "none",
            scrollTrigger: {
              trigger: "#cta",
              start: "top 86%",
              end: "bottom 60%",
              scrub: 0.75,
            },
          },
        );

        ScrollTrigger.create({
          trigger: "#cta",
          start: "top 95%",
          end: "bottom bottom",
          scrub: 0.75,
          onUpdate: (self) => {
            const p = self.progress;
            driverRef.current.progress = 5 / 6 * (1 - p); // helix -> luminous sphere!
            driverRef.current.opacity = 0.25 + p * 0.65;
            driverRef.current.scale = 1.18 - p * 0.12;
            driverRef.current.rotY = Math.PI * 3.1 + p * 1.4;
          },
        });
      });

      // =================================================================
      // MOBILE / TABLET (< 1024px) — Fluid non-locking 3D scroll flow
      // =================================================================
      mm.add("(max-width: 1023px)", () => {
        gsap.to(driverRef.current, {
          progress: 1,
          rotY: Math.PI * 1.8,
          ease: "none",
          scrollTrigger: {
            trigger: "#product",
            start: "top top",
            end: "bottom top",
            scrub: 0.6,
          },
        });

        root
          .querySelectorAll<HTMLElement>(
            ".js-problem-card-0, .js-problem-card-1, .js-problem-card-2, .js-stage-card, .js-feat-card, .js-showcase-frame, .js-cta-content",
          )
          .forEach((el) => {
            gsap.fromTo(
              el,
              { y: 28, opacity: 0 },
              {
                y: 0,
                opacity: 1,
                ease: "none",
                scrollTrigger: {
                  trigger: el,
                  start: "top 92%",
                  end: "top 66%",
                  scrub: 0.5,
                },
              },
            );
          });
      });
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="relative overflow-x-clip bg-canvas text-ink">
      {/* =================================================================
          PERSISTENT SHARED 3D PARTICLE STAGE (Dedicated z-[5] visual layer —
          strictly BELOW all foreground headings, cards, buttons & nav!)
          ================================================================= */}
      <div
        ref={particleRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[5] hidden items-center justify-center lg:flex"
      >
        <div className="relative h-[540px] w-[540px] xl:h-[620px] xl:w-[620px]">
          <ScrollParticleCanvas driverRef={driverRef} particleCount={520} />
        </div>
      </div>

      {/* =================================================================
          ACT I — FULL-SCREEN CINEMATIC HERO
          ================================================================= */}
      <section
        id="product"
        className="relative flex min-h-screen flex-col justify-between overflow-hidden border-b border-white/[0.06]"
      >
        <div
          aria-hidden="true"
          className="hero-canvas-grid ambient-drift pointer-events-none absolute inset-0"
        />
        <div
          aria-hidden="true"
          className="js-hero-spotlight spotlight-beam pointer-events-none absolute -left-[14%] -top-[22%] h-[82%] w-[68%]"
        />

        <div
          aria-hidden="true"
          className="js-hero-watermark pointer-events-none absolute inset-x-0 top-[26%] flex select-none justify-center overflow-hidden opacity-[0.055]"
        >
          <span className="whitespace-nowrap text-[20vw] font-semibold uppercase leading-none tracking-[0.07em] text-[#b4bcff]">
            BriefReady
          </span>
        </div>

        {/* Mobile inline 3D particle sphere — dimmed background layer so text stays crystal clear */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center opacity-50 sm:opacity-65 lg:hidden"
        >
          <div className="h-[300px] w-[300px] sm:h-[400px] sm:w-[400px]">
            <ScrollParticleCanvas driverRef={driverRef} particleCount={280} />
          </div>
        </div>

        <div className="relative z-20 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between px-4 pb-10 pt-24 sm:px-6 sm:pt-28 lg:px-8">
          <div className="js-hero-eyebrow flex justify-center lg:justify-start">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#969cff]/30 bg-[#6e6bff]/12 px-3.5 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-[#cdd0ff] backdrop-blur-md">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#8e95ff] shadow-[0_0_8px_#8e95ff]"
                aria-hidden="true"
              />
              AI-Powered Project Clarity
            </div>
          </div>

          <div className="my-auto py-8 text-center lg:py-0 lg:text-left">
            <h1 className="text-[2.75rem] font-medium leading-[1.02] tracking-[-0.04em] text-white sm:text-[4.25rem] lg:text-[5.25rem] xl:text-[6rem]">
              <span className="js-hero-line-left block">Turn Unclear</span>
              <span className="js-hero-line-right mt-2 block bg-gradient-to-r from-white via-[#d7daff] to-[#8a94ff] bg-clip-text text-transparent lg:pl-[28%] xl:pl-[33%]">
                Ideas Into Briefs.
              </span>
            </h1>
          </div>

          <div className="js-hero-meta grid items-end gap-8 border-t border-white/[0.08] pt-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <p className="max-w-md text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
                Understand what your clients really need. Identify missing
                information, verify requirements, and build project briefs with
                confidence.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/workspace"
                  className="glow-cta inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-medium text-white transition-all"
                >
                  <span>Get Started</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.03] px-5 text-sm font-medium text-ink backdrop-blur-md transition-all hover:border-white/[0.28] hover:bg-white/[0.08]"
                >
                  <span>Scroll to transform</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 lg:col-span-7 lg:justify-items-end lg:text-right">
              <div>
                <p className="text-base font-medium text-white sm:text-xl">
                  Verbatim
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Quote verification
                </p>
              </div>
              <div>
                <p className="text-base font-medium text-white sm:text-xl">
                  3-Tier
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Scope classification
                </p>
              </div>
              <div>
                <p className="text-base font-medium text-white sm:text-xl">
                  12-Section
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Markdown export
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          ACT II — PINNED 5-STAGE BRIEFREADY TRANSFORMATION
          ================================================================= */}
      <section
        id="how-it-works"
        className="relative flex min-h-screen scroll-mt-0 flex-col justify-center overflow-hidden border-b border-white/[0.06] bg-[#04050e]/85 py-20 lg:py-0"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[6%] top-[18%] h-[420px] w-[420px] rounded-full bg-[#5b55e6]/16 blur-[130px]"
        />

        <div className="relative z-20 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            {/* Left stage: dedicated visual column for the docked 3D particle sphere */}
            <div className="js-process-visual-slot relative hidden h-[520px] lg:col-span-5 lg:block">
              <div
                className="js-chip-frag glass-panel absolute left-0 top-12 max-w-[235px] rounded-2xl px-4 py-3 transition-all duration-500"
                style={{ opacity: 0, transform: "translate3d(0,14px,0)" }}
              >
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                  Raw Fragment
                </p>
                <p className="mt-1 text-xs italic text-ink">
                  “maybe loyalty later if budget allows…”
                </p>
              </div>

              <div
                className="js-chip-confirmed glass-panel absolute left-2 top-24 flex items-center gap-2 rounded-full px-3.5 py-2 text-xs transition-all duration-500"
                style={{ opacity: 0, transform: "translate3d(0,14px,0)" }}
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-confirmed-ink" />
                <span className="font-medium text-confirmed-ink">Confirmed</span>
              </div>

              <div
                className="js-chip-unclear glass-panel absolute right-2 top-[44%] flex items-center gap-2 rounded-full px-3.5 py-2 text-xs transition-all duration-500"
                style={{ opacity: 0, transform: "translate3d(0,14px,0)" }}
              >
                <HelpCircle className="h-3.5 w-3.5 text-unclear-ink" />
                <span className="font-medium text-unclear-ink">Unclear</span>
              </div>

              <div
                className="js-chip-missing glass-panel absolute bottom-20 left-8 flex items-center gap-2 rounded-full px-3.5 py-2 text-xs transition-all duration-500"
                style={{ opacity: 0, transform: "translate3d(0,14px,0)" }}
              >
                <AlertCircle className="h-3.5 w-3.5 text-missing-ink" />
                <span className="font-medium text-missing-ink">Missing</span>
              </div>

              <svg
                aria-hidden="true"
                viewBox="0 0 360 360"
                className="js-evidence-svg pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-500"
                style={{ opacity: 0 }}
                fill="none"
              >
                <path
                  d="M 62 96 C 120 130, 148 165, 195 180"
                  stroke="#6ee7b7"
                  strokeWidth="1.4"
                  className="animate-connector-flow"
                />
                <path
                  d="M 300 175 C 255 178, 225 182, 195 180"
                  stroke="#fcd34d"
                  strokeWidth="1.4"
                  className="animate-connector-flow"
                />
                <path
                  d="M 96 290 C 145 250, 168 215, 195 180"
                  stroke="#fda4af"
                  strokeWidth="1.4"
                  className="animate-connector-flow"
                />
              </svg>

              <div
                className="js-chip-evidence glass-panel absolute bottom-6 right-0 max-w-[235px] rounded-2xl px-4 py-3 transition-all duration-500"
                style={{ opacity: 0, transform: "translate3d(0,14px,0)" }}
              >
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#9ea4ff]">
                  <Quote className="h-3 w-3" />
                  Verbatim match
                </div>
                <p className="mt-1 text-xs text-ink">
                  “online ordering for our cakes and pastries”
                </p>
              </div>

              <div
                className="js-chip-brief violet-active-card absolute bottom-8 left-4 right-8 rounded-2xl px-4 py-3.5 text-white transition-all duration-500"
                style={{ opacity: 0, transform: "translate3d(0,14px,0)" }}
              >
                <div className="flex items-center justify-between text-[11px] text-white/80">
                  <span className="font-mono uppercase tracking-[0.1em]">
                    Project Brief Ready
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-confirmed-ink" />
                </div>
                <p className="mt-1 text-sm font-medium">
                  12 sections verified · Copy Markdown or send questions
                </p>
              </div>
            </div>

            {/* Right stage: 5-stage horizontal card track */}
            <div className="relative z-20 isolate min-w-0 lg:col-span-7">
              <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9ea4ff]">
                    How BriefReady Works
                  </p>
                  <h2 className="mt-2.5 text-3xl font-medium leading-[1.08] tracking-[-0.03em] text-white sm:text-[2.85rem]">
                    From Conversation to Clarity.
                  </h2>
                </div>
                <span className="js-stage-counter hidden font-mono text-sm tabular-nums text-[#b8bbff] lg:inline">
                  01 / 05
                </span>
              </div>

              <div className="js-stage-wrap overflow-visible lg:overflow-hidden">
                <div className="js-stage-track grid gap-4 sm:grid-cols-2 lg:flex lg:w-max lg:flex-nowrap lg:gap-5">
                  {PROCESS_STAGES.map((stage, idx) => {
                    const Icon = stage.icon;
                    return (
                      <article
                        key={stage.number}
                        className={cn(
                          "js-stage-card flex min-h-[290px] flex-col justify-between rounded-[24px] p-6 transition-colors duration-300 lg:w-[360px] lg:shrink-0",
                          idx === 0
                            ? "violet-active-card text-white"
                            : "border border-white/[0.1] bg-[#070914]/90 text-ink",
                        )}
                      >
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="font-mono text-xs opacity-75">
                              {stage.number}
                            </span>
                          </div>

                          <div>
                            <p className="font-mono text-[10px] uppercase tracking-[0.12em] opacity-70">
                              {stage.tag}
                            </p>
                            <h3 className="mt-1.5 text-2xl font-medium leading-tight tracking-[-0.02em]">
                              {stage.title}
                            </h3>
                          </div>

                          <p className="text-sm leading-relaxed opacity-85">
                            {stage.description}
                          </p>
                        </div>

                        <div className="mt-6 space-y-3 border-t border-white/[0.12] pt-4">
                          <p className="font-mono text-[11px] opacity-80">
                            {stage.snippet}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {stage.pills.map((pill) => (
                              <span
                                key={pill}
                                className="rounded-full border border-white/20 bg-white/[0.08] px-2.5 py-0.5 text-[10.5px] font-medium"
                              >
                                {pill}
                              </span>
                            ))}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>

              <div className="mt-7 hidden items-center gap-4 lg:flex">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="js-stage-bar h-full w-full origin-left bg-gradient-to-r from-[#6e6bff] to-[#5a8dff]"
                    style={{ transform: "scaleX(0.08)" }}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {PROCESS_STAGES.map((s, idx) => (
                    <button
                      key={s.number}
                      type="button"
                      onClick={() => scrollToProcessStage(idx)}
                      data-active={idx === 0 ? "true" : "false"}
                      aria-label={`Jump to stage ${s.number}: ${s.title}`}
                      className="js-stage-dot h-2 w-2 cursor-pointer rounded-full bg-white/25 transition-all hover:bg-white/60 data-[active=true]:w-6 data-[active=true]:bg-[#8c92ff]"
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          ACT III — PINNED 3D PROBLEM COMPOSITION
          ================================================================= */}
      <section
        id="problem"
        className="relative flex min-h-screen flex-col justify-center overflow-hidden border-b border-white/[0.06] bg-[#03040c]/60 py-24 lg:py-0"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-8%] top-[14%] h-[420px] w-[420px] rounded-full bg-rose-500/10 blur-[140px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[8%] left-[-6%] h-[380px] w-[380px] rounded-full bg-[#6e6bff]/14 blur-[130px]"
        />

        {/* Floating disorganised request shards */}
        <div
          aria-hidden="true"
          className="js-problem-shard glass-panel pointer-events-none absolute left-[6%] top-[16%] hidden rounded-xl px-3.5 py-2 font-mono text-[11px] text-ink-muted lg:block"
        >
          “ASAP launch…”
        </div>
        <div
          aria-hidden="true"
          className="js-problem-shard glass-panel pointer-events-none absolute right-[8%] bottom-[16%] hidden rounded-xl px-3.5 py-2 font-mono text-[11px] text-ink-muted lg:block"
        >
          “just a simple dashboard”
        </div>

        <div className="js-problem-stage relative z-20 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="js-problem-heading mb-14 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9ea4ff]">
                The problem
              </p>
              <h2 className="mt-3 text-3xl font-medium leading-[1.06] tracking-[-0.03em] text-white sm:text-[3.5rem]">
                Clarity Changes Everything.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
              Ambiguous requests fragment into three costly risks the moment
              teams start estimating without verified facts.
            </p>
          </div>

          <div
            className="relative grid gap-5 md:grid-cols-3"
            style={{ perspective: "1400px" }}
          >
            {/* Glowing SVG fracture connector bridging the 3 monoliths */}
            <svg
              aria-hidden="true"
              viewBox="0 0 900 40"
              className="js-problem-fracture pointer-events-none absolute -top-6 left-0 right-0 hidden h-10 w-full md:block"
              fill="none"
            >
              <path
                d="M 120 28 C 260 6, 360 36, 450 20 C 540 4, 650 36, 780 18"
                stroke="rgba(164, 174, 240, 0.5)"
                strokeWidth="1.3"
                className="animate-connector-flow"
              />
            </svg>

            {PROBLEM_CARDS.map((card, i) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.title}
                  className={cn(
                    `js-problem-card-${i}`,
                    "flex h-full flex-col justify-between rounded-[24px] border border-white/[0.14] bg-[#070916]/95 p-7 shadow-[0_24px_56px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl will-change-transform",
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${card.accent}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs text-ink-muted">
                        {card.number}
                      </span>
                    </div>
                    <h3 className="mt-7 text-2xl font-medium tracking-[-0.02em] text-white">
                      {card.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">
                      {card.description}
                    </p>
                  </div>

                  <p className="mt-6 border-t border-white/[0.1] pt-4 font-mono text-[11px] italic text-ink-muted">
                    {card.fragment}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* =================================================================
          ACT IV — PINNED 7-FEATURE 3D DECK
          (Cards strictly occupy left 7 cols; particle sphere docked inside
          its own dedicated right 5 cols — ZERO overlap at any scroll offset!)
          ================================================================= */}
      <section
        id="features"
        className="relative flex min-h-screen scroll-mt-0 flex-col justify-center overflow-hidden border-b border-white/[0.06] bg-[#040610]/70 py-24 lg:py-0"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[8%] top-[24%] z-0 h-[420px] w-[420px] rounded-full bg-[#4a80ff]/14 blur-[130px]"
        />

        <div className="relative z-20 isolate mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left: 7 individually art-directed 3D feature compositions (solid opaque card backing) */}
            <div className="relative z-20 min-w-0 lg:col-span-7">
              <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#a6abff]">
                    Core Capabilities
                  </p>
                  <h2 className="mt-2.5 text-3xl font-medium leading-[1.08] tracking-[-0.03em] text-white sm:text-[2.65rem] xl:text-[2.85rem]">
                    Seven tools built to protect your scope.
                  </h2>
                </div>
                <span className="js-feat-counter hidden shrink-0 font-mono text-sm tabular-nums text-[#c5c8ff] lg:inline">
                  01 / 07
                </span>
              </div>

              <div className="js-feat-wrap overflow-visible lg:overflow-hidden lg:pr-4">
                <div className="js-feat-track grid gap-4 sm:grid-cols-2 lg:flex lg:w-max lg:flex-nowrap lg:gap-5">
                  {FEATURE_DECK.map((feat, idx) => (
                    <article
                      key={feat.kind}
                      className={cn(
                        "js-feat-card relative z-20 flex flex-col justify-between rounded-[24px] p-5 shadow-[0_22px_50px_-24px_rgba(0,0,0,0.9)] transition-all duration-300 lg:w-[340px] lg:shrink-0 xl:w-[360px]",
                        idx === 0
                          ? "violet-active-card border border-[#9ea4ff]/50 opacity-100"
                          : "border border-white/[0.1] bg-[#070916] opacity-100 lg:opacity-75",
                      )}
                    >
                      <FeatureVisual kind={feat.kind} />

                      <div className="mt-5 space-y-2.5">
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="text-[#d0d3ff]">{feat.number}</span>
                          <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] text-ink-secondary">
                            {feat.tag}
                          </span>
                        </div>
                        <h3 className="text-lg font-medium leading-snug tracking-[-0.015em] text-white">
                          {feat.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-[#bcc3de]">
                          {feat.description}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </div>

              <div className="mt-7 hidden items-center gap-4 lg:flex">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.1]">
                  <div
                    className="js-feat-bar h-full w-full origin-left bg-gradient-to-r from-[#5a8dff] to-[#827eff]"
                    style={{ transform: "scaleX(0.08)" }}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {FEATURE_DECK.map((f, idx) => (
                    <button
                      key={f.kind}
                      type="button"
                      onClick={() => scrollToFeature(idx)}
                      data-active={idx === 0 ? "true" : "false"}
                      aria-label={`Jump to feature ${f.number}: ${f.title}`}
                      className="js-feat-dot h-2 w-2 cursor-pointer rounded-full bg-white/25 transition-all hover:bg-white/60 data-[active=true]:w-6 data-[active=true]:bg-[#8c92ff]"
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Dedicated open visual stage for the morphing 3D particle sphere */}
            <div className="js-feature-visual-slot hidden h-[520px] lg:col-span-5 lg:flex lg:flex-col lg:items-center lg:justify-end">
              <p className="relative z-20 rounded-full border border-white/[0.1] bg-[#060816]/85 px-3.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#b8bbff] backdrop-blur-md">
                Scroll to morph intelligence core
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          ACT V — REAL PRODUCT SHOWCASE (3D Floating Browser Window)
          ================================================================= */}
      <section
        id="showcase"
        className="relative z-20 overflow-hidden border-b border-white/[0.06] bg-[#03040b]/70 py-28 sm:py-36"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[540px] w-[780px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#6e6bff]/14 blur-[150px]"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="js-showcase-heading mb-14 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9ea4ff]">
                Product Showcase
              </p>
              <h2 className="mt-3 text-3xl font-medium leading-[1.08] tracking-[-0.03em] text-white sm:text-[3.25rem]">
                Inside the BriefReady Workspace.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
              Built with the real summary bar, requirement cards, and
              evidence-quote components powering the authenticated tool.
            </p>
          </div>

          {/* Side floating callout plates sliding along X-axis with scroll */}
          <div className="mb-5 hidden items-center justify-between gap-4 lg:flex">
            <div className="js-showcase-callout-left glass-panel inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-xs text-ink-secondary">
              <CheckCircle2 className="h-3.5 w-3.5 text-confirmed-ink" />
              <span>Original client request anchored beside every quote</span>
            </div>
            <div className="js-showcase-callout-right glass-panel inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-xs text-ink-secondary">
              <Sparkles className="h-3.5 w-3.5 text-[#9ea4ff]" />
              <span>Live interactive preview — real components</span>
            </div>
          </div>

          <div style={{ perspective: "1600px" }}>
            <div className="js-showcase-frame will-change-transform">
              {workspacePreviewSlot}
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          ACT VI — FINAL CINEMATIC 3D FINALE (Sphere returns front-center!)
          ================================================================= */}
      <section
        id="cta"
        className="relative z-20 flex min-h-[88vh] flex-col items-center justify-center overflow-hidden px-4 py-24 sm:px-6 lg:px-8"
      >
        <div
          aria-hidden="true"
          className="cta-nebula pointer-events-none absolute inset-0 opacity-80"
        />
        <div
          aria-hidden="true"
          className="js-cta-artwork pointer-events-none absolute inset-0 flex items-center justify-center opacity-30 mix-blend-screen"
        >
          <div className="relative h-[560px] w-[760px]">
            <Image
              src="/images/briefready-obsidian-3d.jpg"
              alt=""
              fill
              sizes="65vw"
              className="object-cover"
            />
          </div>
        </div>

        {/* Floating glass document sheets rising into place on scroll */}
        <div
          aria-hidden="true"
          className="js-cta-sheet glass-panel pointer-events-none absolute left-[8%] top-[24%] hidden rounded-2xl px-4 py-3 lg:block"
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-confirmed-ink">
            Confirmed Scope
          </p>
          <p className="mt-0.5 text-xs text-white">Exact quotes linked</p>
        </div>
        <div
          aria-hidden="true"
          className="js-cta-sheet glass-panel pointer-events-none absolute bottom-[22%] right-[8%] hidden rounded-2xl px-4 py-3 lg:block"
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#b8bbff]">
            12-Section Brief
          </p>
          <p className="mt-0.5 text-xs text-white">Ready to copy &amp; ship</p>
        </div>

        <div className="js-cta-content relative z-10 mx-auto max-w-3xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#969cff]/35 bg-[#6e6bff]/15 px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#d0d3ff] backdrop-blur-md">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#8e95ff] shadow-[0_0_8px_#8e95ff]"
              aria-hidden="true"
            />
            Kickoff with confidence
          </p>

          <h2 className="mt-6 text-[2.5rem] font-medium leading-[1.04] tracking-[-0.035em] text-white sm:text-[4rem] lg:text-[4.6rem]">
            Start Every Project
            <br />
            <span className="bg-gradient-to-r from-white via-[#d6d9ff] to-[#8e95ff] bg-clip-text text-transparent">
              With Clarity.
            </span>
          </h2>

          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[#cfd4f0] sm:text-lg">
            Turn unclear client conversations into structured, evidence-backed
            project briefs.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/workspace"
              className="inline-flex h-13 items-center gap-2.5 rounded-full bg-white px-8 text-[15px] font-semibold text-[#0a0c1d] shadow-[0_14px_38px_-10px_rgba(255,255,255,0.55)] transition-all hover:-translate-y-0.5 hover:bg-[#eef0ff]"
            >
              <span>Get Started with BriefReady</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
