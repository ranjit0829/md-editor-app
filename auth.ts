import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { recordSignIn } from "./lib/storage";

// Client IDs and secrets are read from AUTH_GITHUB_ID, AUTH_GITHUB_SECRET,
// AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [GitHub, Google],
  session: { strategy: "jwt" },
  pages: { signIn: "/" },
  callbacks: {
    async jwt({ token, account }) {
      // `account` is only present at sign-in. Without a database the default
      // user id is random on every login, so build one from the provider's id.
      if (account) {
        token.uid = `${account.provider}:${account.providerAccountId}`;
        token.provider = account.provider;
        await recordSignIn(token.uid as string);
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.uid as string;
      session.user.provider = token.provider as string;
      return session;
    },
  },
});
