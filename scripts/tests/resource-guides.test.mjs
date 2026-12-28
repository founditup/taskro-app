import test from 'node:test';
import assert from 'node:assert/strict';
import {observedInputs} from '../generate-resource-guides.mjs';

test('extracts fields, predicates, cardinality and projection without inventing required keys',()=>{
 const rows=observedInputs(`db.from('profiles').update({avatar_path:path,...values}).eq('id',owner).select('id').single()`);
 assert.ok(rows.some(r=>r.kind==='Observed body field'&&r.name==='avatar_path'&&r.value==='path'));
 assert.ok(rows.some(r=>r.kind==='Feature-supplied fields'&&r.value==='...values'));
 assert.ok(rows.some(r=>r.kind==='Query predicate'&&r.name==='eq'&&r.value.includes('owner')));
 assert.ok(rows.some(r=>r.kind==='Result projection'&&r.value==="'id'"));
 assert.ok(rows.some(r=>r.kind==='Result cardinality'&&r.name==='single'));
 assert.ok(rows.every(r=>!Object.hasOwn(r,'required')));
});
test('preserves dynamic feature bodies rather than guessing a row schema',()=>{
 const rows=observedInputs(`client.from('tasks').insert(payload).select('*').maybeSingle()`);
 assert.ok(rows.some(r=>r.kind==='Feature-supplied body'&&r.value==='payload'));
 assert.equal(rows.filter(r=>r.kind==='Observed body field').length,0);
});
test('records Storage expiry arguments and session-derived Auth input',()=>{
 assert.deepEqual(observedInputs(`storage.createSignedUrl(path,300)`).map(r=>r.value),['path','300']);
 assert.deepEqual(observedInputs(`db.auth.getUser()`),[{kind:'Session-derived input',name:'getUser',value:'Current configured SDK session'}]);
});
