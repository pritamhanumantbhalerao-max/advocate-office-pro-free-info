# Fee payment confirmations

The function is disabled by default. It validates a Supabase Auth user JWT on every request and serves one expressly authorized pilot owner only. Do not advertise automatic delivery to every public user until separately approved per-office sender accounts and billing are designed.

Configure secrets in the project's Edge Function secrets UI, not in source or browser storage:
- AOP_FEE_OWNER_ID: approved pilot user's Auth UUID
- AOP_FEE_WA_TOKEN, AOP_FEE_WA_PHONE_ID, AOP_FEE_WA_GRAPH_VERSION, AOP_FEE_WA_TEMPLATE, AOP_FEE_WA_LANGUAGE: approved Meta Cloud API sender and utility template configuration.
- AOP_FEE_MSG91_KEY, AOP_FEE_MSG91_FLOW_ID: MSG91 account auth key and registered DLT/service template flow.
- AOP_FEE_MESSAGING_ENABLED: set true only after approved templates, sender configuration, explicit spending approval, and a consented test recipient are ready. Leave false otherwise.

Proposed WhatsApp utility template body (4 positional text parameters, approved sender identity supplied by WhatsApp): Fee payment confirmation. Invoice {{1}}: INR {{2}} received. Total received INR {{3}}. Balance INR {{4}}. Thank you.
Proposed SMS service template flow (match the DLT-approved registered sender and template exactly): Fee payment received for invoice VAR1: INR VAR2. Balance INR VAR3. Thank you. Use flow variables VAR1, VAR2, VAR3, with registered sender; configure provider template before activation.
No client case details are transmitted. Client consent and current valid Indian phone must be captured on the invoice. In Settings choose manual, WhatsApp, SMS, both or off. The dispatcher reads only the authenticated owner's current saved receipt event and verifies consistency. No historical bulk sends. A single claim per event/channel prevents duplicates; limits are 50 attempts total, 20 per allowed owner and six per invoice over a rolling 24-hour period. Provider acceptance is not proof of delivery; unknown outcomes are not retried automatically. Do not replay unknown outcomes without verifying provider delivery reports. Manual WhatsApp/PDF sharing remains available. The current Android wrapper cannot open SMS intents, so manual SMS offers copy-for-SMS; server SMS does not depend on the wrapper.

No provider credentials or real recipients are included in this deployment. The current website integration activates after payment save is confirmed. Provider setup and a consented end-to-end paid delivery test are still required.
