#!/usr/bin/env node
/** Deterministic per-RPC handbook built from the checked-in source-derived spec. */
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destination = path.join(root, 'docs/api/rpc');
const spec = JSON.parse(await readFile(path.join(root, 'apps/admin/lib/documentation/openapi-rpc.json'), 'utf8'));
const purposes = {
 accept_task_quote: 'Select an available task quote through the existing quote-selection workflow. This is distinct from accepting a manual admin pricing offer.',
 admin_approve_task: 'Approve an operations-reviewed task. Approval and customer pricing acceptance are separate; manual UPI can remain payment pending until confirmed receipt.',
 admin_demo_requests: 'List sample request rooms for the authorized admin demo workspace. This is not the production task queue.',
 admin_price_task: 'Offer an amount in paise or send an operations pricing question. A null amount and a nonempty message represent the question path in the current admin helper.',
 admin_record_offline_payment: 'Record independently verified manual payment receipt using the required amount, reference, private proof path, and note. This is not gateway capture or proof of an automated bank transfer.',
 admin_review_hero: 'Record an authorized human review of submitted worker identity evidence. Optional KYC and worker eligibility remain separate concepts.',
 admin_review_provider: 'Review a business service-provider profile using the current moderation status and note rules.',
 admin_save_category: 'Create or update catalog category fields through the authorized administration command. Review current ID/upsert and slug rules in source.',
 admin_save_offline_payment_settings: 'Save company receiving instructions and publication state. The retained six-argument overload preserves the current QR path; the seven-argument overload can set or clear it.',
 admin_set_ticket_status: 'Change a support ticket status under the current support/operations membership and status rules.',
 answer_task_call: 'Accept a task-linked call through its server-side signaling command. This does not guarantee WebRTC media connectivity.',
 available_task_stop_coordinates: 'Read the stop coordinates currently visible to the worker dispatch workflow. Visibility is controlled by the function and current task eligibility rules.',
 claim_task: 'Attempt to claim dispatchable unassigned work with the caller’s current coordinates. The command arbitrates competing claims and validates current worker/task prerequisites.',
 complete_task_checklist_item: 'Complete an allowed checklist item for the current task participant/workflow. Checklist completion alone does not complete the task.',
 complete_task_with_code: 'Verify the customer-provided completion code against the current task version and completion prerequisites. Inspect JSON business failures even when transport succeeds.',
 create_demo_room: 'Create an explicit shared sample room. The JSON state has application-specific validation; an arbitrary object is not necessarily a valid sample.',
 end_task_call: 'End an accessible task-linked call. Task calls and direct-connection calls have different signaling services.',
 read_demo_room: 'Read a shared sample room under its current access and expiry behavior; it is not a production task record.',
 request_task_completion_code: 'Issue a customer-visible task completion code after the required workflow state. Expiry, replacement limits, and lockout apply; never log the returned code.',
 respond_task_price: 'Let the owning customer accept, reject, question, or answer the current pricing entry as permitted by its state. The entry ID must match the current conversation.',
 save_task_hero_work_notes: 'Save assigned-worker-authored detail separately from the original customer brief. The expected version belongs to the work-note record, not the task.',
 start_connection_call: 'Create voice/video call signaling for an accepted direct connection using a caller-session UUID. Direct answer/end operations use the separate table service in the current implementation.',
 start_task_call: 'Create voice/video call signaling within an authorized task conversation; participant and expiry rules still apply.',
 submit_cash_task: 'Submit the existing validated customer cash draft into the current approval workflow. This command does not create every draft/stops/media record for the caller.',
 submit_manual_pricing: 'Submit an existing manual-pricing draft for operations review. A pending pricing response is not assignment or approval.',
 task_chat_people: 'Read permitted conversation display details for the supplied task IDs. A batch input does not bypass task participation or profile privacy.',
 task_communication_access: 'Read the current task communication capability result before offering chat/call controls. Inspect the actual JSON keys used by the client.',
 task_completion_code_status: 'Read the task completion-code state without treating it as a code-issuance request or payout confirmation.',
 transition_task_status: 'Request a permitted actor-aware task transition with optimistic version checking and any transition-specific payload. The status enum is not a list of transitions available to every caller.',
 update_demo_room: 'Update a shared sample state using its current room version. Sample mutations do not place or approve production work.',
 admin_review_offline_payment_claim: 'Review an offline payment claim through the retained authenticated database interface. No current application call site was found by the source inventory.',
 admin_save_pricing_rule: 'Save a retained pricing-rule definition. Schema availability does not establish a live automated pricing engine or current UI support.',
 admin_submit_offline_payment_claim: 'Submit an offline payment claim through the retained admin interface. A claim is not confirmed receipt; no current application call site was found.',
 task_customer_display: 'Return permitted customer display text for the task. This does not grant general contact or profile access.',
};
const argumentNotes = {
 "p_action":"Customer action on the current pricing entry; permitted actions depend on offered/question state.",
 "p_active":"Activation flag for this catalog category or pricing rule.",
 "p_amount_paise":"Integer paise amount; null selects the pricing-question branch only where supported.",
 "p_base_fee_paise":"Pricing-rule base amount in paise, not a claim that the live booking engine consumes it.",
 "p_body":"Worker-authored task detail, separate from the customer brief.",
 "p_call_id":"Existing task-call ID, not a direct-connection call or task ID.",
 "p_category_id":"Referenced catalog category identifier.",
 "p_city":"Pricing-rule city in the currently accepted format.",
 "p_claim_id":"Existing offline-payment claim ID.",
 "p_code":"Customer-issued six-digit completion code. Never log or repeatedly guess it.",
 "p_connection_id":"Accepted direct-connection ID, not a task-conversation ID.",
 "p_description":"Category description for the catalog entry.",
 "p_entry_id":"Current pricing conversation entry ID; stale entries cannot be answered as current.",
 "p_expected_version":"Current version of the exact resource being changed; task, work-note, room and settings counters differ.",
 "p_hero_id":"Worker/profile identifier required by the current identity-review function.",
 "p_id":"Relevant category/rule record ID; inspect source for supported create/null behavior.",
 "p_instructions":"Customer-visible company receiving instructions.",
 "p_is_active":"Whether receiving instructions are published/active.",
 "p_item_id":"Existing task checklist item ID.",
 "p_kind":"Call kind, validated by the function as voice/video.",
 "p_latitude":"Current worker latitude in decimal degrees.",
 "p_longitude":"Current worker longitude in decimal degrees.",
 "p_message":"Pricing/approval conversation text, with function-specific optionality and length rules.",
 "p_minimum_fee_paise":"Pricing-rule minimum amount in paise.",
 "p_name":"Category or pricing-rule display name.",
 "p_note":"Finance settlement note associated with independent receipt confirmation.",
 "p_notes":"Optional provider-review notes.",
 "p_payer_reference":"Transfer reference checked by the relevant payment claim/receipt workflow.",
 "p_payload":"Transition-specific JSON; an empty object is not valid for every target status.",
 "p_payment_link":"Company-approved receiving link; permitted format and optionality follow current guards.",
 "p_per_km_paise":"Pricing-rule amount in paise per kilometre.",
 "p_per_minute_paise":"Pricing-rule amount in paise per minute.",
 "p_platform_fee_bps":"Platform fee in basis points; 100 basis points is one percentage point.",
 "p_proof_note":"Claim evidence note; submitting a claim does not confirm receipt.",
 "p_proof_storage_path":"Authorized private finance evidence object path, not a signed URL.",
 "p_provider_id":"Business provider record ID for review.",
 "p_quote_id":"Existing quote ID in the quote-selection workflow.",
 "p_requires_kyc":"Category metadata; not a universal requirement that all workers upload identity documents.",
 "p_review_note":"Reviewer note associated with an offline claim decision.",
 "p_room_id":"Shared sample-room ID, not a production task ID.",
 "p_session":"Caller-session UUID for direct-call signaling.",
 "p_slug":"Catalog category slug, subject to current validation/upsert rules.",
 "p_sort_order":"Category display ordering value.",
 "p_state":"Application-specific demo JSON state; arbitrary JSON need not be accepted.",
 "p_status":"Review/ticket target status; enum membership alone need not satisfy state guards.",
 "p_task_id":"Existing task ID visible to and actionable by the caller.",
 "p_task_ids":"Batch of task IDs; each result remains subject to visibility checks.",
 "p_ticket_id":"Support ticket ID visible to the authorized operator.",
 "p_to":"Requested task status; actor, current state, version and prerequisites determine validity.",
 "p_upi_payee":"Published approved company receiving payee name.",
 "p_upi_qr_path":"Receiving-QR object path. The seven-argument overload can set/clear it; the six-argument overload preserves it.",
 "p_upi_vpa":"Company-approved receiving UPI address; do not use an invented real destination."
};
const cell = value => String(value).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const json = value => JSON.stringify(value, null, 2);
const sourceLink = item => `[${item.file}:${item.line}](../../../${item.file.replace(/\(/g, '%28').replace(/\)/g, '%29')}#L${item.line})`;
const flag = value => value === null ? 'Unknown' : value ? 'Yes' : 'No';
export function exampleValue(schema, name) {
 const enumeration = schema.enum?.filter(value => value !== null);
 if (enumeration?.length) return enumeration.includes('in_progress') ? 'in_progress' : enumeration[0];
 const type = Array.isArray(schema.type) ? schema.type.find(value => value !== 'null') : schema.type;
 if (schema.format === 'uuid') return '11111111-1111-4111-8111-111111111111';
 if (type === 'array') return [exampleValue(schema.items ?? {}, name)];
 if (type === 'integer') return name.includes('paise') ? 5000 : 1;
 if (type === 'number') return name.includes('latitude') ? 11.0168 : name.includes('longitude') ? 76.9558 : 1;
 if (type === 'boolean') return false;
 if (schema['x-postgres-type'] === 'json' || schema['x-postgres-type'] === 'jsonb') return {};
 if (name === 'p_code') return '000000';
 if (name === 'p_kind') return 'voice';
 if (name === 'p_action') return 'accept';
 if (schema.format === 'date-time') return '2030-01-01T10:00:00Z';
 if (schema.format === 'date') return '2030-01-01';
 if (name.includes('path')) return 'REPLACE_WITH_AUTHORIZED_OBJECT_PATH';
 if (name.includes('link')) return 'https://example.com/replace-with-approved-destination';
 return 'Replace with validated input';
}
export function requestExample(schema) {
 return Object.fromEntries((schema.required ?? []).map(name => [name, exampleValue(schema.properties[name], name)]));
}
function validateExample(schema, body) {
 assert.deepEqual(Object.keys(body), schema.required ?? []);
 for (const [name, value] of Object.entries(body)) {
  const p = schema.properties[name];
  if (p.enum) assert.ok(p.enum.includes(value), name);
  const types = Array.isArray(p.type) ? p.type : [p.type];
  if (types.includes('integer')) assert.ok(Number.isSafeInteger(value), name);
  else if (types.includes('number')) assert.equal(typeof value, 'number', name);
  else if (types.includes('array')) assert.ok(Array.isArray(value), name);
  else if (types.includes('boolean')) assert.equal(typeof value, 'boolean', name);
  else if (types.includes('string')) assert.equal(typeof value, 'string', name);
 }
}
const documents = new Map();
const rows = [];
let variantsCount = 0;
for (const [endpoint, item] of Object.entries(spec.paths)) {
 const op = item.post;
 const name = endpoint.split('/').at(-1);
 assert.ok(purposes[name], `Missing reviewed purpose: ${name}`);
 const variants = op['x-rpc-variants'];
 variantsCount += variants.length;
 const schemas = op.requestBody.content['application/json'].schema;
 const requests = schemas.oneOf ?? [schemas];
 assert.equal(requests.length, variants.length, name);
 const output = [
  `# POST ${endpoint}`, '', purposes[name], '',
  '[API handbook](../README.md) · [RPC catalog](README.md) · [Authentication](../authentication.md) · [Errors and retries](../errors-and-retries.md)', '',
  '## Transport and access', '',
  '- Base: your configured Supabase project URL, followed by `/rest/v1`.',
  '- Method/content type: `POST`, `application/json`.',
  '- Headers: `apikey: <SUPABASE_PUBLISHABLE_KEY>` and `Authorization: Bearer <USER_ACCESS_TOKEN>`.',
  '- Use a current session belonging to the intended actor. Grants, profile/membership checks, task state, called helpers, and RLS still apply.',
  '- Examples are shape-only, synthetic, and not executed. Replace IDs, versions, state/payload, object paths, and enum choices using authorized current records; they are not valid workflow fixtures.', '',
 ];
 variants.forEach((variant, index) => {
  const request = requests[index];
  const body = requestExample(request);
  validateExample(request, body);
  const contract = variant.contract;
  output.push(`## Signature ${index + 1}: \`${variant.signature}\``, '',
   '| Argument | SQL type | Key required | SQL default when omitted | Meaning | Allowed enum values |',
   '| --- | --- | --- | --- | --- | --- |',
   ...variant.arguments.map(arg => `| \`${arg.name}\` | \`${arg.type}\` | ${arg.defaultSql === undefined ? 'Yes' : 'No'} | ${arg.defaultSql === undefined ? 'None' : '`'+cell(arg.defaultSql)+'`'} | ${cell(argumentNotes[arg.name] ?? (() => { throw new Error("Missing argument notes: " + arg.name); })())} | ${request.properties[arg.name].enum?.filter(v => v !== null).map(v => '`'+cell(v)+'`').join(', ') || 'Not declared in schema; inspect guards'} |`),
   ...(variant.arguments.length ? [] : ['| No arguments | — | — | Send `{}` | — | — |']), '',
   'Required means JSON key presence. SQL-typed nullable schemas do not promise that null passes business guards. Omitted defaults and explicit null are different. `bigint` values require safe integer handling in JavaScript; financial `*_paise` values use paise, not display rupees.', '',
   '### cURL request shape', '', '```sh',
   `curl --request POST "\${SUPABASE_URL}/rest/v1${endpoint}" \\`,
   '  --header "apikey: ${SUPABASE_PUBLISHABLE_KEY}" \\',
   '  --header "Authorization: Bearer ${USER_ACCESS_TOKEN}" \\',
   "  --header 'Content-Type: application/json' \\",
   `  --data '${JSON.stringify(body)}'`, '```', '',
   '### Supabase JavaScript request shape', '', '```js',
   `const args = ${json(body)};`,
   `const { data, error } = await supabase.rpc('${name}', args);`,
   'if (error) {',
   '  // Handle authorization, validation, conflict, or transport failure.',
   '  // Reload authoritative state before retrying an ambiguous mutation.',
   '  throw error;',
   '}',
   '// Inspect the documented business result; HTTP success alone is insufficient.',
   '```', '',
   'Optional defaulted arguments are omitted from these minimal examples. Arbitrary JSON is shown as `{}` only to illustrate transport; use the feature-specific payload and validation. Synthetic completion code `000000`, when present, is never a valid issued code to try repeatedly.', '',
   '### Return contract', '', '[Response interpretation and client-consumed results](../response-contracts.md)', '', `Declared SQL return: \`${variant.returns}\`.`, '',
   'The OpenAPI response schema is reproduced below. `x-unresolved` explicitly identifies composite/JSON fields that the source inventory does not infer; it is not an empty-object promise or a complete business-response contract.', '',
   '```json', json(op.responses['200'].content['application/json'].schema), '```', '',
   'Check the caller and latest SQL for scalar/object/array handling. A void result depends on PostgREST response preferences; do not unconditionally parse a task object. Completion/demo/access JSON can require inspecting feature-specific success/failure fields.', '',
   '### Grant and guard evidence', '',
   '| Effective EXECUTE observed in migrations | Value |', '| --- | --- |',
   ...['public','anon','authenticated','service_role'].map(role => `| \`${role}\` | ${flag(variant.execute[role])} |`), '',
   `Security: **${contract.security}**. SQL volatility: **${contract.volatility}**. Neither grants nor volatility establish a stable public API promise.`, '',
   `Admin role references observed in the body: ${contract.adminRoleReferences.length ? contract.adminRoleReferences.map(r=>'`'+r+'`').join(', ') : 'none detected'}. References can belong to alternative branches; absence does not mean unrestricted access.`, '',
   contract.optimisticConcurrencyArgument ? '**Concurrency:** includes `p_expected_version`. Load the resource’s current version, and refresh after conflict. Task and work-note versions are separate.' : '**Concurrency:** no `p_expected_version` argument is declared for this signature. This does not imply no locking, contention, expiry, or other state guards.', '',
   '| Observed SQLSTATE | Observed exception message |', '| --- | --- |',
   ...contract.guards.map(g => `| \`${g.sqlstate}\` | ${cell(g.message)} |`),
   ...(contract.guards.length ? [] : ['| — | No explicit RAISE EXCEPTION was extracted from this body. Called helpers and RLS may still reject access. |']), '',
   'These are source-observed exceptions, not an exhaustive error list or an inferred HTTP mapping. The gateway may reject credentials or overload resolution before SQL executes. Business failures may also be encoded in JSON results.', '',
   '### Definition and usage', '',
   ...op['x-source-traceability'][index].definitions.map(ref => `- ${sourceLink(ref)} — ${ref.action}`), '',
  );
 });
 const calls = op['x-application-calls'];
 output.push('## Application integration points', '',
  ...(calls.length ? calls.map(call => `- ${sourceLink(call)} — ${call.kind}`) : ['No current literal application call site was discovered. Database availability is not a claim that a customer/worker/admin UI exposes this operation.']), '',
  '## Integration checks', '',
  '1. Verify the intended project has the matching migrations and exposed schema.',
  '2. Exercise the permitted actor and an unrelated/unauthorized actor in an isolated environment.',
  '3. Verify stale versions, blocked/expired/state-ineligible records, and reload after an ambiguous response where applicable.',
  '4. Validate the actual result before presenting success; do not infer assignment, receipt, completion, or payout from an unrelated field.', '',
  'Generated by `node scripts/generate-api-guides.mjs`. Edit the source contracts or reviewed generator metadata, then regenerate. No live request, credential, or database access is performed.', '',
 );
 documents.set(`${name}.md`, output.join('\n'));
 rows.push(`| [\`${endpoint}\`](${name}.md) | ${variants.length} | ${calls.length} | ${cell(purposes[name])} |`);
}
assert.equal(variantsCount, spec['x-coverage'].authenticatedPublicSignatures);
assert.equal(Object.keys(purposes).length, Object.keys(spec.paths).length);
documents.set('README.md', [
 '# Per-endpoint Supabase RPC catalog', '',
 `Generated source contract: **${spec['x-coverage'].openapiPaths} paths / ${variantsCount} authenticated signatures**, traced to **${spec['x-coverage'].callSites} application call sites**. The settings command has two retained overloads.`, '',
 '[API handbook](../README.md) · [Full source/grant inventory](../../reference/supabase-rpc.md) · [Workflow recipes](../workflows.md)', '',
 'Every endpoint page includes exact argument/default tables, minimal cURL and JavaScript request shapes, source-observed grants/guards, return-schema limitations, definition history, and application call sites. Examples are synthetic and not executed; they do not supply a valid task fixture or authorize a mutation.', '',
 '| Endpoint (POST) | Signatures | App call sites | Purpose / integration boundary |', '| --- | --- | --- | --- |', ...rows, '',
 'Private helpers and service-only identity/email worker functions are excluded from this authenticated client catalog. The public references are read-only. For table, Auth, Storage, and Realtime APIs see [managed service surfaces](../supabase-surfaces.md).', '',
 'Regenerate with `node scripts/generate-api-guides.mjs`; verify with `node scripts/generate-api-guides.mjs --check`. First regenerate the base RPC spec when migrations or application usage change.', '',
].join('\n'));
const args = process.argv.slice(2);
assert.ok(args.every(arg => arg === '--check'), 'Usage: node scripts/generate-api-guides.mjs [--check]');
if (args.includes('--check')) {
 const actual = (await readdir(destination)).filter(file => file.endsWith('.md')).sort();
 assert.deepEqual(actual, [...documents.keys()].sort(), 'Generated endpoint page inventory changed');
 for (const [file, body] of documents) assert.equal(await readFile(path.join(destination, file), 'utf8'), body, `Stale generated API guide: ${file}`);
} else {
 await mkdir(destination, { recursive: true });
 for (const [file, body] of documents) await writeFile(path.join(destination, file), body);
}
console.log(`${args.includes('--check') ? 'Verified' : 'Generated'} ${documents.size} RPC guide files; ${variantsCount} request examples match required-key/type/enum constraints. Examples are not business fixtures.`);
