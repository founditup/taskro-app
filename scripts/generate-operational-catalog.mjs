#!/usr/bin/env node
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import ts from 'typescript';
import assert from 'node:assert/strict';
import { discoverOperations } from './lib/operation-source-inventory.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'docs/api/operations');
const discovered=await discoverOperations(root);
const rpc=JSON.parse(await readFile(path.join(root,'apps/admin/lib/documentation/openapi-rpc.json'),'utf8'));
const exports={};
vm.runInNewContext(ts.transpileModule(await readFile(path.join(root,'apps/admin/lib/documentation/openapi-http.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports});
const http=exports.httpSpec;
const wire={select:'GET',insert:'POST',upsert:'POST',update:'PATCH',delete:'DELETE'};
const selectedStorage=[
 'avatars:remove','avatars:upload','campaigns:upload',
 'company-payment-qr:createSignedUrl','company-payment-qr:download','company-payment-qr:upload',
 'connection-chat-media:createSignedUrl','connection-chat-media:info','connection-chat-media:upload',
 'kyc:createSignedUrl','offline-payment-proofs:createSignedUrl','offline-payment-proofs:upload',
 'proofs:createSignedUrl','task-chat-media:createSignedUrl','task-chat-media:info','task-chat-media:upload',
 'task-request-media:createSignedUrl','task-request-media:remove','task-request-media:upload',
];
const authContracts={
 getUser:{method:'GET',path:'/auth/v1/user',input:'Current access token; the SDK resolves the configured session unless a token is explicitly supplied.',output:'SDK data.user or an authentication error; validate active Taskro profile separately.'},
 signInWithPassword:{method:'POST',path:'/auth/v1/token?grant_type=password',input:'Email and password from the intended app audience; never log or commit them.',output:'SDK user/session result or authentication error. Successful identity does not grant admin membership.'},
 signUp:{method:'POST',path:'/auth/v1/signup',input:'Email, password, and implemented signup metadata/redirect options. Metadata cannot grant administrative membership.',output:'SDK user and possibly session according to project confirmation settings; do not assume a usable session is always returned.'},
 signOut:{method:'POST',path:'/auth/v1/logout',input:'Current session and SDK scope option. Local/global scope semantics differ.',output:'SDK error/result and local session cleanup; verify navigation/cache cleanup for the app audience.'},
 resetPasswordForEmail:{method:'POST',path:'/auth/v1/recover',input:'Email and approved redirectTo. Redirect allowlists and mail delivery are environment requirements.',output:'SDK error/result; transport acceptance does not prove inbox delivery.'},
 updateUser:{method:'PUT',path:'/auth/v1/user',input:'Permitted user attributes, e.g. password in the implemented recovery flow. Requires the appropriate authenticated/recovery session.',output:'Updated Auth user or error. This is not a general profile-role update API.'},
 verifyOtp:{method:'POST',path:'/auth/v1/verify',input:'The token_hash and type used by the trusted Firebase-to-Supabase session exchange in the observed call site.',output:'SDK session/user result. This is not the six-digit task-completion RPC and does not implement a new public SMS endpoint.'},
};
const entries=[];
function append(entry){entries.push({id:`OP-${String(entries.length+1).padStart(3,'0')}`,status:'source-observed',liveVerified:false,...entry});}
for(const [endpoint,item]of Object.entries(http.paths)) for(const [method,operation]of Object.entries(item)) append({group:'http',method:method.toUpperCase(),endpoint,title:operation.summary,access:operation.security.length?'See named security schemes and endpoint-specific role checks.':'No user bearer required by this handler; conditional origin/provider checks apply.',request:operation.description,response:Object.entries(operation.responses).map(([code,r])=>`${code}: ${r.description}`).join('\n'),evidence:[{file:operation['x-source-file'],line:1}],details:endpoint.includes('firebase')?'../http/firebase-session.md':endpoint.includes('places')?'../http/places.md':'../http/task-emails.md'});
for(const [endpoint,item]of Object.entries(rpc.paths)){
 const operation=item.post;
 append({group:'rpc',method:'POST',endpoint:'/rest/v1'+endpoint,title:operation.summary,access:'Authenticated EXECUTE observed in migration source; participant/membership/state checks and RLS still apply.',request:'Exact named JSON arguments, SQL defaults, guards and per-signature examples are documented in the linked endpoint guide.',response:operation['x-rpc-variants'].map(v=>v.returns).join(' or '),evidence:operation['x-source-traceability'].map(t=>({file:t.latest.file,line:t.latest.line})),details:`../rpc/${operation.summary}.md`});
}
for(const [key,evidence]of [...discovered.tables].sort(([a],[b])=>a.localeCompare(b))){
 const [resource,action]=key.split(':');
 append({group:'postgrest',method:wire[action],endpoint:`/rest/v1/${resource}`,resource,action,title:`${action} ${resource}`,access:'Supabase user session plus publishable key. Grants, row policies, membership/participation and the actual filters govern access.',request:action==='select'?'Projection, filters, ordering, cardinality and pagination from the source query. Do not replace a constrained query with unbounded access.':'Feature-specific JSON values plus the source filters. A permitted direct write is not a substitute for a workflow RPC.',response:action==='select'?'Visible rows, with SDK single/maybeSingle changing cardinality and empty-result behavior. The selected columns in source define the projection.':'SDK data/error. Returned rows depend on .select() and cardinality preferences; a bare mutation does not promise a complete resource.',evidence,details:'../supabase-surfaces.md'});
}
for(const [action,contract]of Object.entries(authContracts)){
 assert.ok(discovered.auth.has(action),`Missing actual Auth use: ${action}`);
 append({group:'auth',method:contract.method,endpoint:contract.path,action,title:`Supabase Auth ${action}`,access:action==='signInWithPassword'||action==='signUp'||action==='resetPasswordForEmail'?'Project client configuration and Auth/provider policy; no existing user session is assumed.':'Use the current SDK session or exact verification exchange permitted by the caller; never use service credentials in a client.',request:contract.input,response:contract.output,evidence:discovered.auth.get(action),details:'../authentication.md'});
}
const storageWire={upload:['POST','/storage/v1/object/'],download:['GET','/storage/v1/object/'],createSignedUrl:['POST','/storage/v1/object/sign/'],info:['GET','/storage/v1/object/info/'],remove:['DELETE','/storage/v1/object/']};
for(const key of selectedStorage){
 assert.ok(discovered.storage.has(key),`Missing actual Storage use: ${key}`);
 const [resource,action]=key.split(':');const [method,prefix]=storageWire[action];
 append({group:'storage',method,endpoint:prefix+resource+(action==='remove'?'':'/{objectPath}'),resource,action,title:`${action} ${resource}`,access:'Authenticated object/bucket policies apply; receiving QR, task/chat/proof media, identity evidence and finance receipts have different readers.',request:action==='upload'?'Authorized object path, validated nonempty binary file, MIME type and upload options. Follow exact feature limits and owner/path structure.':action==='remove'?'Array of authorized object paths. SDK encodes these as prefixes in the DELETE request body; do not delete unrelated files.':action==='createSignedUrl'?'Authorized object path and expiresIn seconds; signed URLs are temporary bearer access and must not be persisted as identifiers.':'Authorized object path. info returns object metadata; download returns file content, not an application record.',response:action==='upload'?'SDK uploaded object path/id metadata or error. Upload does not save task/chat/profile metadata automatically.':action==='createSignedUrl'?'SDK signedUrl or error; handle expiration by requesting new authorized access.':action==='info'?'SDK file metadata or error; existence/size comparison is not proof of task or message completion.':action==='download'?'SDK Blob or error; release local object URLs when no longer needed.':'SDK removed object information or error; maintain consistent application references and avoid destructive blind retries.',evidence:discovered.storage.get(key),details:'../supabase-surfaces.md'});
}
assert.equal(entries.length,120,'Catalog edition must contain exactly 120 source-observed operations; review source/schema changes rather than padding.');
assert.equal(new Set(entries.map(e=>`${e.method} ${e.endpoint}`)).size,120,'Duplicate wire method/path counted twice.');
const counts=Object.fromEntries(['http','rpc','postgrest','auth','storage'].map(g=>[g,entries.filter(e=>e.group===g).length]));
const encode=file=>file.replace(/\(/g,'%28').replace(/\)/g,'%29');
const source=e=>`[${e.file}:${e.line}](../../../${encode(e.file)}#L${e.line})`;
const cell=x=>String(x).replace(/\|/g,'\\|').replace(/\r?\n/g,' ');
const files=new Map();
const labels={http:'Taskro integration HTTP',rpc:'Transactional database commands',postgrest:'Direct database record operations',auth:'Authentication operations',storage:'Media and object storage operations'};
for(const [group,label]of Object.entries(labels)){
 const lines=[`# ${label}`,'','[120-operation index](README.md) · [API handbook](../README.md) · [Error recovery](../errors-and-retries.md)','','These operations are observed in checked-in code/migrations. They are not newly implemented endpoints or proof of live deployment/provider permissions. Examples below are source excerpts with application variables, not standalone requests with supplied credentials.',''];
 for(const e of entries.filter(e=>e.group===group)){
  lines.push(`## ${e.id} — ${e.title}`,'',`**${e.method} \`${e.endpoint}\`**`,'',`**Access:** ${e.access}`,'','### Inputs and behavior','',e.request,'','### Result and recovery','',e.response,'','Inspect `{data,error}` or the specific HTTP response before showing success. For ambiguous writes, read authoritative state before retrying. Never assume a zero-row response proves global nonexistence or that a successful transport confirms payment, assignment, or completion.','',`[Detailed contract / service guide](${e.details})`,'','### Source evidence','',...e.evidence.map(ref=>`- ${source(ref)}`),'');
  if(e.evidence[0].expression)lines.push('Representative application query (variables belong to the feature shown in the source link):','','```ts',e.evidence[0].expression,'```','');
  if(group==='rpc')lines.push('Follow the linked endpoint page for exact argument/default tables, overloads, cURL and JavaScript request shapes, SQL guards and result-schema gaps.','');
 }
 files.set(`${group}.md`,lines.join('\n'));
}
const excludedStorage=[...discovered.storage.keys()].filter(k=>!selectedStorage.includes(k)).sort();
const catalog={title:'Taskro 120 source-observed operational API catalog',edition:1,count:entries.length,counts,counting:'Unique method + wire-path templates. No SDK-only local helpers, duplicate call sites, RPC overloads, documentation routes, or framework-generated methods count toward 120.',scope:'Curated operational source inventory, not a live endpoint certification or an exhaustive provider API specification.',sourceInventory:{scannedFiles:discovered.scannedFiles,tableActionPairs:discovered.tables.size,authNetworkMethods:discovered.auth.size,storageRemotePairs:discovered.storage.size,additionalStoragePairsNotCounted:excludedStorage},operations:entries};
files.set('catalog.json',JSON.stringify(catalog,null,2)+'\n');
files.set('README.md',[
 '<p align="center"><img src="../../../apps/mobile/assets/brand/taskro-logo.png" alt="Taskro — You task, we take care" width="300"></p>','',
 '# Taskro: 120 operational API operations','',
 '**A curated catalog of 120 source-observed method/path operations across the existing Taskro and Supabase integrations.** Every numbered entry has source evidence, inputs, access requirements, result/recovery notes and a linked detailed contract or source query. No new business endpoint is created by writing this documentation, and none is labeled live-tested.','',
 '| Group | Operations | Reference |','| --- | ---: | --- |',...Object.keys(labels).map(g=>`| ${labels[g]} | ${counts[g]} | [${g} guide](${g}.md) |`),'| **Total** | **120** | [Machine-readable catalog](catalog.json) |','',
 '## Counting and verification','',
 'One unique HTTP method plus path template counts once. A query with different filters, a second caller/audience, alternate Places modes, another call site, an RPC overload, or a repeated request does not add another operation. Auth and Storage paths are managed Supabase interfaces invoked by current code, not custom Next.js handlers. Table reads and writes remain subject to grants/RLS and current state.','',
 'The six documentation-delivery routes, automatic HEAD/OPTIONS, SDK-local session helpers, public-URL formatting helpers and Realtime subscription management are outside this 120-operation count. See [documentation delivery](../http/documentation.md) and [Realtime/service boundaries](../supabase-surfaces.md).','',
 `The AST inventory additionally observes ${excludedStorage.length} quote-proposal storage pairs (${excludedStorage.map(k=>'`'+k+'`').join(', ')}). They are outside this curated edition, remain source-visible, and are covered by the general Storage contract; this catalog does not claim to enumerate every provider capability.`,'',
 'Source-observed means a handler, migration or application SDK call exists. It does not establish remote migration parity, account membership, provider authorization, externally reachable service paths, delivery, settlement, or device acceptance. No production records or credentials are read during generation.','',
 '## Complete numbered index','',
 '| ID | Operation | Purpose |','| --- | --- | --- |',...entries.map(e=>`| [${e.id}](${e.group}.md#${e.id.toLowerCase()}--${e.title.toLowerCase().replace(/[^a-z0-9 _-]/g,'').replace(/ /g,'-')}) | \`${e.method} ${e.endpoint}\` | ${cell(e.title)} |`),'',
 '## Maintain this edition','',
 'Run `npm run docs:generate` after reviewing API or query changes; run `npm run docs:check` before publishing. The generator verifies source evidence and the exact 120 unique method/path count, and fails on drift. Review new functionality explicitly rather than inventing entries to maintain a target count.','',
].join('\n'));
const args=process.argv.slice(2);assert.ok(args.every(a=>a==='--check'),'Usage: node scripts/generate-operational-catalog.mjs [--check]');
if(args.includes('--check')){
 assert.deepEqual((await readdir(out)).sort(),[...files.keys()].sort(),'Operational catalog file inventory drift');
 for(const [file,body]of files)assert.equal(await readFile(path.join(out,file),'utf8'),body,`Stale catalog: ${file}`);
}else{await mkdir(out,{recursive:true});for(const [file,body]of files)await writeFile(path.join(out,file),body);}
console.log(`${args.includes('--check')?'Verified':'Generated'} ${entries.length} unique source-observed operational method/path entries: ${JSON.stringify(counts)}.`);
