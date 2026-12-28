# Operational investigation playbooks

Use these procedures to follow a specific user report across Taskro's customer, worker, admin and provider boundaries. They are investigation instructions, not a record that the environment has passed acceptance.

| Report | Playbook |
| --- | --- |
| Customer says an order was placed but admin cannot find it | [Trace a submitted order](customer-order-investigation.md) |
| Approved work does not appear for a TaskHero | [Investigate worker dispatch](worker-dispatch-investigation.md) |
| UPI transfer, uploaded evidence and release state disagree | [Reconcile manual receipts](finance-receipt-reconciliation.md) |
| Chat history or a private attachment is missing | [Recover chat and media access](chat-and-media-recovery.md) |
| Sign-in, reset redirect or account audience is wrong | [Investigate account recovery](authentication-and-account-recovery.md) |

Before starting, record the environment, source release, affected audience, approximate time and non-sensitive record identifier. Obtain operational evidence through approved private channels. Never post account credentials, completion codes, exact customer locations, private media links or financial screenshots into a public GitHub issue.

Prefer the narrowest read that can establish the state. A fresh query under the intended user's session is more informative than repeatedly pressing a mutation button. Escalate unexpected RLS/grant failures for review instead of broadening permissions during an incident.

After recovery, document the cause, affected scope, action taken, and actual verification. Keep provider configuration and migration compatibility distinct from client UI behavior.
