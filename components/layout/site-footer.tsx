export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-canvas">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <p>
          <span className="font-serif text-sm font-medium text-ink">
            BriefReady
          </span>{" "}
          — Turn vague client requests into evidence-backed project briefs.
        </p>
        <p className="font-mono text-[11px] tracking-tight text-ink-muted">
          Schema-validated with Zod · Gemini API ready
        </p>
      </div>
    </footer>
  );
}
