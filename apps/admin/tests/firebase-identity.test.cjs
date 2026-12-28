const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const ts=require('typescript');
const api={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(require('node:path').join(__dirname,'../lib/firebase-identity.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:api,Date,Error});
const now=Date.now();
const token={uid:'firebase-user',auth_time:Math.floor(now/1000),firebase:{sign_in_provider:'google.com'},email:' Person@Example.com ',email_verified:true,name:'Test Person'};
test('only verified Google email and fresh identity claims can select an email account',()=>{
  const login=api.verifiedFirebaseLogin(token,now);assert.equal(login.email,'person@example.com');assert.equal(login.phone,null);
  assert.throws(()=>api.verifiedFirebaseLogin({...token,email_verified:false},now));
  assert.throws(()=>api.verifiedFirebaseLogin({...token,firebase:{sign_in_provider:'password'}},now));
  assert.throws(()=>api.verifiedFirebaseLogin({...token,auth_time:Math.floor(now/1000)-601},now));
});
test('phone identities cannot supply an email claim to impersonate an email account',()=>{
  const phone={...token,firebase:{sign_in_provider:'phone'},phone_number:'+919876543210'};
  const login=api.verifiedFirebaseLogin(phone,now);assert.equal(login.email,null);assert.equal(login.phone,'+919876543210');
  assert.throws(()=>api.verifiedFirebaseLogin({...phone,phone_number:'+12125550100'},now));
  assert.throws(()=>api.verifiedFirebaseLogin({...phone,phone_number:'+915876543210'},now));
});
test('only customer and hero signup roles are permitted',()=>{
  assert.equal(api.requestedRole('hero'),'hero');assert.equal(api.requestedRole('customer'),'customer');
  for(const role of ['admin','super_admin',null,{}])assert.throws(()=>api.requestedRole(role));
});
