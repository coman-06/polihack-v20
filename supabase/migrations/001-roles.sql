-- Run once in Supabase → SQL Editor (Fri Dec 4): the roles changed from
-- "advisor" to customer / mechanic / lead mechanic, so the activity log must
-- accept the new actors. schema.sql already has this for fresh setups.
alter table activity_log drop constraint if exists activity_log_actor_check;
alter table activity_log add constraint activity_log_actor_check
  check (actor in ('agent', 'lead', 'mechanic', 'customer', 'system'));
