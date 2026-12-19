import { AudioLines } from "lucide-react";
import { redirect } from "next/navigation";
import { auth, signIn } from "../../server/auth";
import { googleConfigured, hosted } from "../../server/beta";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · Sprechklar" };

export default async function SignIn({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const ready = googleConfigured();
  if (!hosted() || (ready && (await auth())?.user?.id)) redirect("/");
  const { error } = await searchParams;
  return (
    <main className="signin-page grid min-h-[100svh] place-items-center p-5">
      <section>
        <div className="signin-brand flex gap-[.55rem] items-center text-[1.2rem] font-[650] tracking-[-.04em]"><AudioLines aria-hidden /> Sprechklar</div>
        <h1>Practise speaking German.</h1>
        <p>Pick a conversation, speak or type your reply, and get feedback you can revisit.</p>
        <form action={async () => {
          "use server";
          if (hosted() && googleConfigured()) await signIn("google", { redirectTo: "/" });
        }}>
          <button type="submit" disabled={!ready}>
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.14-3.08-.4-4.55H24v9.02h12.94a11.07 11.07 0 0 1-4.8 7.24l7.73 6C44.38 38.08 46.98 31.9 46.98 24.55Z"/>
              <path fill="#FBBC05" d="M10.53 28.59a14.52 14.52 0 0 1 0-9.18l-7.98-6.19a24 24 0 0 0 0 21.56Z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/>
            </svg>
            Sign in with Google
          </button>
        </form>
        {!ready && <p role="status">{process.env.NODE_ENV === "development"
          ? "To enable Google sign-in, set AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET and AUTH_SECRET in .env.local and restart Next.js."
          : "Google sign-in is unavailable. Please contact the site owner."}</p>}
        {ready && error && <p role="alert">We couldn’t sign you in. Please try again.</p>}
        <small>You’ll need your own OpenRouter API key for practice. Your provider may charge for usage. The site owner can see your email, first sign-in and last activity time.</small>
      </section>
    </main>
  );
}
