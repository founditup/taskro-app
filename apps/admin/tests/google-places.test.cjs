const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const path = require('node:path');
function route(key, fetch) {
  const exports = {};
  const source = fs.readFileSync(path.join(__dirname, '../app/api/places/route.ts'), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText, {
    exports, process:{env:{GOOGLE_MAPS_SERVER_API_KEY:key}}, URL, URLSearchParams, AbortSignal, fetch,
    require: () => ({NextResponse:{json:(body,options={})=>({body,...options})}}),
  });
  return (query, params={}) => exports.GET({headers:{get:()=> 'https://taskroapp-eta.vercel.app'},nextUrl:new URL('https://example.com/api/places?'+new URLSearchParams({q:query,...params}))});
}
test('missing server key fails explicitly without attempting another provider',async()=>{
 const get=route(undefined,()=>{throw Error('unexpected fetch');});
 const result=await get('Gandhinagar');assert.equal(result.status,503);assert.equal(result.body.code,'GOOGLE_SERVER_KEY_MISSING');
});
test('Google denial is surfaced without upstream secret or fallback',async()=>{
 const result=await route('private-key',async url=>{
 assert.equal(url.hostname,'maps.googleapis.com');return {ok:true,json:async()=>({status:'REQUEST_DENIED',error_message:'private-key'})};
 })('Gandhinagar');assert.equal(result.status,503);assert.equal(result.body.code,'GOOGLE_LOOKUP_DENIED');assert.ok(!JSON.stringify(result).includes('private-key'));
});
test('Google results preserve exact pin coordinates and drop malformed locations',async()=>{
 const result=await route('private-key',async()=>({ok:true,json:async()=>({status:'OK',results:[
 {place_id:'google-id',formatted_address:'Gandhinagar, Coimbatore',geometry:{location:{lat:11.1234567,lng:76.9876543}}},
 {place_id:'bad',formatted_address:'Bad',geometry:{location:{lat:91,lng:77}}}
 ]})}))('Gandhinagar');
 assert.equal(result.body.places.length,1);assert.equal(result.body.places[0].latitude,11.1234567);assert.equal(result.body.places[0].id,'google-id');
});

test('autocomplete uses Places New and keeps coordinates unresolved until selection',async()=>{
 const result=await route('private-key',async(url,options)=>{
 assert.equal(url,'https://places.googleapis.com/v1/places:autocomplete');
 assert.deepEqual(JSON.parse(options.body).includedRegionCodes,['in']);
 assert.equal(options.headers['X-Goog-Api-Key'],'private-key');
 return {ok:true,json:async()=>({suggestions:[{placePrediction:{placeId:'google-id',text:{text:'Saravanampatti, Coimbatore'},structuredFormat:{mainText:{text:'Saravanampatti'}}}}]})};
 })('Saravan',{mode:'autocomplete'});
 assert.equal(result.body.places[0].id,'google-id');
 assert.equal(result.body.places[0].latitude,undefined);
 assert.ok(!JSON.stringify(result).includes('private-key'));
});
test('details resolves only the selected place with exact coordinates',async()=>{
 const get=route('private-key',async(url,options)=>{
 assert.match(url,/\/places\/google-id\?/);
 assert.equal(options.headers['X-Goog-FieldMask'],'id,formattedAddress,location');
 return {ok:true,json:async()=>({id:'google-id',formattedAddress:'Saravanampatti, Coimbatore',location:{latitude:11.08001,longitude:77.02002}})};
 });
 const result=await get('',{place_id:'google-id'});
 assert.equal(result.body.place.latitude,11.08001);
 assert.equal(result.body.place.longitude,77.02002);
 assert.equal((await get('',{place_id:'../other'})).status,400);
});
