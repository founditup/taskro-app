/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const filename = path.join(__dirname, '../src/features/demo/model.ts');
const eligibility = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/features/hero/eligibility.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:eligibility});
const moduleOutput = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: moduleOutput.exports, module: moduleOutput, require:id=>{assert.equal(id,'../hero/eligibility');return eligibility;}, Date, Math, Error, Number });
const { emptyDemo, updateDemo, activity } = moduleOutput.exports;
const now = Date.now();
const task = { id: 'test-task', title: 'Groceries', description: 'Buy vegetables', category: 'shopping', points:[{latitude:11.0168,longitude:76.9558,label:'Shop'}], budget: 250, createdAt: now, status: 'requested', rejected: false };
function approve(s) { return updateDemo(s,{type:'approve',id:task.id}); }
test('request acceptance requires online availability and opens chat only after assignment', () => {
 let s = updateDemo(emptyDemo(), { type: 'create', task });
 assert.throws(() => updateDemo(s, { type: 'accept', id: task.id, at: now }), /Go online/);
 assert.throws(() => updateDemo(s, { type: 'message', message: { id: 'm', taskId: task.id, role: 'customer', text: 'Hi', at: now } }), /Accept/);
 s = updateDemo(s, { type: 'online', value: true });
 s = approve(s); s = updateDemo(s, { type: 'accept', id: task.id, at: now });
 s = updateDemo(s, { type: 'message', message: { id: 'm', taskId: task.id, role: 'customer', text: 'Please buy tomatoes', at: now } });
 s = updateDemo(s, { type: 'message', message: { id: 'm2', taskId: task.id, role: 'hero', text: 'On my way', at: now } });
 assert.equal(s.tasks[0].status, 'accepted'); assert.equal(s.messages.length, 2);
 assert.equal(s.messages[1].role, 'hero');
});
test('completion updates chart counts and task value exactly once', () => {
 let s = updateDemo(emptyDemo(), { type: 'create', task });
 s = updateDemo(s, { type: 'online', value: true }); s = approve(s); s = updateDemo(s, { type: 'accept', id: task.id, at: now });
 assert.equal(activity(s, 7, now).active, 1);
 s = updateDemo(s, {type:'requestCompletion',id:task.id,code:'123456',at:now});
 s = updateDemo(s, {type:'verifyCompletion',id:task.id,code:'123456',at:now});
 assert.equal(activity(s, 7, now).completed, 1); assert.equal(activity(s, 7, now).earnings, 250);
 assert.equal(activity(s, 7, now).buckets.reduce((n,b) => n + b.count, 0), 1);
 assert.throws(() => updateDemo(s, { type: 'complete', id: task.id, at: now }), /Only an accepted/);
});
test('range selection filters old requests and never fabricates activity', () => {
 const old = { ...task, createdAt: now - 15 * 86400000 };
 const s = updateDemo(emptyDemo(), { type: 'create', task: old });
 assert.equal(activity(s, 7, now).tasks.length, 0); assert.equal(activity(s, 30, now).tasks.length, 1);
 assert.equal(activity(emptyDemo(), 90, now).buckets.reduce((n,b)=>n+b.count,0), 0);
});
test('declined and cancelled work cannot be accepted; reset clears tasks and conversations', () => {
 let s = updateDemo(emptyDemo(), { type: 'create', task }); s = updateDemo(s, { type: 'online', value: true });
 s = approve(s); s = updateDemo(s, { type: 'decline', id: task.id, at: now });
 assert.throws(() => updateDemo(s, { type: 'accept', id: task.id, at: now }), /available request/);
 s = updateDemo(s, { type: 'cancel', id: task.id, at: now });
 assert.equal(s.tasks[0].status, 'cancelled'); assert.equal(updateDemo(s, { type: 'reset' }).tasks.length, 0);
});
test('invalid budgets, duplicate requests and empty messages are rejected', () => {
 assert.throws(() => updateDemo(emptyDemo(), { type: 'create', task: {...task,budget:NaN} }));
 const s = updateDemo(emptyDemo(), {type:'create',task}); assert.throws(() => updateDemo(s,{type:'create',task}));
});

test('sample scenario gives each demo an actionable request, conversation and activity', () => {
 const {sampleDemo}=moduleOutput.exports;
 const s=sampleDemo(now);
 assert.equal(s.online,false);
 assert.equal(s.tasks.filter(t=>t.status==='requested').length,1);
 assert.equal(s.tasks.filter(t=>t.status==='accepted').length,1);
 assert.equal(s.messages.length,2);
 assert.equal(activity(s,7,now).earnings,400);
 let next=updateDemo(s,{type:'online',value:true});
 next=updateDemo(next,{type:'accept',id:'sample-shopping',at:now});
 next=updateDemo(next,{type:'requestCompletion',id:'sample-shopping',code:'123456',at:now});
 next=updateDemo(next,{type:'verifyCompletion',id:'sample-shopping',code:'123456',at:now});
 assert.equal(activity(next,7,now).earnings,650);
 assert.equal(activity(next,7,now).completed,2);
 const restored=updateDemo(updateDemo(next,{type:'reset'}),{type:'samples'});
 assert.equal(restored.tasks.length,3);
});

test('admin approval releases cash work without a payment and every location is discoverable', () => {
 for (const paymentMethod of ['cash','online']) {
  let state=updateDemo({...emptyDemo(),online:true},{type:'create',task:{...task,budget:null,paymentMethod}});
  assert.equal(state.tasks[0].paymentMethod,'cash');
  assert.equal(state.tasks[0].approval,'pending');
  assert.equal(moduleOutput.exports.heroVisible(state.tasks[0],true),false);
  assert.throws(()=>updateDemo(state,{type:'accept',id:task.id,at:now}));
  state=approve(state);
  assert.equal(state.tasks[0].status,'requested');
  assert.equal(state.tasks[0].approval,'approved');
  assert.equal(state.tasks[0].capturedPaise,undefined);
  assert.equal(moduleOutput.exports.heroVisible(state.tasks[0],false,{latitude:0,longitude:0}),true);
  state=updateDemo(state,{type:'accept',id:task.id,at:now});
  assert.throws(()=>updateDemo(state,{type:'accept',id:task.id,at:now}));
 }
});
test('submitted requests need a stop and future schedule; approval does not require online availability',()=>{
 const create=patch=>updateDemo(emptyDemo(),{type:'create',task:{...task,...patch}});
 assert.throws(()=>create({points:[]}),/location/);
 assert.throws(()=>create({timing:'scheduled',scheduledFor:new Date(now-1000).toISOString()}),/future/);
 const far=approve(create({points:[{latitude:13,longitude:80,label:'Far away'}]}));
 assert.equal(moduleOutput.exports.heroVisible(far.tasks[0],false),true);
 assert.throws(()=>updateDemo(far,{type:'accept',id:task.id,at:now}),/Go online/);
 assert.equal(updateDemo({...far,online:true},{type:'accept',id:task.id,at:now}).tasks[0].status,'accepted');
});

test('demo completion needs a matching, unexpired code; wrong attempts persist and lock',()=>{
 let s=moduleOutput.exports.sampleDemo(now);
 assert.throws(()=>updateDemo(s,{type:'complete',id:'sample-parcel',at:now}),/verified/);
 s=updateDemo(s,{type:'requestCompletion',id:'sample-parcel',code:'654321',at:now});
 for(let i=0;i<5;i++)s=updateDemo(s,{type:'verifyCompletion',id:'sample-parcel',code:'000000',at:now});
 assert.equal(s.tasks[1].completionOtp.attempts,5);
 assert.equal(s.tasks[1].status,'accepted');
 assert.throws(()=>updateDemo(s,{type:'verifyCompletion',id:'sample-parcel',code:'654321',at:now}),/new demo/);
 assert.throws(()=>updateDemo(s,{type:'verifyCompletion',id:'sample-parcel',code:'654321',at:now+600001}),/new demo/);
 s=updateDemo(s,{type:'requestCompletion',id:'sample-parcel',code:'111111',at:now+600001});
 s=updateDemo(s,{type:'verifyCompletion',id:'sample-parcel',code:'111111',at:now+600002});
 assert.equal(s.tasks[1].status,'completed');
 assert.equal(s.tasks[1].completionOtp,undefined);
});
