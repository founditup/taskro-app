import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
const root=resolve(import.meta.dirname,'..');
const env=Object.fromEntries((await readFile(resolve(root,'apps/mobile/.env.local'),'utf8')).split(/\r?\n/).filter(x=>/^[A-Z_]+=/.test(x)).map(x=>{const i=x.indexOf('=');return [x.slice(0,i),x.slice(i+1).replace(/^['"]|['"]$/g,'')];}));
const account=(await readFile(resolve(root,'outputs/taskro-accounts-2026-10-11.txt'),'utf8')).match(/(?:^|\n)Super admin\nLogin: ([^\n]+)\nPassword: ([^\n]+)/);assert.ok(account);
const db=createClient(env.EXPO_PUBLIC_SUPABASE_URL,env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const signed=await db.auth.signInWithPassword({email:account[1],password:account[2]});assert.equal(signed.error,null);const admin=signed.data.user.id;
try {
 const membership=await db.from('admin_memberships').select('role').eq('user_id',admin);assert.equal(membership.error,null);assert.ok(membership.data.some(x=>x.role==='super_admin'));
 const previous=await db.from('home_content').select('*').eq('audience','customer');assert.equal(previous.error,null);
 await mkdir(resolve(root,'outputs/requirements-2026-10-29'),{recursive:true});await writeFile(resolve(root,'outputs/requirements-2026-10-29/content-before.json'),JSON.stringify(previous.data,null,2),{flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e;});
 const spec=[
 {key:'everyday',kind:'hero',category:'shopping',file:'onboarding-customer-v3.jpg',headline:'Your day.\nA little easier.',subtitle:'Shopping, errands and home help. Choose the task; find a helping hand.'},
 {key:'assistant',kind:'hero',category:'assistant',file:'assistant-v2.jpg',headline:'A hand with\nyour everyday.',subtitle:'Appointments, to-do lists and personal assistance, arranged around you.'},
 {key:'custom',kind:'hero',category:'custom',file:'custom-v2.jpg',headline:'Your task.\nThe right person.',subtitle:'Need something different? Describe it, compare quotes and choose your TaskHero.'},
 {key:'neighbourhood',kind:'promotion',category:'custom',file:'onboarding-hero-v3.jpg',headline:'Skilled people. Local know-how.',subtitle:'Explore independent businesses and services in your neighbourhood.'},
 ];const saved=[];
 for(const [i,s] of spec.entries()){
  const old=previous.data.find(x=>x.body?.attrs?.campaign_key===`refresh-20261029-${s.key}`) || (i === 0 ? previous.data.find(x=>x.kind==='hero') : undefined);
  let image=old?.image_path;
  if(!image){image=`cms/${admin}/${crypto.randomUUID()}.jpg`;const uploaded=await db.storage.from('campaigns').upload(image,await readFile(resolve(root,'apps/mobile/assets/illustrations',s.file)),{contentType:'image/jpeg',upsert:false});assert.equal(uploaded.error,null);}
  const payload={audience:'customer',kind:i===0?'hero':'promotion',headline:s.headline,subtitle:s.subtitle,body:{type:'doc',attrs:{...(s.kind==='hero'?{placement:'hero'}:{}),booking_category:s.category,campaign_key:`refresh-20261029-${s.key}`},content:[{type:'paragraph'}]},image_path:image,background_hex:'#123c2c',cta_label:s.kind==='promotion'?'Explore services':'Book a TaskHero',cta_target:s.kind==='promotion'?'services':'book',sort_order:(i+1)*10,is_published:true,updated_by:admin};
  const {audience: _audience,kind: _kind,...editable}=payload;
  const res=old?await db.from('home_content').update(editable).eq('id',old.id).select('id,image_path').single():await db.from('home_content').insert({...payload,created_by:admin}).select('id,image_path').single();assert.equal(res.error,null);saved.push(res.data);
 }
 // Retire only earlier stock campaigns produced by this workspace; preserve custom admin content.
 const stock=['One task.\nOne less\nthing to do.','Your list.\nA little\nmore time.','Your task.\nYour way.'];
 const retire=previous.data.filter(x=>stock.includes(x.headline)&&x.created_by===admin&&!saved.some(s=>s.id===x.id));
 if(retire.length){const res=await db.from('home_content').update({is_published:false,updated_by:admin}).in('id',retire.map(x=>x.id)).eq('created_by',admin);assert.equal(res.error,null);}
 const verified=await db.from('home_content').select('id,kind,headline,image_path,is_published').in('id',saved.map(x=>x.id));assert.equal(verified.error,null);assert.equal(verified.data.length,4);assert.ok(verified.data.every(x=>x.is_published&&x.image_path));
 await writeFile(resolve(root,'outputs/requirements-2026-10-29/content-published.json'),JSON.stringify(verified.data,null,2));console.log('PASS: four editable image campaigns published; prior stock campaigns retained as drafts.');
}finally{await db.auth.signOut({scope:'local'});}
