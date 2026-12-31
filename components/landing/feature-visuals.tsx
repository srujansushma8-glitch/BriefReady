import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  HelpCircle,
  PencilLine,
  Quote,
  Scale,
  Sparkles,
} from "lucide-react";

export type FeatureVisualKey =
  | "extraction"
  | "classification"
  | "quotes"
  | "editor"
  | "checklist"
  | "decisions"
  | "questions";

/**
 * Individually art-directed 3D dimensional visual compositions for each
 * core BriefReady capability (rendered inside the scroll-scrubbed Features deck).
 */
export function FeatureVisual({ kind }: { kind: FeatureVisualKey }) {
  if (kind === "extraction") {
    return (
      <div
        className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.1] bg-[#060816]"
        style={{ perspective: "900px" }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(110,107,255,0.28),transparent_70%)]"
        />
        <div
          className="relative flex items-center gap-4"
          style={{ transform: "rotateY(-14deg) rotateX(8deg)" }}
        >
          {/* Raw input lines */}
          <div className="w-24 space-y-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] p-2.5 backdrop-blur-md">
            <div className="h-1.5 w-full rounded bg-white/25" />
            <div className="h-1.5 w-4/5 rounded bg-white/15" />
            <div className="h-1.5 w-full rounded bg-white/20" />
            <div className="h-1.5 w-2/3 rounded bg-white/15" />
          </div>

          {/* Glowing extraction node */}
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#a5abff]/60 bg-gradient-to-br from-[#6e6bff] to-[#3c49b8] text-white shadow-[0_0_28px_rgba(110,107,255,0.7)]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>

          {/* Structured rows */}
          <div className="w-28 space-y-1.5 rounded-xl border border-[#969cff]/35 bg-[#121633]/90 p-2.5 shadow-xl">
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-confirmed-ink" />
              <div className="h-1.5 flex-1 rounded bg-white/40" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-unclear-ink" />
              <div className="h-1.5 flex-1 rounded bg-white/30" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-missing-ink" />
              <div className="h-1.5 flex-1 rounded bg-white/25" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (kind === "classification") {
    return (
      <div
        className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.1] bg-[#060816]"
        style={{ perspective: "900px" }}
      >
        <div className="relative h-32 w-64" style={{ transformStyle: "preserve-3d" }}>
          <div
            className="absolute left-0 top-1 flex items-center gap-2 rounded-xl border border-confirmed-border bg-[#072119]/90 px-3.5 py-2.5 text-confirmed-ink shadow-[0_14px_30px_rgba(0,0,0,0.65)]"
            style={{ transform: "rotateY(-12deg) translateZ(36px)" }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold">Confirmed</span>
          </div>
          <div
            className="absolute right-0 top-11 flex items-center gap-2 rounded-xl border border-unclear-border bg-[#241a07]/90 px-3.5 py-2.5 text-unclear-ink shadow-[0_14px_30px_rgba(0,0,0,0.65)]"
            style={{ transform: "rotateY(-12deg) translateZ(18px)" }}
          >
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold">Unclear</span>
          </div>
          <div
            className="absolute bottom-0 left-10 flex items-center gap-2 rounded-xl border border-missing-border bg-[#260c12]/90 px-3.5 py-2.5 text-missing-ink shadow-[0_14px_30px_rgba(0,0,0,0.65)]"
            style={{ transform: "rotateY(-12deg) translateZ(50px)" }}
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold">Missing</span>
          </div>
        </div>
      </div>
    );
  }

  if (kind === "quotes") {
    return (
      <div
        className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.1] bg-[#060816] px-5"
        style={{ perspective: "900px" }}
      >
        <div
          className="relative w-full max-w-[260px] rounded-xl border border-[#8e95ff]/35 bg-[#0e122b]/95 p-4 shadow-[0_20px_45px_rgba(0,0,0,0.7)]"
          style={{ transform: "rotateX(10deg) rotateY(8deg)" }}
        >
          <div className="mb-2 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.1em] text-confirmed-ink">
            <span className="inline-flex items-center gap-1">
              <Quote className="h-3 w-3" aria-hidden="true" />
              Exact match
            </span>
            <span className="rounded-full border border-confirmed-border bg-confirmed-bg px-1.5 py-px">
              Verified
            </span>
          </div>
          <p className="text-xs italic leading-relaxed text-white">
            &ldquo;online ordering for our cakes and pastries&rdquo;
          </p>
          <div className="mt-3 h-px w-full bg-gradient-to-r from-[#6e6bff] via-[#6ee7b7] to-transparent" />
          <p className="mt-2 font-mono text-[10px] text-ink-muted">
            Matched verbatim in source text
          </p>
        </div>
      </div>
    );
  }

  if (kind === "editor") {
    return (
      <div
        className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.1] bg-[#060816]"
        style={{ perspective: "900px" }}
      >
        <div className="relative h-32 w-56">
          <div
            className="absolute inset-0 rounded-xl border border-white/[0.08] bg-white/[0.03]"
            style={{ transform: "translate(-14px, 10px) rotate(-6deg)" }}
          />
          <div
            className="absolute inset-0 rounded-xl border border-white/[0.12] bg-[#0d1024]"
            style={{ transform: "translate(10px, 4px) rotate(4deg)" }}
          />
          <div className="relative flex h-full flex-col justify-between rounded-xl border border-[#969cff]/40 bg-[#121636] p-3.5 shadow-[0_20px_40px_rgba(0,0,0,0.7)]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-white">
                Project Brief
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-[#c5c8ff]">
                <PencilLine className="h-2.5 w-2.5" aria-hidden="true" />
                User-edited
              </span>
            </div>
            <div className="space-y-1.5 border-l-2 border-[#6e6bff] pl-2.5">
              <div className="h-1.5 w-full rounded bg-white/40" />
              <div className="h-1.5 w-5/6 rounded bg-white/25" />
              <div className="h-1.5 w-3/4 rounded bg-white/20" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (kind === "checklist") {
    return (
      <div
        className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.1] bg-[#060816] px-5"
        style={{ perspective: "900px" }}
      >
        <div
          className="w-full max-w-[245px] space-y-2"
          style={{ transform: "rotateX(12deg) rotateY(-10deg)" }}
        >
          {[
            { label: "Responsive storefront", checked: true },
            { label: "Order checkout flow", checked: false },
            { label: "Admin order view", checked: false },
          ].map((row) => (
            <div
              key={row.label}
              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs shadow-lg ${
                row.checked
                  ? "border-confirmed-border bg-[#072119]/90 text-confirmed-ink"
                  : "border-white/[0.1] bg-[#0d1024] text-ink-secondary"
              }`}
            >
              <span className="flex items-center gap-2">
                <span
                  className={`inline-flex h-4 w-4 items-center justify-center rounded border ${
                    row.checked
                      ? "border-confirmed-ink bg-confirmed-ink/20"
                      : "border-white/25"
                  }`}
                >
                  {row.checked && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                </span>
                {row.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (kind === "decisions") {
    return (
      <div
        className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.1] bg-[#060816]"
        style={{ perspective: "900px" }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 280 150"
          className="absolute inset-0 h-full w-full"
          fill="none"
        >
          <path
            d="M 55 100 Q 140 25 225 90"
            stroke="rgba(142,149,255,0.5)"
            strokeWidth="1.2"
            className="animate-connector-flow"
          />
          <path
            d="M 140 44 L 140 116"
            stroke="rgba(253,164,175,0.45)"
            strokeWidth="1.2"
            className="animate-connector-flow"
          />
        </svg>
        <div className="relative flex items-center gap-3">
          <div className="rounded-xl border border-missing-border bg-[#260c12]/90 px-3 py-2 text-[11px] font-medium text-missing-ink shadow-xl">
            High
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#a5abff]/50 bg-[#1a1f4a] text-[#d0d3ff] shadow-[0_0_24px_rgba(110,107,255,0.45)]">
            <Scale className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="rounded-xl border border-unclear-border bg-[#241a07]/90 px-3 py-2 text-[11px] font-medium text-unclear-ink shadow-xl">
            Med
          </div>
        </div>
      </div>
    );
  }

  // "questions"
  return (
    <div
      className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.1] bg-[#060816] px-5"
      style={{ perspective: "900px" }}
    >
      <div className="relative w-full max-w-[250px] space-y-2">
        <div
          className="rounded-xl border border-[#969cff]/40 bg-[#14193d] p-3 text-xs text-white shadow-[0_18px_36px_rgba(0,0,0,0.65)]"
          style={{ transform: "rotateX(8deg) translateZ(18px)" }}
        >
          <div className="mb-1.5 flex items-center justify-between text-[10px]">
            <span className="font-semibold text-missing-ink">High priority</span>
            <ClipboardCopy className="h-3 w-3 text-[#b8bbff]" aria-hidden="true" />
          </div>
          Which payment provider should checkout use?
        </div>
        <div
          className="rounded-xl border border-white/[0.1] bg-[#0c0f22]/90 px-3 py-2 text-[11px] text-ink-secondary"
          style={{ transform: "scale(0.95) translateY(-4px)" }}
        >
          Medium · Which year for the May 15 launch?
        </div>
      </div>
    </div>
  );
}
