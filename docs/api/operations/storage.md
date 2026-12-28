# Media and object storage operations

[120-operation index](README.md) · [API handbook](../README.md) · [Error recovery](../errors-and-retries.md)

These operations are observed in checked-in code/migrations. They are not newly implemented endpoints or proof of live deployment/provider permissions. Examples below are source excerpts with application variables, not standalone requests with supplied credentials.

## OP-102 — remove avatars

**DELETE `/storage/v1/object/avatars`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Array of authorized object paths. SDK encodes these as prefixes in the DELETE request body; do not delete unrelated files.

### Result and recovery

SDK removed object information or error; maintain consistent application references and avoid destructive blind retries.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/profile/photoStorage.ts:29](../../../apps/mobile/src/features/profile/photoStorage.ts#L29)
- [apps/mobile/src/features/profile/photoStorage.ts:30](../../../apps/mobile/src/features/profile/photoStorage.ts#L30)

Representative application query (variables belong to the feature shown in the source link):

```ts
bucket.remove([path])
```

## OP-103 — upload avatars

**POST `/storage/v1/object/avatars/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path, validated nonempty binary file, MIME type and upload options. Follow exact feature limits and owner/path structure.

### Result and recovery

SDK uploaded object path/id metadata or error. Upload does not save task/chat/profile metadata automatically.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/profile/photoStorage.ts:26](../../../apps/mobile/src/features/profile/photoStorage.ts#L26)

Representative application query (variables belong to the feature shown in the source link):

```ts
bucket.upload(path, bytes, { contentType: format.mime, upsert: false })
```

## OP-104 — upload campaigns

**POST `/storage/v1/object/campaigns/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path, validated nonempty binary file, MIME type and upload options. Follow exact feature limits and owner/path structure.

### Result and recovery

SDK uploaded object path/id metadata or error. Upload does not save task/chat/profile metadata automatically.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/content-studio.tsx:188](../../../apps/admin/components/content-studio.tsx#L188)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().storage.from("campaigns").upload(path, file, { contentType: file.type, upsert: false, cacheControl: "3600" })
```

## OP-105 — createSignedUrl company-payment-qr

**POST `/storage/v1/object/sign/company-payment-qr/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path and expiresIn seconds; signed URLs are temporary bearer access and must not be persisted as identifiers.

### Result and recovery

SDK signedUrl or error; handle expiration by requesting new authorized access.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/customer/payment.ts:95](../../../apps/mobile/src/features/customer/payment.ts#L95)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.storage.from('company-payment-qr').createSignedUrl(settings.upiQrPath, 300)
```

## OP-106 — download company-payment-qr

**GET `/storage/v1/object/company-payment-qr/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path. info returns object metadata; download returns file content, not an application record.

### Result and recovery

SDK Blob or error; release local object URLs when no longer needed.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/offline-payments.tsx:106](../../../apps/admin/components/offline-payments.tsx#L106)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().storage.from(companyQrBucket).download(form.upi_qr_path)
```

## OP-107 — upload company-payment-qr

**POST `/storage/v1/object/company-payment-qr/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path, validated nonempty binary file, MIME type and upload options. Follow exact feature limits and owner/path structure.

### Result and recovery

SDK uploaded object path/id metadata or error. Upload does not save task/chat/profile metadata automatically.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/lib/offline-payment-qr.ts:20](../../../apps/admin/lib/offline-payment-qr.ts#L20)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().storage.from(companyQrBucket).upload(path, file, { contentType: file.type, upsert: false })
```

## OP-108 — createSignedUrl connection-chat-media

**POST `/storage/v1/object/sign/connection-chat-media/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path and expiresIn seconds; signed URLs are temporary bearer access and must not be persisted as identifiers.

### Result and recovery

SDK signedUrl or error; handle expiration by requesting new authorized access.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/connections/chat.ts:27](../../../apps/mobile/src/features/connections/chat.ts#L27)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().storage.from(BUCKET).createSignedUrl(message.attachment_path, 300)
```

## OP-109 — info connection-chat-media

**GET `/storage/v1/object/info/connection-chat-media/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path. info returns object metadata; download returns file content, not an application record.

### Result and recovery

SDK file metadata or error; existence/size comparison is not proof of task or message completion.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/connections/chat.ts:55](../../../apps/mobile/src/features/connections/chat.ts#L55)

Representative application query (variables belong to the feature shown in the source link):

```ts
bucket.info(attachment_path)
```

## OP-110 — upload connection-chat-media

**POST `/storage/v1/object/connection-chat-media/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path, validated nonempty binary file, MIME type and upload options. Follow exact feature limits and owner/path structure.

### Result and recovery

SDK uploaded object path/id metadata or error. Upload does not save task/chat/profile metadata automatically.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/connections/chat.ts:53](../../../apps/mobile/src/features/connections/chat.ts#L53)

Representative application query (variables belong to the feature shown in the source link):

```ts
bucket.upload(attachment_path, bytes, { contentType: file.mime, upsert: false })
```

## OP-111 — createSignedUrl kyc

**POST `/storage/v1/object/sign/kyc/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path and expiresIn seconds; signed URLs are temporary bearer access and must not be persisted as identifiers.

### Result and recovery

SDK signedUrl or error; handle expiration by requesting new authorized access.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/admin-dashboard.tsx:254](../../../apps/admin/components/admin-dashboard.tsx#L254)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().storage.from("kyc").createSignedUrl(path, 300)
```

## OP-112 — createSignedUrl offline-payment-proofs

**POST `/storage/v1/object/sign/offline-payment-proofs/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path and expiresIn seconds; signed URLs are temporary bearer access and must not be persisted as identifiers.

### Result and recovery

SDK signedUrl or error; handle expiration by requesting new authorized access.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/offline-payments.tsx:202](../../../apps/admin/components/offline-payments.tsx#L202)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().storage.from(proofBucket).createSignedUrl(linkedProof, 300)
```

## OP-113 — upload offline-payment-proofs

**POST `/storage/v1/object/offline-payment-proofs/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path, validated nonempty binary file, MIME type and upload options. Follow exact feature limits and owner/path structure.

### Result and recovery

SDK uploaded object path/id metadata or error. Upload does not save task/chat/profile metadata automatically.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/offline-payments.tsx:164](../../../apps/admin/components/offline-payments.tsx#L164)

Representative application query (variables belong to the feature shown in the source link):

```ts
getSupabase().storage.from(proofBucket).upload(path, file, { contentType: file.type, upsert: false })
```

## OP-114 — createSignedUrl proofs

**POST `/storage/v1/object/sign/proofs/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path and expiresIn seconds; signed URLs are temporary bearer access and must not be persisted as identifiers.

### Result and recovery

SDK signedUrl or error; handle expiration by requesting new authorized access.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/app/(customer)/track.tsx:118](../../../apps/mobile/app/%28customer%29/track.tsx#L118)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.storage
                .from("proofs")
                .createSignedUrl(proof.storage_path, 300)
```

## OP-115 — createSignedUrl task-chat-media

**POST `/storage/v1/object/sign/task-chat-media/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path and expiresIn seconds; signed URLs are temporary bearer access and must not be persisted as identifiers.

### Result and recovery

SDK signedUrl or error; handle expiration by requesting new authorized access.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/chat/data.ts:31](../../../apps/mobile/src/features/chat/data.ts#L31)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().storage.from(CHAT_BUCKET).createSignedUrl(message.attachment_path, 300)
```

## OP-116 — info task-chat-media

**GET `/storage/v1/object/info/task-chat-media/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path. info returns object metadata; download returns file content, not an application record.

### Result and recovery

SDK file metadata or error; existence/size comparison is not proof of task or message completion.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/chat/attachments.ts:54](../../../apps/mobile/src/features/chat/attachments.ts#L54)

Representative application query (variables belong to the feature shown in the source link):

```ts
bucket.info(path)
```

## OP-117 — upload task-chat-media

**POST `/storage/v1/object/task-chat-media/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path, validated nonempty binary file, MIME type and upload options. Follow exact feature limits and owner/path structure.

### Result and recovery

SDK uploaded object path/id metadata or error. Upload does not save task/chat/profile metadata automatically.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/chat/attachments.ts:52](../../../apps/mobile/src/features/chat/attachments.ts#L52)

Representative application query (variables belong to the feature shown in the source link):

```ts
bucket.upload(path, bytes, { contentType: attachment.mime, upsert: false })
```

## OP-118 — createSignedUrl task-request-media

**POST `/storage/v1/object/sign/task-request-media/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path and expiresIn seconds; signed URLs are temporary bearer access and must not be persisted as identifiers.

### Result and recovery

SDK signedUrl or error; handle expiration by requesting new authorized access.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/admin/components/task-brief.tsx:45](../../../apps/admin/components/task-brief.tsx#L45)

Representative application query (variables belong to the feature shown in the source link):

```ts
db.storage.from("task-request-media").createSignedUrl(item.storage_path, 600)
```

## OP-119 — remove task-request-media

**DELETE `/storage/v1/object/task-request-media`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Array of authorized object paths. SDK encodes these as prefixes in the DELETE request body; do not delete unrelated files.

### Result and recovery

SDK removed object information or error; maintain consistent application references and avoid destructive blind retries.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/customer/taskMedia.ts:91](../../../apps/mobile/src/features/customer/taskMedia.ts#L91)

Representative application query (variables belong to the feature shown in the source link):

```ts
requireSupabase().storage.from(BUCKET).remove([mediaPath(draft, draft.taskId, media, type.extension)])
```

## OP-120 — upload task-request-media

**POST `/storage/v1/object/task-request-media/{objectPath}`**

**Access:** Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.

### Inputs and behavior

Authorized object path, validated nonempty binary file, MIME type and upload options. Follow exact feature limits and owner/path structure.

### Result and recovery

SDK uploaded object path/id metadata or error. Upload does not save task/chat/profile metadata automatically.

Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.

[Detailed contract / service guide](../supabase-surfaces.md)

### Source evidence

- [apps/mobile/src/features/customer/taskMedia.ts:161](../../../apps/mobile/src/features/customer/taskMedia.ts#L161)

Representative application query (variables belong to the feature shown in the source link):

```ts
client.storage.from(BUCKET).upload(path, bytes, { contentType: media.mimeType, upsert: false })
```
