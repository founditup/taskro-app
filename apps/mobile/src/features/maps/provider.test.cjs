/* global __dirname */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), vm = require('node:vm');
test('active maps use Google address search and only explicitly configured routing', async () => {
 const exports = {}; let routeOptions;
 const searchGoogleAddresses=()=>[];
 const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,'provider.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 vm.runInNewContext(code,{exports,process:{env:{}},require(id){if(id==='./googleAddress') return {searchGoogleAddresses};assert.equal(id,'./openServices');return {fetchOpenRoute:async (_,o)=>{routeOptions=o;return null;}};}});
 assert.equal(exports.hasMapProvider,true);assert.equal(exports.searchPlaces,searchGoogleAddresses);
 assert.equal(await exports.fetchDrivingRoute([]),null);assert.equal(routeOptions.endpoint,undefined);
});
