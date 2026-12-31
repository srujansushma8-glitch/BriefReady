"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { getAuthConfigStatus, signIn, signOut } from "@/auth";

function sanitizeCallbackUrl(raw?: string): string {
  if (!raw || typeof raw !== "string") return "/workspace";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return "/workspace";
}

export async function signInWithGoogleAction(formData: FormData) {
  const status = getAuthConfigStatus();
  if (!status.configured) {
    redirect("/login?error=Configuration");
  }

  const callbackUrl = sanitizeCallbackUrl(
    typeof formData.get("callbackUrl") === "string"
      ? String(formData.get("callbackUrl"))
      : "/workspace",
  );

  try {
    await signIn("google", { redirectTo: callbackUrl });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect(`/login?error=${encodeURIComponent(error.type)}`);
    }
    throw error;
  }
}

export async function signOutAction() {
  const status = getAuthConfigStatus();
  if (!status.configured) {
    redirect("/");
  }

  await signOut({ redirectTo: "/" });
}
