const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
const out={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(require('node:path').join(__dirname,'../lib/task-emails.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:out,fetch,AbortSignal});
const job={id:'job-id',lease_token:'lease',recipient_email:'delivered@resend.dev',template:'customer_submitted',payload:{task_number:'TK-TEST',title:'Test task'}};
function database(finish=true){const calls=[];return {calls,rpc:async(name,args)=>{calls.push([name,args]);return name==='claim_task_emails'?{data:[job]}:{data:finish};}};}
test('provider acceptance is acknowledged with lease and stable idempotency key',async()=>{const db=database();let request;const result=await out.deliverTaskEmails(db,{apiKey:'test',from:'test@example.com'},async(url,options)=>{request=options;return Response.json({id:'email-id'});});assert.equal(result.accepted,1);assert.equal(request.headers['Idempotency-Key'],'taskro-task-email/job-id');assert.equal(db.calls[1][1].p_lease,'lease');assert.equal(db.calls[1][1].p_provider_id,'email-id');});
test('rate limit and network ambiguity retry without marking sent',async()=>{for(const send of [async()=>new Response('',{status:429}),async()=>{throw Error('timeout');}]){const db=database();await out.deliverTaskEmails(db,{apiKey:'test',from:'test@example.com'},send);assert.equal(db.calls[1][1].p_provider_id,null);assert.equal(db.calls[1][1].p_permanent,false);}});
test('invalid recipient permanently fails and failed acknowledgement surfaces',async()=>{const db=database();await out.deliverTaskEmails(db,{apiKey:'test',from:'test@example.com'},async()=>new Response('',{status:422}));assert.equal(db.calls[1][1].p_permanent,true);await assert.rejects(out.deliverTaskEmails(database(false),{apiKey:'test',from:'test@example.com'},async()=>Response.json({id:'mail'})));});
