# Roles and permissions

Application personas (customer, TaskHero, admin, system/service) are distinct from admin roles. Resource authorization always checks tenant/account, task membership, task state, and ownership in addition to role permissions.

| Admin role | Intended scope | Explicit exclusions |
|---|---|---|
| Super Admin | Full configuration and emergency control | Still audited; no shared accounts |
| Operations | Tasks, dispatch, Heroes, customers, categories, notices | No refunds, payouts, wallet adjustment, KYC decisions |
| Finance | Payment read/refund, payouts, wallet adjustments, finance audit | No KYC, dispatch, user suspension |
| Support | Tickets, task/user/payment read, dispute handling | No payouts, pricing, KYC |
| KYC | Hero identity documents and decisions | No task operations or finance |
| Analytics | Aggregated/read-only reports | No raw KYC/proof or mutations |

`permissions.ts` is the baseline matrix. Production authorization should add resource conditions and separation of duties: refund/earnings adjustments over thresholds require maker-checker approval; Super Admin and Finance use phishing-resistant MFA; support views redact documents, exact location, and payment data; temporary elevation expires; permission changes revoke sessions and emit alerts.

Customer and Hero access is task-scoped. Chat, proof, live location, phone relay, and receipts are available only to participants for applicable states and retention windows. A blocked pair cannot be rematched. Safety staff access must be break-glass, reasoned, time-limited, and audited.

Requirements: REF-28, REF-54–58, REF-78–79, REF-83.
