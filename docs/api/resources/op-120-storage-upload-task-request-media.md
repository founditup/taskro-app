# OP-120: upload task-request-media

**POST `/storage/v1/object/task-request-media/{objectPath}`**

[Resource guide index](README.md) · [120-operation catalog](../operations/README.md) · [Authentication](../authentication.md) · [Recovery](../errors-and-retries.md)

## Responsibility

This operation concerns the `task-request-media` bucket. Object access, feature metadata and workflow state are separate responsibilities.

## Service boundary

Base: the configured project Storage service. The documented method/path reflects the SDK call; binary encoding, authorization headers and response normalization are SDK responsibilities.

## Access and prerequisites

Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

1. Confirm the intended project, active account/audience and current session.
2. Load current ownership, relationship, membership and resource state required by this feature.
3. Preserve server grants, RLS and Storage policies; a UI control or visible ID is not a permission grant.
4. Use isolated fixtures for testing rather than production customer records.

## Inputs and wire behavior

Authorized object path, validated nonempty binary file, MIME type and upload options. Follow exact feature limits and owner/path structure.

| Observation | Input / modifier | Value or source expression |
| --- | --- | --- |
| SDK argument | ` upload[0] ` | ` path ` |
| SDK argument | ` upload[1] ` | ` bytes ` |
| SDK argument | ` upload[2] ` | ` { contentType: media.mimeType, upsert: false } ` |

These are expressions observed across the linked call sites, not a universal required-field schema. Some rows describe different callers or conditional branches. Variables/spreads must be resolved in their owning feature; SQL and provider validation can impose additional constraints. Do not combine every listed predicate or body field into an invented request.

## Response expectations

SDK uploaded object path/id metadata or error. Upload does not save task/chat/profile metadata automatically.

A Storage result is not a completed message, task proof, profile change or payment confirmation. Handle expiry, ownership denial, missing objects and partial upload/metadata failures separately.

## Failure and retry handling

- Authentication failure: refresh or reauthenticate through the supported app flow; preserve audience boundaries.
- Permission denial: inspect the intended relationship and current policy. Do not retry using a privileged key in the client.
- Validation/state failure: correct the request or reload the authoritative record; unchanged retries are not a repair.
- Timeout after a write: read current state before retrying. This operation has no inferred universal idempotency header.
- Partial success: distinguish provider/Storage success from successful application metadata and subsequent workflow transitions.

## Source walkthroughs

### Call site 1

[apps/mobile/src/features/customer/taskMedia.ts:161](../../../apps/mobile/src/features/customer/taskMedia.ts#L161)

```ts
client.storage.from(BUCKET).upload(path, bytes, { contentType: media.mimeType, upsert: false })
```

The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.

## Suggested acceptance checks

- Positive case: use a legitimate fixture and actor for `upload task-request-media`; verify the authorized result.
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
