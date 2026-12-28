# OP-106: download company-payment-qr

**GET `/storage/v1/object/company-payment-qr/{objectPath}`**

[Resource guide index](README.md) · [120-operation catalog](../operations/README.md) · [Authentication](../authentication.md) · [Recovery](../errors-and-retries.md)

## Responsibility

This operation concerns the `company-payment-qr` bucket. Object access, feature metadata and workflow state are separate responsibilities.

## Service boundary

Base: the configured project Storage service. The documented method/path reflects the SDK call; binary encoding, authorization headers and response normalization are SDK responsibilities.

## Access and prerequisites

Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

1. Confirm the intended project, active account/audience and current session.
2. Load current ownership, relationship, membership and resource state required by this feature.
3. Preserve server grants, RLS and Storage policies; a UI control or visible ID is not a permission grant.
4. Use isolated fixtures for testing rather than production customer records.

## Inputs and wire behavior

Authorized object path. info returns object metadata; download returns file content, not an application record.

| Observation | Input / modifier | Value or source expression |
| --- | --- | --- |
| SDK argument | ` download[0] ` | ` form.upi_qr_path ` |

These are expressions observed across the linked call sites, not a universal required-field schema. Some rows describe different callers or conditional branches. Variables/spreads must be resolved in their owning feature; SQL and provider validation can impose additional constraints. Do not combine every listed predicate or body field into an invented request.

## Response expectations

SDK Blob or error; release local object URLs when no longer needed.

A Storage result is not a completed message, task proof, profile change or payment confirmation. Handle expiry, ownership denial, missing objects and partial upload/metadata failures separately.

## Failure and retry handling

- Authentication failure: refresh or reauthenticate through the supported app flow; preserve audience boundaries.
- Permission denial: inspect the intended relationship and current policy. Do not retry using a privileged key in the client.
- Validation/state failure: correct the request or reload the authoritative record; unchanged retries are not a repair.
- Transient read failure: use bounded backoff and a visible retry state. Do not replace unavailable data with fabricated values.
- Partial success: distinguish provider/Storage success from successful application metadata and subsequent workflow transitions.

## Source walkthroughs

### Call site 1

[apps/admin/components/offline-payments.tsx:106](../../../apps/admin/components/offline-payments.tsx#L106)

```ts
getSupabase().storage.from(companyQrBucket).download(form.upi_qr_path)
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `download company-payment-qr`; verify the authorized result.
- Isolation case: repeat using an unrelated account and inspect the expected denial or restricted visibility.
- Lifecycle case: test stale/removed/blocked/unpublished state as applicable to this resource.
- Recovery case: simulate a failed response or reconnect, then reload authoritative state.
- Data handling: verify no secret, private evidence, exact customer location or session material enters public logs.

These are suggested procedures, not a report that live provider/database acceptance has been performed.

## Related contracts

- [Managed-service contract](../supabase-surfaces.md)
- [Response interpretation](../response-contracts.md)
- [Operational acceptance matrix](../../operations/acceptance-matrix.md)

Generated from `catalog.json` and source-observed expressions by `node scripts/generate-resource-guides.mjs`. Edit source/metadata and regenerate; do not hand-edit this generated page.
