# Advocate Office PRO Free — independent public web workspace

The Render static site serves `/office.html`, `/office.css`, and the bundled `/office.js`. The original ChatGPT office stays separate; no legacy records are migrated or linked automatically. Only the Supabase **publishable** key is included in the browser bundle; no admin/service-role key or provider credentials belong in this repository.

## Build
From web-source: `npm ci && npm run test && npm run build`. The build creates `public/office.js`; copy the generated bundle to the root repository's public/ directory with the HTML/CSS. The checked-in bundle permits Render's existing no-build static deployment. 

## Database
`schema.sql` is the applied DDL for the dedicated `aop_free_*` tables. Authenticated users can only read/write their own legal records, and verified email and suspension status are checked by database policies. An administrator can see account profile metadata and grant/revoke suspension, not customer legal records. The private admin membership table is never exposed through the Data API.

Before enabling a real public signup campaign:
1. Supabase Authentication > URL Configuration: allow https://advocate-office-pro-free-info.onrender.com/office.html as a redirect URL. Preserve existing project Site URL and existing redirect entries used by other apps.
2. Enable email/password and email confirmation; configure a trusted custom SMTP sender in Auth settings, configure provider DNS, rate limits and appropriate CAPTCHA/abuse protection. Do not disable email confirmation to work around SMTP.
3. Verify a signup (confirmation link), login, logout and forgot-password/restore flow from two test users. Keep all credential values in the authentication provider, never in source code.
4. Only after verifying the operator's account ownership, assign the exact Auth user UUID to `aop_free_private.admins` using owner-authorized SQL. Do not grant admin on client metadata or a self-claimed email.
5. Complete a privacy/security review before real confidential client records are used. Keep test ads only.
