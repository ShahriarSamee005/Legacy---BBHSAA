"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { startTransition, useOptimistic } from "react";

import { filterHref } from "@/lib/utilities/filter-href";

/**
 * A filter kept in the URL, with instant feedback (design.md 11.5 "Filters"; Next 16 guide
 * "Interactive apps", step 3): `change` shows the new value on the same frame and sets `pending`
 * until the server sends the filtered page. Put `data-pending={pending || undefined}` on the
 * control so the results can dim with `group-has-data-pending:opacity-50`.
 */
export function useUrlFilter(name: string, value: string | null) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [optimisticValue, setOptimisticValue] = useOptimistic(value);
  const [pending, setPending] = useOptimistic(false);

  function change(next: string | null) {
    startTransition(() => {
      setOptimisticValue(next);
      setPending(true);
      router.push(filterHref(pathname, searchParams.toString(), name, next), { scroll: false });
    });
  }

  return { value: optimisticValue, pending, change };
}
