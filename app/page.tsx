import { BriefWorkspace } from "@/components/brief-ready/brief-workspace";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export default function HomePage() {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <SiteHeader />

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-8"
      >
        <section className="mb-8 max-w-2xl sm:mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-accent">
            Pre-kickoff clarity
          </p>
          <h1 className="mt-2 font-serif text-3xl font-medium leading-[1.15] tracking-[-0.025em] text-ink sm:text-[2.65rem]">
            Turn vague client requests into evidence-backed briefs.
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-secondary sm:text-base">
            Separate what the client confirmed from what remains unclear or
            missing—backed by their original quotes, editable scope notes, and
            prioritised follow-up questions before you write a line of code.
          </p>
        </section>

        <BriefWorkspace />
      </main>

      <SiteFooter />
    </div>
  );
}
