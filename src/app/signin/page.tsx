import { AudioLines, ArrowRight } from "lucide-react";
import { redirect } from "next/navigation";
import { auth, signIn } from "../../server/auth";
import { googleConfigured, hosted } from "../../server/beta";
import styles from "./signin.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · Sprechklar" };

export default async function SignIn({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const ready = googleConfigured();
  if (!hosted() || (ready && (await auth())?.user?.id)) redirect("/");
  const { error } = await searchParams;
  return (
    <main className={styles.page}>
      <section>
        <div className={styles.brand}><AudioLines aria-hidden /> Sprechklar</div>
        <h1>Practise speaking German.</h1>
        <p>Pick a conversation, speak or type your reply, and get feedback you can revisit.</p>
        <form action={async () => {
          "use server";
          if (hosted() && googleConfigured()) await signIn("google", { redirectTo: "/" });
        }}>
          <button type="submit" disabled={!ready}>Continue with Google <ArrowRight size={18} /></button>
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
