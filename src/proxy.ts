import { NextResponse, type NextRequest } from "next/server";
import { hosted, googleConfigured } from "./server/beta";
import { auth } from "./server/auth";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (!hosted() || path === "/icon.svg" || path === "/signin" || path.startsWith("/api/auth/")) return NextResponse.next();
  if (request.method !== "GET" && request.method !== "HEAD" &&
      request.headers.get("origin") !== request.nextUrl.origin) {
    return new Response(null, { status: 403 });
  }
  const user = googleConfigured() ? (await auth())?.user : undefined;
  if (!user?.id) {
    if (path.startsWith("/api/")) return NextResponse.json({
      code: "LOGIN_REQUIRED", message: "Sign in again to continue.",
    }, { status: 401 });
    return NextResponse.redirect(new URL("/signin", request.url), 303);
  }
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|_vercel/|favicon.ico).*)"] };
