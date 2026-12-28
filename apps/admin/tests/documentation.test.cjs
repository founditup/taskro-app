const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const admin = path.resolve(__dirname, '..');
const root = path.resolve(admin, '../..');
function load(name) {
 const exports = {};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(admin, 'lib/documentation', name), 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText, {exports});
 return JSON.parse(JSON.stringify(exports));
}
test('published contracts are valid OpenAPI and contain no embedded credentials', async () => {
 const {validate} = await import('@scalar/openapi-parser');
 const http = load('openapi-http.ts').httpSpec;
 const rpc = JSON.parse(fs.readFileSync(path.join(admin, 'lib/documentation/openapi-rpc.json')));
 for (const spec of [http, rpc]) {
  const result = await validate(spec);
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.doesNotMatch(JSON.stringify(spec), /AIza[\w-]{25,}|vcp_[\w-]{20,}|sb_secret_[\w-]+|eyJ[\w-]{20,}\.[\w-]+\.[\w-]+/);
 }
});
test('HTTP reference covers every explicitly implemented API handler', () => {
 const spec = load('openapi-http.ts').httpSpec;
 function walk(dir) {return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
 for (const file of walk(path.join(admin,'app/api')).filter(f=>f.endsWith('/route.ts'))) {
  const route = '/' + path.relative(path.join(admin,'app'),path.dirname(file)).split(path.sep).join('/');
  const methods = [...fs.readFileSync(file,'utf8').matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|OPTIONS|PUT|PATCH|DELETE)\b/g)].map(m=>m[1].toLowerCase());
  assert.ok(spec.paths[route], `Undocumented route: ${route}`);
  assert.deepEqual(Object.keys(spec.paths[route]).filter(k=>methods.includes(k)).sort(), methods.sort());
 }
});
test('all role guides match their downloadable source and internal guide links resolve', () => {
 const guides = load('guides.ts').guides;
 assert.equal(guides.length,8);
 const slugs = new Set(guides.map(g=>g.slug));
 for (const guide of guides) {
  assert.equal(guide.body.trim(), fs.readFileSync(path.join(root,'docs/handbook',guide.slug+'.md'),'utf8').trim());
  for (const match of guide.body.matchAll(/\]\(\/docs\/([a-z-]+)(?:#[^)]*)?\)/g)) {
   assert.ok(slugs.has(match[1]) || ['api','rpc'].includes(match[1]), `Broken guide link: ${match[1]}`);
  }
 }
});
