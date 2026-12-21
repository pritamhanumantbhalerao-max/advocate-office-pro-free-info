# Daily Android reminders

The deployed Edge Function uses verify_jwt=false because it authenticates browser enrollment using Supabase Auth getUser() and authenticated session checks, and separately authenticates the Android reminder count/revoke actions using a high-entropy, hashed, account/session-scoped device token. No client receives the service-role key. The associated table intentionally has RLS enabled with no client policies and no anon/authenticated privileges. Daily counts use saved office records and IST; they do not fetch eCourts. Android schedules an inexact 7 AM alarm and only requests aggregate counts, not client records. Tokens are revoked on device disable or auth session deletion; expiry is capped at 30 days.

Run node tests/reminder-counts-test.mjs for the synthetic count test (Node 22+ with type stripping).
