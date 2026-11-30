// Turns any sign-in failure into what the user should see (appflow.md 13c table).
// Works for every provider: Supabase reports provider problems as `error` / `error_description`
// query params on the callback, or as an error from exchanging the code.

export type SignInFailure =
  /** The provider gave no email (some Facebook accounts) → "please continue with Google". */
  | "no_email"
  /** Anything else → "Sign-in didn't work. Please try again." */
  | "signin";

/**
 * Supabase Auth's message when a provider returns no email is
 * "Error getting user email from external provider"; other servers word it differently,
 * so match on meaning: an error that's about the email being missing or unavailable.
 */
export function classifySignInError(...parts: Array<string | null | undefined>): SignInFailure {
  const text = parts.filter(Boolean).join(" ").toLowerCase();
  if (!text) return "signin";
  const aboutEmail = /\be-?mail\b/.test(text);
  const missing =
    /(getting|missing|no |not (provided|available|returned|shared)|without|required|unverified|not verified)/.test(
      text,
    );
  return aboutEmail && missing ? "no_email" : "signin";
}

/** Where to send the user after a failure. */
export function failureRedirect(failure: SignInFailure): string {
  return failure === "no_email" ? "/login?blocked=no_email" : "/login?error=signin";
}

/**
 * Only same-site paths are allowed after sign-in ("/players/1", not "//evil.com" or "https://…").
 */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/";
  }
  return value;
}
