import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { googleProfile } from "./beta";
import { isOwner, registerAccount } from "./accounts";
import { usingDatabase } from "./db/client";

declare module "next-auth" {
  interface Session {
    owner: boolean;
  }
}

export const { auth, handlers, signIn } = NextAuth({
  pages: { signIn: "/signin", error: "/signin" },
  providers: [Google],
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ profile }) {
      const result = googleProfile.safeParse(profile);
      if (!result.success) return false;
      const { sub, email } = result.data;
      await usingDatabase(db => registerAccount(db, sub, email));
      return true;
    },
    jwt({ token, account, profile }) {
      if (account) {
        const google = googleProfile.parse(profile);
        token.sub = google.sub;
        token.email = google.email;
        token.verified = google.email_verified === true;
      }
      // Older cookies lack the account information needed for registration.
      return token.email ? token : null;
    },
    session({ session, token }) {
      if (!token.sub) throw new Error("Access denied");
      return { expires: session.expires, user: { id: token.sub, name: token.name, email: token.email }, owner: isOwner(token.email, token.verified) };
    },
  },
});
