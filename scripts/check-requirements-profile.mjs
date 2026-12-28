import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import assert from 'node:assert/strict';
const env=Object.fromEntries((await readFile(new URL('../apps/mobile/.env.local',import.meta.url),'utf8')).split(/\r?\n/).filter(x=>/^[A-Z_]+=/.test(x)).map(x=>{const i=x.indexOf('=');return[x.slice(0,i),x.slice(i+1).replace(/^['"]|['"]$/g,'')];}));
const accounts=await readFile(new URL('../outputs/taskro-accounts-2026-10-11.txt',import.meta.url),'utf8');
for(const label of ['Customer','TaskHero']){
 const m=accounts.match(new RegExp(`(?:^|\\n)${label}\\nLogin: ([^\\n]+)\\nPassword: ([^\\n]+)`));assert.ok(m);
 const db=createClient(env.EXPO_PUBLIC_SUPABASE_URL,env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 let original;
 try{
  const sign=await db.auth.signInWithPassword({email:m[1],password:m[2]});assert.equal(sign.error,null);const id=sign.data.user.id;
  const read=await db.from('profiles').select('id,full_name,phone,role').eq('id',id).single();assert.equal(read.error,null);original=read.data;
  const phone=original.phone || (label==='Customer'?'+919999000113':'+919999000114');
  const save=await db.from('profiles').update({full_name:original.full_name,phone}).eq('id',id).select('phone').single();assert.equal(save.error,null);assert.equal(save.data.phone,phone);
  if(label==='TaskHero'){const h=await db.from('hero_profiles').select('bio,service_radius_m,kyc_status').eq('user_id',id).single();assert.equal(h.error,null);assert.ok(h.data);}
  const denied=await db.from('home_content').update({headline:'unauthorized change'}).eq('id','00000000-0000-0000-0000-000000000000').select('id');assert.ok(denied.error || !denied.data?.length);
  console.log(`PASS ${label}: signed in, personal profile save/read, protected content checks.`);
 }finally{if(original){const restore=await db.from('profiles').update({full_name:original.full_name,phone:original.phone}).eq('id',original.id);assert.equal(restore.error,null);}await db.auth.signOut({scope:'local'});}
}
