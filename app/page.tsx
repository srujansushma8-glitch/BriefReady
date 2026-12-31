import { Suspense } from "react";
import {
  DesktopHeaderActions,
  DesktopHeaderActionsFallback,
  MobileHeaderActions,
  MobileHeaderActionsFallback,
} from "@/components/landing/auth-header-actions";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingHeader } from "@/components/landing/landing-header";
import { ScrollExperience } from "@/components/landing/scroll-experience";
import { WorkspacePreviewSection } from "@/components/landing/workspace-preview-section";

export default function LandingPage() {
  return (
    <div className="relative flex min-h-full flex-1 flex-col bg-canvas text-ink">
      <LandingHeader
        desktopActions={
          <Suspense fallback={<DesktopHeaderActionsFallback />}>
            <DesktopHeaderActions />
          </Suspense>
        }
        mobileActions={
          <Suspense fallback={<MobileHeaderActionsFallback />}>
            <MobileHeaderActions />
          </Suspense>
        }
      />

      <main id="main-content" className="relative flex-1 overflow-x-clip">
        <ScrollExperience
          workspacePreviewSlot={<WorkspacePreviewSection />}
        />
      </main>

      <LandingFooter />
    </div>
  );
}
