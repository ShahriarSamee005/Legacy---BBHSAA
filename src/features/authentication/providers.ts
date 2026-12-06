// THE list of sign-in providers (teckstack.md 9 "Providers in one place").
// The login page draws one button per entry, in this order; the sign-in action refuses anything
// not listed. Facebook was added in step 1.9 (design.md 11.2: Google first, then Facebook).

export type SignInProviderId = "google" | "facebook";

export type SignInProvider = {
  id: SignInProviderId;
  /** Button text (design.md 11.2). */
  label: string;
  /** The first, main button is drawn in the primary style. */
  primary: boolean;
  /**
   * Extra parameters for the provider's sign-in page (teckstack.md 9). Google: always show the
   * account chooser, so a shared phone can switch accounts (step 2.9).
   */
  queryParams?: Readonly<Record<string, string>>;
};

export const SIGN_IN_PROVIDERS: readonly SignInProvider[] = [
  {
    id: "google",
    label: "Continue with Google",
    primary: true,
    queryParams: { prompt: "select_account" },
  },
  { id: "facebook", label: "Continue with Facebook", primary: false },
];

/** The provider with this id if it's enabled, else null (never trust form input). */
export function findProvider(id: unknown): SignInProvider | null {
  return SIGN_IN_PROVIDERS.find((provider) => provider.id === id) ?? null;
}
