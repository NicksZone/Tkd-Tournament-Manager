-- ============================================================
-- MERGE DUPLICATE PEOPLE  (run AFTER migration_multiweight.sql)
-- The Batumi import created a separate athlete row for each person entered in
-- two divisions. Collapse each set (same name + birthdate) into one athlete that
-- now holds two tournament entries. Repoints matches, entries and points to the
-- canonical (lowest-id) row, then deletes the extras. All-or-nothing.
-- ============================================================
begin;

create temporary table _remap on commit drop as
select a.id as dup_id, c.canonical_id
from public.athletes a
join (
  select first_name, last_name, birthdate, min(id) as canonical_id
  from public.athletes
  group by first_name, last_name, birthdate
  having count(*) > 1
) c
  on a.first_name = c.first_name
 and a.last_name  = c.last_name
 and a.birthdate is not distinct from c.birthdate
where a.id <> c.canonical_id;

-- repoint match slots
update public.matches m set athlete1_id = r.canonical_id from _remap r where m.athlete1_id = r.dup_id;
update public.matches m set athlete2_id = r.canonical_id from _remap r where m.athlete2_id = r.dup_id;
update public.matches m set winner_id   = r.canonical_id from _remap r where m.winner_id   = r.dup_id;

-- repoint tournament entries (canonical ends up with one entry per division)
update public.tournament_athletes ta set athlete_id = r.canonical_id from _remap r where ta.athlete_id = r.dup_id;

-- repoint any per-category points (currently none, but be safe)
update public.athlete_category_points p set athlete_id = r.canonical_id from _remap r where p.athlete_id = r.dup_id;

-- remove the now-orphaned duplicate athlete rows
delete from public.athletes a using _remap r where a.id = r.dup_id;

commit;
