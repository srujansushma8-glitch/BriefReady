import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";

export interface AuthConfigStatus {
  configured: boolean;
  missingVars: string[];
  hasGoogleCredentials: boolean;
  hasSecret: boolean;
}

function getGoogleCredentials() {
  const clientId =
    process.env.AUTH_GOOGLE_ID?.trim() ||
    process.env.GOOGLE_CLIENT_ID?.trim() ||
    "";
  const clientSecret =
    process.env.AUTH_GOOGLE_SECRET?.trim() ||
    process.env.GOOGLE_CLIENT_SECRET?.trim() ||
    "";
  return { clientId, clientSecret };
}

function getAuthSecret(): string | undefined {
  const secret =
    process.env.AUTH_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim() ||
    "";
  return secret.length > 0 ? secret : undefined;
}

export function getAuthConfigStatus(): AuthConfigStatus {
  const { clientId, clientSecret } = getGoogleCredentials();
  const secret = getAuthSecret();
  const missingVars: string[] = [];

  if (!clientId) missingVars.push("AUTH_GOOGLE_ID");
  if (!clientSecret) missingVars.push("AUTH_GOOGLE_SECRET");
  if (!secret) missingVars.push("AUTH_SECRET");

  return {
    configured: Boolean(clientId && clientSecret && secret),
    missingVars,
    hasGoogleCredentials: Boolean(clientId && clientSecret),
    hasSecret: Boolean(secret),
  };
}

export function isGoogleAuthConfigured(): boolean {
  return getAuthConfigStatus().configured;
}

const { clientId, clientSecret } = getGoogleCredentials();
const secret = getAuthSecret();

const providers: NextAuthConfig["providers"] =
  clientId && clientSecret
    ? [
        Google({
          clientId,
          clientSecret,
          authorization: {
            params: {
              prompt: "select_account",
              access_type: "online",
              response_type: "code",
            },
          },
        }),
      ]
    : [];

export const authConfig: NextAuthConfig = {
  providers,
  secret,
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async jwt({ token, profile, account }) {
      if (account && profile) {
        token.sub = typeof profile.sub === "string" ? profile.sub : token.sub;
        token.name =
          typeof profile.name === "string" ? profile.name : token.name;
        token.email =
          typeof profile.email === "string" ? profile.email : token.email;
        token.picture =
          typeof profile.picture === "string"
            ? profile.picture
            : token.picture;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        if (typeof token.sub === "string") {
          session.user.id = token.sub;
        }
        if (typeof token.name === "string") {
          session.user.name = token.name;
        }
        if (typeof token.email === "string") {
          session.user.email = token.email;
        }
        if (typeof token.picture === "string") {
          session.user.image = token.picture;
        }
      }
      return session;
    },
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
