-- Step 3.6: Realtime for the public match pages (schema.md 9; teckstack.md 6.1).
-- `matches` (score, status) and `match_events` join the supabase_realtime publication, so the
-- match page and the home dashboard hear about goals, cards and status changes within seconds.
-- Realtime checks each change against the subscriber's RLS (schema.md 7: public with the
-- tournament, never a draft's), so nothing private is broadcast. Deletes carry only the primary
-- key (default replica identity), which is all the page needs to know it should refresh. No other
-- table is published: lineups and full-time entries arrive with the refresh a match change starts.

alter publication supabase_realtime add table public.matches, public.match_events;
