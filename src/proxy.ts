import type { NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

// Runs before every page request (teckstack.md 9 "Session check").
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except Next's static files, image optimisation, brand assets, other files with an
    // extension (images, fonts, robots.txt, …), the Sentry tunnel and the keep-alive cron, which
    // need no session (step 5.7).
    "/((?!_next/static|_next/image|brand/|favicon.ico|monitoring|api/keep-alive|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
