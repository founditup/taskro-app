# Booking module

The customer journey lives in `apps/mobile/app` and `apps/mobile/src/features/customer`. Draft handling, helper requirements, scheduling, media selection, price conversation, and final review have separate implementation modules. Preserve a clear review step before submission instead of treating a category tap as a placed order.

## Input responsibilities

Capture a meaningful task title and description, service category, required helper/vehicle capabilities, ordered resolved stops, and selected timing. Optional voice/media should complement a readable and reviewable brief. A visible address label alone is not sufficient: selected suggestions must resolve to valid coordinates. Validate attachments before upload and retain clear recovery when a file or request fails.

## Submission responsibilities

`apps/mobile/src/lib/taskService.ts` and the current RPC contracts define the data boundary. Keep the submitted task identifier and read back its state. Draft/demo state, operational approval, customer price acceptance, and worker assignment are different milestones; do not show a generic success screen that implies all have occurred.

Review concurrency and payment prerequisites when changing submission behavior. Pair customer tests with the admin approval view and the worker dispatch view, using separate identities in a test environment. Refer to the [booking sequence](../design/booking-sequence.md) for the cross-workspace handoff.
