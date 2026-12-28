# Product screen inventory and traceability

`REF-n` maps directly to numbered section `n` in the supplied “Basic requirments for taskro…” text. The text is reference input; this inventory normalizes it into product surfaces. “Later” means architecture/data support now, UI behind a flag.

## Customer app

| Surface | Core content/actions | Trace | Phase |
|---|---|---|---|
| Splash/update/maintenance | logo, loading, version/force-update state | REF-3 | Launch |
| Authentication/onboarding/profile | Google/email/mobile/OTP, profile, consent, language, addresses, emergency contact | REF-4 | Launch |
| Home | four categories, create, active task, history, offers, help | REF-5–6, REF-86 | Launch |
| Dynamic task composer | category fields, stops, schedule, media, budget, urgency | REF-7–10 | Launch |
| Price and booking review | itemized estimate, instant/custom quote, authorization | REF-11–13, REF-19–20 | Launch/flag quotes |
| Hero selection/quote comparison | identity, reputation, skills, ETA, quote | REF-12–13 | Launch/flag |
| Active task/tracking | status, map, ETA, call/chat, SOS, cancellation | REF-14–16, REF-28 | Launch |
| Chat | text/media/location/voice/quick/system messages, report | REF-16 | Launch; voice later |
| Proof and completion | proof viewer, approve, issue, auto-complete disclosure | REF-17–18 | Launch |
| Cancellation/refund | fee, Hero compensation, refund preview and outcome | REF-21 | Launch |
| My tasks/detail | active/upcoming/history, timeline, receipt, proof, chat, rating, rebook | REF-22–23 | Launch |
| Favorites/ratings/tips | favorites, bilateral ratings, review, tip | REF-24–26 | Launch/favorites later |
| Wallet/offers/referrals/loyalty | cash vs promo credits, coupons, referrals, points | REF-19, REF-62–63, REF-75 | Flagged |
| Help/ticket/safety | taxonomy, attachment, ticket state, report/block/SOS/share | REF-27–28, REF-78 | Launch |
| Recurring task | cadence, template, next run controls | REF-70 | Later |
| Business workspace | team, approvals, limits, invoices, locations | REF-71–72 | Later |
| Subscription | plan and entitlement management | REF-76 | Later |

## TaskHero app

| Surface | Core content/actions | Trace | Phase |
|---|---|---|---|
| Registration/KYC/skills | profile, documents, bank/vehicle, category skills | REF-30–31 | Launch |
| Work home/availability | online toggle, radius/hours/categories, earnings KPIs | REF-32–33, REF-87 | Launch |
| Task feed/detail/quote | ranked opportunities, earnings, customer rating, accept/decline/bid | REF-34–36 | Launch/flag bids |
| Navigation/arrival/start | route, ETA, GPS arrival, start proof | REF-37–39 | Launch |
| Execution | checklist, waiting timer, expenses/receipt, offline queue | REF-40–43, REF-81 | Launch |
| Proof/completion | upload required evidence and submit | REF-43 | Launch |
| Earnings/wallet/payout | breakdown, pending/available, withdrawal/history/errors | REF-44–45 | Launch |
| Incentives/achievements | progress, bonus terms, badges | REF-46–47 | Flagged |
| Public/editable profile/ratings | verification, skills, reviews, availability | REF-48–49 | Launch |
| Support/safety | active/payment/customer/KYC/withdrawal help, SOS | REF-50, REF-78 | Launch |

## Admin panel

| Surface | Core content/actions | Trace | Phase |
|---|---|---|---|
| Overview and live operations | funnel/finance KPIs, map, active entities | REF-52–53 | Launch |
| Task console/manual dispatch | filters, timeline, assign/reassign/cancel/adjust/contact | REF-54–55 | Launch |
| Customer/Hero/KYC | profiles, risk, actions, document review | REF-56–58 | Launch |
| Category/proof configuration | categories, skills, regions, documents/proof | REF-59 | Launch |
| Pricing/commission | effective-dated rules, simulation, approvals | REF-60–61 | Launch |
| Growth configuration | coupons, referrals, incentives, broadcasts | REF-46, REF-62–64 | Flagged |
| Support/disputes/safety | queues, evidence, resolution, emergency operations | REF-27–28, REF-50, REF-78 | Launch |
| Payments/wallet/payout/reconciliation | intents, refunds, adjustments, settlement exceptions | REF-19–21, REF-44–45, REF-61 | Launch |
| Analytics/unit economics | funnels, marketplace health, margin | REF-66–68 | Launch |
| Risk console/audit/access | flags, case actions, audit trail, role administration | REF-79–80, REF-83 | Launch |
| B2B/subscription/AI config | feature configuration and human review | REF-69, REF-71–77 | Later |
