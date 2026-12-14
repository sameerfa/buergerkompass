-- bv-hh lists old papers without a date as "01 Dec 0060" (read as 1960). They showed up as new.
-- Re-fetchable copies of a public feed; the reader now skips them.
DELETE FROM "decisions"."papers" WHERE "published_at" < '2000-01-01';
