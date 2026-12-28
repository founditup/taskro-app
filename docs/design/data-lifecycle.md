# Data lifecycle and media

A task moves through several distinct data lifecycles: customer brief, ordered stops, pricing history, operational review, assignment, work evidence, conversation, and completion. Preserve these distinctions in storage and UI.

| Data | Lifecycle concern |
| --- | --- |
| Customer brief and stops | Keep original intent and stop order; validate resolved coordinates |
| Pricing history | Preserve accepted/current offer context and version conflicts |
| TaskHero work notes | Separate from customer-authored brief; use note version checks |
| Completion code | Customer generates after review; expiry, rate limits, and lockout apply |
| Task/chat/proof media | Private bucket policies, metadata ownership, signed URL expiry |
| KYC evidence | Optional submission with restricted human review access |
| Receiving QR and finance receipt | Different purposes and reader permissions |
| Notifications and email jobs | Events can be retried; they do not own task state |

An object upload can succeed while the metadata insert fails. Handle partial failures without claiming a message or proof was delivered. Conversely, expired signed URLs do not necessarily mean the object is missing: reload authorized access first.

Retention and deletion rules require explicit operational policy for precise locations, messages, identity evidence, and financial records. Do not invent a retention period in the frontend. Backups and restore procedures must be validated independently, and customer exports or private operational reports must never be committed to this public repository.
