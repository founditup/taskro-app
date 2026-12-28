# TaskHero work guide

## Set up your work account

TaskHero is a separate Expo app in `apps/taskhero`, sharing implementation with Get Help's codebase. Sign in with an active `hero` account, complete your profile, set availability, and save a work base and service distances. A customer login cannot be used as a TaskHero login.

KYC is optional in the current workflows. Uploading identity evidence does not verify identity automatically; human review and a verification badge are separate from eligibility to work. Older instructions requiring approved KYC to go online are superseded.

## Find and claim work

Approved, dispatchable requests can appear in task lists. The approval notification is broadcast to active TaskHero accounts; a notification does not reserve a task or guarantee a nearby location. The nearby screen uses saved work-base/current-GPS distance filtering and checks a limited set of recent requests.

Go online and allow fresh foreground GPS before claiming. Inspect all stops, requirements, price, and timing first. The server checks active/online status, current coordinates, task availability, expiry, assignment, approval, and manual-payment dispatch prerequisites. For approval-required work, the current claim RPC bypasses the legacy service-radius and maximum-distance restrictions; nearby filtering is not a universal server distance guarantee. Another TaskHero can claim first: refresh after any conflict.

## Perform and complete the task

Use task detail controls to record progress. Task chat is scoped to the assignment. Optional live location sharing runs while the task screen is open and stops when you leave or stop sharing. Saved work notes are separate from the customer brief; refresh after a stale note-version error before saving again.

Complete required checklist items and upload the required proof types. Submitting proof moves the task to `awaiting_confirmation`. Ask the customer to inspect the work and generate their six-digit completion code. Enter that code in your task screen; only successful server verification marks the task completed. Codes expire after ten minutes, replacement is rate limited, and five failed guesses lock entry for fifteen minutes. Do not guess repeatedly. Completion does not record a payment or release a payout.

Wallet and earnings screens show recorded data, not guaranteed bank settlement. Direct customer connections must be accepted before messaging or calling. Calls use direct WebRTC without TURN; some networks cannot connect.

## Source reference

See `apps/mobile/src/features/hero/screens/LiveTasks.tsx`, `features/hero/work-notes`, `data/completion.ts`, and migrations `20261222000000_admin_approval_broadcast.sql`, `20261225194856_approval_manual_upi.sql`, and `20261226010000_task_completion_otp.sql`.
