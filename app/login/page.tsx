import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { LoginExperience } from "@/components/auth/login-experience";
import { Badge } from "@/components/ui/badge";
import { getAuthConfigStatus, getSafeSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Sign In — BriefReady",
  description:
    "Turn unclear client requirements into clear, actionable project briefs.",
};

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  Configuration:
    "Google authentication is not fully configured on this server yet. Check the required environment variables below.",
  AccessDenied:
    "Access was denied during Google sign-in. Please try again with an authorized Google account.",
  OAuthSignin:
    "Could not start the Google sign-in flow. Please try again in a moment.",
  OAuthCallback:
    "We could not complete sign-in with Google. Verify your redirect URI matches /api/auth/callback/google.",
  OAuthCallbackError:
    "Google returned an error while completing sign-in. Please try again.",
  OAuthAccountNotLinked:
    "That email address is already linked with a different sign-in method.",
  Verification: "The sign-in verification link expired or is no longer valid.",
  Default: "Something went wrong while signing in. Please try again.",
};

interface LoginPageProps {
  searchParams: Promise<{
    callbackUrl?: string;
    error?: string;
  }>;
}

async function LoginCardContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const user = await getSafeSessionUser();
  const callbackUrl =
    params.callbackUrl &&
    params.callbackUrl.startsWith("/") &&
    !params.callbackUrl.startsWith("//")
      ? params.callbackUrl
      : "/workspace";

  if (user) {
    redirect(callbackUrl);
  }

  const configStatus = getAuthConfigStatus();
  const errorMessage = params.error
    ? (AUTH_ERROR_MESSAGES[params.error] ?? AUTH_ERROR_MESSAGES.Default)
    : null;

  return (
    <LoginExperience
      callbackUrl={callbackUrl}
      errorMessage={errorMessage}
      configured={configStatus.configured}
      missingVars={configStatus.missingVars}
    />
  );
}

function LoginCardFallback() {
  return (
    <div className="glass-panel w-full max-w-md rounded-[28px] p-6 sm:p-8">
      <div className="animate-pulse space-y-4">
        <div className="h-9 w-36 rounded-lg bg-white/[0.06]" />
        <div className="h-8 w-60 rounded-lg bg-white/[0.06]" />
        <div className="h-10 w-full rounded-lg bg-white/[0.06]" />
        <div className="h-12 w-full rounded-full bg-white/[0.08]" />
        <div className="h-16 w-full rounded-xl bg-white/[0.05]" />
      </div>
    </div>
  );
}

export default function LoginPage(props: LoginPageProps) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-canvas">
      <div
        aria-hidden="true"
        className="hero-canvas-grid ambient-drift pointer-events-none absolute inset-0"
      />
      <div
        aria-hidden="true"
        className="spotlight-beam pointer-events-none absolute -left-[12%] -top-[18%] h-[70%] w-[60%]"
      />

      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-3.5 py-1.5 text-sm font-medium text-ink-secondary backdrop-blur-md transition-colors hover:border-white/[0.22] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to home</span>
        </Link>

        <Badge tone="neutral">
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#8e95ff] shadow-[0_0_6px_#8e95ff]"
            aria-hidden="true"
          />
          Secure OAuth
        </Badge>
      </header>

      <main
        id="main-content"
        className="relative z-10 flex flex-1 items-center justify-center px-4 pb-16 pt-6 sm:px-6"
      >
        <Suspense fallback={<LoginCardFallback />}>
          <LoginCardContent searchParams={props.searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
