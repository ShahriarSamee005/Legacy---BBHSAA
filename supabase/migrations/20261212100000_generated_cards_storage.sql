-- Step 4.5: the generated-cards bucket (schema.md 8; teckstack.md 7). A cache of rendered card
-- images, {person_id}/{card_version}-story.png and -og.png. Public read (the bucket is public, so
-- files are served by URL without a policy); no app role may write, list or delete: only the
-- server writes, with the secret key, which bypasses RLS. So this bucket gets no policies at all.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('generated-cards', 'generated-cards', true, 10485760, array['image/png'])
on conflict (id) do nothing;
