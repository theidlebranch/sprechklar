import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "../../server/auth";
import { googleConfigured, hosted } from "../../server/beta";
import { Landing } from "./landing";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sprechklar · German speaking practice" };

async function startPractice() {
  "use server";
  if (!hosted()) redirect("/");
  if (!googleConfigured()) redirect("/signin?error=Configuration");
  await signIn("google", { redirectTo: "/" });
}

export default async function SignIn({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const local = !hosted();
  const ready = googleConfigured();
  if (!local && ready && (await auth())?.user?.id) redirect("/");
  const { error } = await searchParams;
  return (
    <Landing>
      {local ? <Link href="/" prefetch={false}>Start practising <ArrowRight /></Link> :
        <form action={startPractice}>
          <button type="submit" disabled={!ready}>Start practising <ArrowRight /></button>
          {!ready ? <small role="status">Google sign-in is unavailable. Please contact the site owner.</small> :
            error ? <small role="alert">Google sign-in failed. Please try again.</small> :
            <details>
              <summary>Google sign-in · OpenRouter key required</summary>
              Your provider may charge for usage. The site owner can see your email, first sign-in and last activity time.
            </details>}
        </form>}
    </Landing>
  );
}
