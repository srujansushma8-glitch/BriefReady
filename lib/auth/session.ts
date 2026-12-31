import "server-only";
import { auth, getAuthConfigStatus, isGoogleAuthConfigured } from "@/auth";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

export { getAuthConfigStatus, isGoogleAuthConfigured };

/**
 * Safely reads the current Auth.js JWT session on the server.
 * Returns `null` when unauthenticated or when Google OAuth environment
 * variables are not yet configured, avoiding runtime/build crashes.
 */
export async function getSafeSessionUser(): Promise<AuthenticatedUser | null> {
  if (!isGoogleAuthConfigured()) {
    return null;
  }

  try {
    const session = await auth();
    if (!session?.user?.email) {
      return null;
    }

    return {
      id: session.user.id ?? session.user.email,
      name: session.user.name?.trim() || session.user.email.split("@")[0],
      email: session.user.email,
      image: session.user.image ?? null,
    };
  } catch {
    return null;
  }
}
