import { NextResponse, type NextRequest } from "next/server";
import { isDemoMode } from "@/lib/demo";
import { updateSession } from "@/lib/supabase/middleware";

export function proxy(request: NextRequest) {
  if (isDemoMode()) {
    if (
      request.nextUrl.pathname === "/login" ||
      request.nextUrl.pathname.startsWith("/auth/")
    ) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  if (request.nextUrl.pathname === "/setup") {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
