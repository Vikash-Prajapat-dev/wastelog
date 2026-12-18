import { compare } from "bcryptjs";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { db } from "@/lib/db";
import { clearFailures, isBlocked, recordFailure } from "@/lib/rate-limit";
import { normalisePhone } from "@/lib/validation";

export class TooManyAttempts extends CredentialsSignin {
  code = "rate_limited";
}

// Compared against when the phone is unknown, so both cases take the same time.
const DUMMY_HASH = "$2b$12$GQ9uGeBSEibPCC0u/r2St.HjUFqtQwXrakWPkqtYgJVHUk3lbWAdK";

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Self-hosted on a LAN address that is not known in advance.
  trustHost: true,
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  pages: { signIn: "/login" },
  logger: {
    // Wrong passwords are expected; do not log each one as a server error.
    error(error) {
      if (!(error instanceof CredentialsSignin)) console.error(error);
    },
  },
  // Cookies ignore ports, so a specific name avoids clashes with other apps on the same host.
  cookies: { sessionToken: { name: "wastelog.session-token" } },
  providers: [
    Credentials({
      credentials: { phone: {}, password: {} },
      async authorize(credentials) {
        const phone = normalisePhone(String(credentials?.phone ?? ""));
        const password = String(credentials?.password ?? "");
        if (!phone || !password) return null;
        if (isBlocked(phone)) throw new TooManyAttempts();

        const user = await db.user.findUnique({ where: { phone } });
        const matches = await compare(password, user?.passwordHash ?? DUMMY_HASH);
        if (!user || !user.active || !matches) {
          recordFailure(phone);
          return null;
        }

        clearFailures(phone);
        return { id: user.id, name: user.name, sessionVersion: user.sessionVersion };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.sv = (user as { sessionVersion: number }).sessionVersion;
      }
      return token;
    },
    session({ session, token }) {
      return { ...session, uid: token.uid as string, sv: token.sv as number };
    },
  },
});
