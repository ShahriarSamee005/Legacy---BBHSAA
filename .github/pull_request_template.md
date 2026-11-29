## Step

- **Step:** <!-- e.g. 1.3 Identity schema (plan.md) -->
- **Branch:** <!-- e.g. phase-1/1.3-identity-schema -->

## Spec sections implemented

<!-- e.g. schema.md 4.1, 6, 7 · prd.md 6.5 -->

## What changed

<!-- Short summary. Anything left out of this step's scope and why. -->

## Definition of done

- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test` pass; pgTAP passes for any DB change
- [ ] Supabase types regenerated after migrations
- [ ] RLS: a test proves the wrong user **can't** do it, not just that the right user can
- [ ] Works at **360 px** wide, in **dark and light**
- [ ] No console errors; loading, empty and error states exist
- [ ] Any new component added to `/dev/design`
- [ ] Docs updated if behaviour changed

## How it was tested

<!-- Tests added or run, and the manual check: device / browser, phone width, dark + light. -->

## Docs changed

<!-- List any spec files updated (docs first, then code), or "none". -->
