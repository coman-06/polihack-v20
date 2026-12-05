-- Run once in Supabase → SQL Editor (Sat Dec 5) before the WhatsApp code is used:
-- consent for WhatsApp updates on customers, and delivery state on the outbox.
-- schema.sql has the same columns for fresh setups. The app still works without
-- them: WhatsApp then stays off.
alter table customers
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists terms_version text,
  add column if not exists whatsapp_state text not null default 'off'
    check (whatsapp_state in ('off', 'pending', 'confirmed', 'opted_out')),
  add column if not exists whatsapp_consent_at timestamptz,
  add column if not exists whatsapp_consent_version text,
  add column if not exists whatsapp_confirmed_at timestamptz,
  add column if not exists whatsapp_opted_out_at timestamptz;

-- status: 'queued' (not delivered yet; may still be withdrawn), 'sending' (claimed by
-- the WhatsApp sweep), 'sent'. whatsapp_state: 'sent', 'failed' or 'skipped'.
alter table messages_outbox
  add column if not exists whatsapp_state text,
  add column if not exists whatsapp_message_id text,
  add column if not exists whatsapp_sent_at timestamptz;
