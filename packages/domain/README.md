# @taskro/domain

Framework-agnostic canonical contracts shared by customer, TaskHero, admin, API, and worker processes. Money is always integer minor units; timestamps are offset-aware ISO 8601; state mutation uses optimistic versioning and idempotency keys.

Import only from the package root. Validate all untrusted boundaries with exported Zod schemas. Persist every accepted transition as an immutable `TaskEvent`; never set task status directly.
