import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { discoverOperations } from '../lib/operation-source-inventory.mjs';

async function fixture(t, sources) {
 const root=await mkdtemp(path.join(os.tmpdir(),'taskro-api-inventory-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 for(const dir of ['apps/mobile/src','apps/mobile/app','apps/admin/components','apps/admin/lib','apps/admin/app/api'])await mkdir(path.join(root,dir),{recursive:true});
 for(const [file,text]of Object.entries(sources))await writeFile(path.join(root,file),text);
 return root;
}
test('one mutation with a return projection is not counted as an extra read',async t=>{
 const root=await fixture(t,{'apps/mobile/src/queries.ts':`
 db.from('tasks').insert(payload).select('id').single();
 db.from('tasks').select('id').eq('id',taskId);
 db.from('tasks').select('id').limit(20);
 db.auth.getSession(); db.auth.onAuthStateChange(listener); db.auth.getUser();
 `});
 const result=await discoverOperations(root);
 assert.deepEqual([...result.tables.keys()],['tasks:insert','tasks:select']);
 assert.equal(result.tables.get('tasks:select').length,2);
 assert.deepEqual([...result.auth.keys()],['getUser']);
 assert.match(result.tables.get('tasks:insert')[0].expression,/insert\(payload\).*select/);
});
test('storage constants and aliases resolve without inventing dynamic buckets',async t=>{
 const root=await fixture(t,{
 'apps/mobile/src/media.ts':`
 const BUCKET='task-chat-media';
 const bucket=db.storage.from(BUCKET);
 bucket.upload(path,bytes); bucket.info(path);
 db.storage.from(BUCKET).createSignedUrl(path,60);
 function dynamic(name){return db.storage.from(name).upload(path,bytes);}
 db.storage.from('avatars').getPublicUrl(path);
 `,
 'apps/admin/lib/other.ts':`const BUCKET='offline-payment-proofs'; db.storage.from(BUCKET).download(path);`,
 });
 const result=await discoverOperations(root);
 assert.deepEqual([...result.storage.keys()].sort(),['offline-payment-proofs:download','task-chat-media:createSignedUrl','task-chat-media:info','task-chat-media:upload']);
 assert.equal(result.tables.size,0);
 assert.ok(result.storage.get('task-chat-media:upload')[0].line>0);
 assert.deepEqual([...result.storage], [...(await discoverOperations(root)).storage]);
});
test('test fixtures and generated documentation do not inflate the inventory',async t=>{
 const root=await fixture(t,{
 'apps/mobile/src/live.ts':`db.from('profiles').select('id');`,
 'apps/mobile/src/live.test.ts':`db.from('fictional').insert({});`,
 });
 await mkdir(path.join(root,'apps/admin/lib/documentation'),{recursive:true});
 await writeFile(path.join(root,'apps/admin/lib/documentation/example.ts'),`db.from('not_an_application_call').select('*');`);
 const result=await discoverOperations(root);
 assert.deepEqual([...result.tables.keys()],['profiles:select']);
});
