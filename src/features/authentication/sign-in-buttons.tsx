import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

import { signInWithProvider } from "./actions";
import { SIGN_IN_PROVIDERS, type SignInProviderId } from "./providers";

// One button per entry in SIGN_IN_PROVIDERS (providers.ts). Adding a provider = one list entry
// + its icon below.

function GoogleIcon() {
  return (
    <span className="flex size-6 items-center justify-center rounded-full bg-white" aria-hidden>
      <svg viewBox="0 0 48 48" className="size-4">
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
    </span>
  );
}

const ICONS: Record<SignInProviderId, ReactNode> = {
  google: <GoogleIcon />,
  facebook: null, // added with the Facebook button in step 1.9
};

export function SignInButtons() {
  return (
    <div className="flex w-full flex-col gap-3">
      {SIGN_IN_PROVIDERS.map((provider) => (
        <form key={provider.id} action={signInWithProvider}>
          <input type="hidden" name="provider" value={provider.id} />
          <Button
            type="submit"
            size="lg"
            variant={provider.primary ? "default" : "outline"}
            className="w-full"
          >
            {ICONS[provider.id]}
            {provider.label}
          </Button>
        </form>
      ))}
    </div>
  );
}
