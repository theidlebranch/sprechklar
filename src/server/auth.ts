import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { googleProfile, invited } from "./beta";

export const { auth, handlers } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt" },
  callbacks: {
    signIn({ profile }) {
      const result = googleProfile.safeParse(profile);
      return result.success && invited(result.data.email);
    },
    jwt({ token, account, profile }) {
      if (account) {
        const google = googleProfile.parse(profile);
        token.sub = google.sub;
        token.email = google.email;
      }
      return token;
    },
    session({ session, token }) {
      if (!token.sub || !invited(token.email)) throw new Error("Access denied");
      // Keep profile fields and the invitation address out of session responses.
      return { expires: session.expires, user: { id: token.sub } };
    },
  },
});
