import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { googleProfile } from "./beta";

export const { auth, handlers, signIn } = NextAuth({
  pages: { signIn: "/signin", error: "/signin" },
  providers: [Google],
  session: { strategy: "jwt" },
  callbacks: {
    signIn({ profile }) {
      return googleProfile.safeParse(profile).success;
    },
    jwt({ token, account, profile }) {
      if (account) {
        const google = googleProfile.parse(profile);
        token.sub = google.sub;
        delete token.email;
      }
      return token;
    },
    session({ session, token }) {
      if (!token.sub) throw new Error("Access denied");
      // Keep profile fields out of session responses.
      return { expires: session.expires, user: { id: token.sub } };
    },
  },
});
