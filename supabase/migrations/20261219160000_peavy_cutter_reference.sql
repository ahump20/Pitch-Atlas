-- Credit MLB Network and link to its original Jake Peavy cutter lesson.
-- Preserve any existing moderation decision on replay.
insert into public.external_sources
  (id, platform, name, handle, canonical_url, trust_lane, ingest_method, auto_publish, active)
values
  ('mlb-network-tiktok', 'tiktok', 'MLB Network', '@mlbnetwork', 'https://www.tiktok.com/@mlbnetwork',
   'trusted-mind', 'editorial', false, true)
on conflict (id) do nothing;

insert into public.external_content_items
  (source_id, platform, external_id, canonical_url, title, lede,
   published_at, retrieved_at, pitch_slugs, craftsman_slugs, families, topics,
   trust_lane, moderation_state, availability, embed_mode, featured)
values
  ('mlb-network-tiktok', 'tiktok', '7241251017742929198', 'https://www.tiktok.com/@mlbnetwork/video/7241251017742929198',
   'Jake Peavy demonstrates the cutter', 'Peavy shows how he throws the cutter in this MLB Network teaching clip.',
   '2023-06-05', '2026-12-19', array['cutter'], array[]::text[], array['fastball'], array['teaching'],
   'trusted-mind', 'published', 'available', 'outbound-only', false)
on conflict (platform, external_id) do nothing;
