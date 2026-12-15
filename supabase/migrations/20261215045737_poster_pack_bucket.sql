-- A private storage bucket for the paid poster pack PDF. It has no policies, so visitors (signed
-- in or not) can neither list nor download anything in it. Only the server's download route
-- (src/app/api/posters/download/route.ts), using the service role key after Stripe confirms the
-- payment, can make a short-lived link to the file.
--
-- Upload the PDF in the dashboard (Storage → poster-pack) as "Glorious Mistakes poster pack.pdf" (the name src/lib/posters-server.ts expects).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('poster-pack', 'poster-pack', false, 20971520, array['application/pdf'])
on conflict (id) do nothing;
