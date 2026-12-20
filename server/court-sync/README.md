# Court refresh: trial-only staging

This is an inactive, server-only adapter and pure scheduling policy. Do not
deploy it in a static web root or bundle it into the Android app. All tests
use mock responses and incur no charges.

Run: node server/court-sync/provider.test.mjs

Provider: eCourtsIndia Partner API, an independent provider (not the official
court portal). Use only an authorized trial account, no recharge or payment
method, and verify the provider's current limits and terms before activation.

Required before any live requests:
- Securely configure the API token as a server secret, never in public JS.
- Authenticate the owner and obtain opt-in for explicitly selected CNRs.
- Install a durable atomic global lifetime credit ledger, maximum 20000 paise
  or the verified remaining free credits if lower. Reserve before each
  request, count failed/ambiguous requests conservatively, and stop on
  exhaustion, price change, or unverified status. Never recharge.
- Enforce a global maximum of 20 opted-in trial cases and 5 refresh attempts
  daily. The local selector merely prioritizes candidates; it does not enforce
  these limits across worker invocations. Use Asia/Kolkata dates.
- Run a secure scheduled worker, deduplicate in-flight requests, record the
  provider's request/completion timestamps, and use optimistic revision
  checks when merging only allowlisted court fields into practice_state.
- Review actual response schemas and billing on a consenting owner's single
  case before enabling recurring trial requests. Do not export private notes,
  client records, or private case lists; send only its selected CNR.
- Show sync success/failure, source, last checked time and manual verification
  reminder. Court records remain the final source of truth. Do not hide
  errors or overwrite newer manual edits.

No live integration, scheduled job, credentials, or database migration has
been installed by this staging commit.
