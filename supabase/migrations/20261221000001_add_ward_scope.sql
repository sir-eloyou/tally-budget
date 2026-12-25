-- Multi-ward scoping: give allocations and activities an explicit ward_id
-- instead of inferring the ward from the creating/updating user.

alter table public.allocations
  add column if not exists ward_id uuid references public.wards(id) on delete cascade;

alter table public.activities
  add column if not exists ward_id uuid references public.wards(id) on delete cascade;

-- Backfill from the user who owns the row (best effort).
update public.allocations a
set ward_id = u.ward_id
from public.users u
where a.ward_id is null
  and a.updated_by is not null
  and u.id = a.updated_by;

update public.activities a
set ward_id = u.ward_id
from public.users u
where a.ward_id is null
  and a.created_by is not null
  and u.id::text = a.created_by::text;

-- Any orphan rows (no resolvable ward) are assigned to the first ward so the
-- column can be made NOT NULL; adjust manually if that is wrong.
update public.allocations set ward_id = (select id from public.wards order by created_at limit 1)
where ward_id is null and exists (select 1 from public.wards);

update public.activities set ward_id = (select id from public.wards order by created_at limit 1)
where ward_id is null and exists (select 1 from public.wards);

alter table public.allocations alter column ward_id set not null;
alter table public.activities alter column ward_id set not null;

-- Replace the global uniqueness on (year, organization) with a per-ward one.
alter table public.allocations drop constraint if exists allocations_year_organization_key;
alter table public.allocations
  add constraint allocations_ward_year_organization_key unique (ward_id, year, organization);

create index if not exists allocations_ward_id_idx on public.allocations (ward_id);
create index if not exists activities_ward_id_idx on public.activities (ward_id);
