#!/usr/bin/env node
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import ts from 'typescript';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const output=path.join(root,'docs/api/resources');
const notes={
 addresses:'Address writes save an account-owned place. Resolve the selected suggestion and preserve the address/pin relationship before using it as a task stop.',
 admin_memberships:'Membership records determine administrative access. Reading membership is not permission to create a new membership or grant yourself an administrative role.',
 call_sessions:'Task-call session state is distinct from direct-connection call state. Signaling status alone does not prove a working WebRTC media path.',
 call_signals:'Signaling material can contain sensitive network/session information. Scope reads and writes to the authorized conversation, clean up subscriptions, and do not publish payloads in logs.',
 categories:'Catalog visibility and category metadata follow the current query and policies. A category KYC flag is not a universal requirement that workers upload identity evidence.',
 connection_calls:'Direct call answers/declines/end actions use the current table state and filters. An answer can lose a race with another device or a hangup; inspect affected-row results.',
 conversations:'A conversation identifier is not an access grant. Task participation and current communication rules determine which account may read or send.',
 direct_messages:'Direct messages require the current accepted connection and blocking rules. The send path uses a client message identifier and validates duplicates; edited retries are not automatically equivalent.',
 hero_connections:'Requested, accepted, declined and blocked relationships have different consequences. A request submission does not immediately authorize direct chat or calling.',
 hero_locations:'Location sharing is explicit and foreground task-linked behavior. A stored pin may be stale and does not establish background tracking or an arrival guarantee.',
 hero_profiles:'Worker profile changes and online availability are separate from task claim authorization. Current identity, online/GPS checks and task prerequisites still govern claiming.',
 home_content:'A saved CMS record or asset preview is not necessarily published customer content. Preserve audience, publication and rendering rules when modifying the content pipeline.',
 messages:'Task messages remain scoped to the conversation and permitted task parties. Successful file upload and successful message metadata insertion are separate milestones.',
 notifications:'Read/seen state belongs to the signed-in account. A notification does not reserve work, confirm a transition, or establish operating-system push delivery.',
 offline_payment_claims:'A claim or uploaded image does not prove receipt. The finance workflow and independent settlement checks decide whether work can be released.',
 offline_payment_settings:'Company receiving instructions, active publication, QR object path and version must remain consistent. These are not per-customer bank credentials.',
 payments:'Payment rows are operational records. Do not infer an automatic gateway charge, refund, transfer or worker payout from a read result.',
 payouts:'A payout record does not itself prove bank transfer or settlement. Reconcile independent operational evidence before communicating a paid status.',
 profiles:'Profile detail edits must not self-elevate account role, status or admin membership. Clear account-scoped caches when switching identities.',
 quote_media:'Proposal media metadata refers to a separately uploaded object. A proposal audio upload is not a selected quote or assigned task.',
 service_provider_profiles:'Business profile creation and moderation are distinct. Saving a profile does not automatically publish or verify the business.',
 support_tickets:'Support submission creates a record; it does not promise an email, immediate response or successful resolution. Preserve current requester/task ownership rules.',
 task_checklist_items:'Checklist state is one completion prerequisite. It does not substitute for proof, customer review, or code verification.',
 task_events:'Task events represent workflow history and should be read in meaningful order. Realtime delivery is not an authoritative replay of every historical event.',
 task_hero_work_notes:'Worker notes are separate from the customer-authored brief. Writes use the dedicated version-aware RPC; a read operation does not grant direct update access.',
 task_media:'Task request media metadata and Storage objects are separate. Preserve uploader, task, type, size and object-path relationships and recover partial failures.',
 task_proofs:'Proof metadata must refer to permitted evidence for the assigned task. Proof submission does not automatically complete work or release a payout.',
 task_quotes:'A submitted quote/proposal is not an assignment. Customer selection, task state and the current quote workflow determine subsequent access.',
 task_stops:'Stop sequence and resolved coordinates must remain consistent across customer, admin and worker views. Typed address text alone is not a verified stop.',
 tasks:'Direct insertion is part of draft construction, not a substitute for submit/approval/claim/transition RPCs. Preserve current task version and authoritative status prerequisites.',
 wallet_balances:'Balance presentation is derived from recorded ledger state. It is not proof of withdrawal availability, cash reconciliation or bank settlement.',
 wallet_ledger:'Ledger amounts and financial units need explicit interpretation. Do not alter ledger history through an unrelated client write or manufacture an offset to hide a discrepancy.',
 wallets:'Wallet ownership and visible record state do not establish permission to transfer money. Use the implemented financial workflow and independent reconciliation.',
};
const cell=x=>String(x).replace(/\|/g,'\\|').replace(/\n/g,' ');
const inline=x=>{
 const value=cell(x), runs=[...value.matchAll(/`+/g)].map(m=>m[0].length);
 const delimiter='`'.repeat(Math.max(0,...runs)+1);
 return `${delimiter} ${value} ${delimiter}`;
};
const encode=x=>x.replace(/\(/g,'%28').replace(/\)/g,'%29');
const lineLink=e=>`[${e.file}:${e.line}](../../../${encode(e.file)}#L${e.line})`;
export function observedInputs(expression){
 const ast=ts.createSourceFile('query.ts',`const observed = (${expression});`,ts.ScriptTarget.Latest,true);
 const rows=[];
 function add(kind,name,value){rows.push({kind,name,value});}
 function visit(node){
  if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)){
   const method=node.expression.name.text;
   const value=i=>node.arguments[i]?.getText(ast)??'not supplied';
   if(method==='select')add('Result projection','select',value(0));
   else if(['eq','neq','gt','gte','lt','lte','in','is','contains','match','not','or'].includes(method))add('Query predicate',method,node.arguments.map(a=>a.getText(ast)).join(', '));
   else if(['order','limit','range'].includes(method))add('Ordering / window',method,node.arguments.map(a=>a.getText(ast)).join(', '));
   else if(['single','maybeSingle'].includes(method))add('Result cardinality',method,'SDK object / no-row semantics apply');
   else if(['insert','upsert','update','signUp','signInWithPassword','updateUser','verifyOtp'].includes(method)){
    const arg=node.arguments[0];
    if(arg&&ts.isObjectLiteralExpression(arg))for(const prop of arg.properties){
     if(ts.isSpreadAssignment(prop))add('Feature-supplied fields',method,prop.getText(ast));
     else add('Observed body field',prop.name?.getText(ast)??'computed field',prop.initializer?.getText(ast)??prop.getText(ast));
    }else add('Feature-supplied body',method,value(0));
   }
   else if(['upload','download','info','createSignedUrl','remove','resetPasswordForEmail','signOut','getUser'].includes(method)){
    node.arguments.forEach((arg,index)=>add('SDK argument',`${method}[${index}]`,arg.getText(ast)));
    if(!node.arguments.length)add('Session-derived input',method,'Current configured SDK session');
   }
  }
  ts.forEachChild(node,visit);
 }
 visit(ast);return [...new Map(rows.map(r=>[JSON.stringify(r),r])).values()];
}
export async function generateResourceGuides(check=false){
 const catalog=JSON.parse(await readFile(path.join(root,'docs/api/operations/catalog.json'),'utf8'));
 const selected=catalog.operations.filter(e=>['postgrest','auth','storage'].includes(e.group));
 assert.equal(selected.length,81,'Review resource guide scope when the catalog edition changes.');
 const files=new Map();
 const sections={postgrest:[],auth:[],storage:[]};
 for(const entry of selected){
  if(entry.group==='postgrest')assert.ok(notes[entry.resource],`Missing reviewed resource context: ${entry.resource}`);
  const slug=`${entry.id.toLowerCase()}-${entry.group}-${entry.action}-${entry.resource??'session'}`;
  sections[entry.group].push(`| [${entry.id}: ${cell(entry.title)}](${slug}.md) | \`${entry.method} ${entry.endpoint}\` |`);
  const inputRows=entry.evidence.flatMap(e=>observedInputs(e.expression??''));
  const unique=[...new Map(inputRows.map(r=>[JSON.stringify(r),r])).values()];
  const isRead=entry.method==='GET';
  const lines=[
   `# ${entry.id}: ${entry.title}`,'',`**${entry.method} \`${entry.endpoint}\`**`,'',
   '[Resource guide index](README.md) · [120-operation catalog](../operations/README.md) · [Authentication](../authentication.md) · [Recovery](../errors-and-retries.md)','',
   '## Responsibility','',entry.group==='postgrest'?notes[entry.resource]:entry.group==='auth'?'This is the managed Supabase Auth operation invoked by the observed application flow. Auth identity, Taskro audience/profile status and admin membership remain distinct.':`This operation concerns the \`${entry.resource}\` bucket. Object access, feature metadata and workflow state are separate responsibilities.`,'',
   '## Service boundary','',
   entry.group==='postgrest'?'Base: the configured Supabase project URL. The SDK turns this query into PostgREST requests. Use the current account session and publishable project key, preserving the feature’s query filters and response preferences.':entry.group==='auth'?'Base: the configured project Auth service. Prefer the existing SDK integration and redirect/session handling rather than constructing a competing token cache. Inspect the exact call site before using password or verification flows.':'Base: the configured project Storage service. The documented method/path reflects the SDK call; binary encoding, authorization headers and response normalization are SDK responsibilities.','',
   '## Access and prerequisites','',entry.access,'',
   '1. Confirm the intended project, active account/audience and current session.',
   '2. Load current ownership, relationship, membership and resource state required by this feature.',
   '3. Preserve server grants, RLS and Storage policies; a UI control or visible ID is not a permission grant.',
   '4. Use isolated fixtures for testing rather than production customer records.','',
   '## Inputs and wire behavior','',entry.request,'',
   '| Observation | Input / modifier | Value or source expression |','| --- | --- | --- |',
   ...unique.map(row=>`| ${cell(row.kind)} | ${inline(row.name)} | ${inline(row.value)} |`),'',
   'These are expressions observed across the linked call sites, not a universal required-field schema. Some rows describe different callers or conditional branches. Variables/spreads must be resolved in their owning feature; SQL and provider validation can impose additional constraints. Do not combine every listed predicate or body field into an invented request.','',
   '## Response expectations','',entry.response,'',
   entry.group==='postgrest'?'An array query, `.single()` and `.maybeSingle()` have different no-row and cardinality behavior. A mutation without a return projection does not promise a resource body. Check the exact call and SDK error before continuing.':entry.group==='auth'?'A successful Auth response is not evidence of an active Taskro profile or administrative membership. Signup confirmation, recovery redirect and session state depend on project configuration. Keep tokens/passwords out of logs and public examples.':'A Storage result is not a completed message, task proof, profile change or payment confirmation. Handle expiry, ownership denial, missing objects and partial upload/metadata failures separately.','',
   '## Failure and retry handling','',
   '- Authentication failure: refresh or reauthenticate through the supported app flow; preserve audience boundaries.',
   '- Permission denial: inspect the intended relationship and current policy. Do not retry using a privileged key in the client.',
   '- Validation/state failure: correct the request or reload the authoritative record; unchanged retries are not a repair.',
   isRead?'- Transient read failure: use bounded backoff and a visible retry state. Do not replace unavailable data with fabricated values.':'- Timeout after a write: read current state before retrying. This operation has no inferred universal idempotency header.',
   entry.action==='remove'?'- Deletion: confirm the intended object references and recoverability before repeating a destructive request.':'- Partial success: distinguish provider/Storage success from successful application metadata and subsequent workflow transitions.','',
   '## Source walkthroughs','',
  ];
  for(const [index,evidence]of entry.evidence.entries())lines.push(`### Call site ${index+1}`,'',lineLink(evidence),'','```ts',evidence.expression,'```','');
  lines.push('The excerpts use feature-owned variables and session context. They are not standalone runnable requests or supplied login credentials. Follow the source link for preceding validation and subsequent result checks.','',
   '## Suggested acceptance checks','',
   `- Positive case: use a legitimate fixture and actor for \`${entry.title}\`; verify the authorized result.`,
   '- Isolation case: repeat using an unrelated account and inspect the expected denial or restricted visibility.',
   '- Lifecycle case: test stale/removed/blocked/unpublished state as applicable to this resource.',
   '- Recovery case: simulate a failed response or reconnect, then reload authoritative state.',
   '- Data handling: verify no secret, private evidence, exact customer location or session material enters public logs.','',
   'These are suggested procedures, not a report that live provider/database acceptance has been performed.','',
   '## Related contracts','',`- [Managed-service contract](${entry.details})`,
   '- [Response interpretation](../response-contracts.md)',
   '- [Operational acceptance matrix](../../operations/acceptance-matrix.md)','',
   'Generated from `catalog.json` and source-observed expressions by `node scripts/generate-resource-guides.mjs`. Edit source/metadata and regenerate; do not hand-edit this generated page.','',
  );
  files.set(`${slug}.md`,lines.join('\n'));
 }
 files.set('README.md',[
  '# Database, Auth and Storage reference sheets','',
  'This index opens 81 focused reference sheets for the existing managed-service operations: **55 database record operations, 7 Auth operations and 19 Storage operations**. Each sheet includes observed input expressions, context and access requirements, response handling, all source call sites, recovery guidance and suggested acceptance cases.','',
  'These pages extend the existing [120-operation catalog](../operations/README.md). They do not increase the implemented endpoint count or assert that provider/live acceptance has passed. Taskro HTTP and RPC commands already have their own detailed guides.','',
  ...Object.entries(sections).flatMap(([group,rows])=>[`## ${group}`,'','| Reference sheet | Wire operation |','| --- | --- |',...rows,'']),
  '## Regeneration','',
  'Run `npm run docs:generate` to refresh source inventories and these pages. `npm run docs:check` checks file links and generated drift. A changed catalog edition requires an explicit review of the sheet scope and operation semantics.','',
 ].join('\n'));
 if(check){
  assert.deepEqual((await readdir(output)).sort(),[...files.keys()].sort(),'Resource guide file inventory drift');
  for(const[file,body]of files)assert.equal(await readFile(path.join(output,file),'utf8'),body,`Stale resource guide: ${file}`);
 }else{await mkdir(output,{recursive:true});for(const[file,body]of files)await writeFile(path.join(output,file),body);}
 console.log(`${check?'Verified':'Generated'} ${selected.length} resource sheets plus index; existing 120-operation catalog count unchanged.`);
 return files;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);assert.ok(args.every(a=>a==='--check'),'Usage: node scripts/generate-resource-guides.mjs [--check]');
 await generateResourceGuides(args.includes('--check'));
}
