#!/usr/bin/env node
// Offline, dependency-free source inventory. Only the two declared outputs are written.
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputs = ['apps/admin/lib/documentation/openapi-rpc.json', 'docs/reference/supabase-rpc.md'];
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const compact = s => s.replace(/\s+/g, ' ').trim();
const lineAt = (s, i) => s.slice(0, i).split('\n').length;

// Keep offsets intact while hiding comments and quoted/dollar-quoted regions.
// SQL bodies cannot masquerade as top-level CREATE, DROP or ACL statements.
function mask(sql, strings = true) {
  let out = '', i = 0;
  const hide = end => { out += sql.slice(i, end).replace(/[^\n]/g, ' '); i = end; };
  while (i < sql.length) {
    if (sql.startsWith('--', i)) { const e = sql.indexOf('\n', i); hide(e < 0 ? sql.length : e); }
    else if (sql.startsWith('/*', i)) {
      let depth = 1, j = i + 2;
      while (j < sql.length && depth) {
        if (sql.startsWith('/*', j)) { depth++; j += 2; }
        else if (sql.startsWith('*/', j)) { depth--; j += 2; }
        else j++;
      }
      if (depth) throw new Error('Unclosed SQL comment');
      hide(j);
    } else if (sql[i] === "'" || sql[i] === '"') {
      const q = sql[i]; let j = i + 1;
      while (j < sql.length) { if (sql[j++] === q) { if (sql[j] === q) j++; else break; } }
      if (strings) hide(j); else { out += sql.slice(i, j); i = j; }
    } else if (sql[i] === '$' && /^\$(?:[a-z_][\w]*)?\$/i.test(sql.slice(i))) {
      const tag = sql.slice(i).match(/^\$(?:[a-z_][\w]*)?\$/i)[0];
      const e = sql.indexOf(tag, i + tag.length);
      if (e < 0) throw new Error('Unclosed SQL dollar quote');
      if (strings) hide(e + tag.length); else { out += sql.slice(i, e + tag.length); i = e + tag.length; }
    } else out += sql[i++];
  }
  return out;
}
function statements(sql) {
  const hidden = mask(sql); const result = []; let start = 0;
  for (let i = 0; i <= sql.length; i++) if (i === sql.length || hidden[i] === ';') {
    const lead = hidden.slice(start, i).search(/\S/);
    if (lead >= 0) result.push({ sql: sql.slice(start + lead, i), line: lineAt(sql, start + lead) });
    start = i + 1;
  }
  return result;
}
function closing(s, start) {
  const hidden = mask(s); let depth = 0;
  for (let i = start; i < s.length; i++) {
    if (hidden[i] === '(') depth++;
    if (hidden[i] === ')' && --depth === 0) return i;
  }
  throw new Error(`Unbalanced SQL parentheses: ${s.slice(0, 100)}`);
}
function split(s) {
  if (!s.trim()) return [];
  const hidden = mask(s); const parts = []; let depth = 0, start = 0;
  for (let i = 0; i <= s.length; i++) {
    if (hidden[i] === '(' || hidden[i] === '[') depth++;
    if (hidden[i] === ')' || hidden[i] === ']') depth--;
    if (i === s.length || hidden[i] === ',' && depth === 0) { parts.push(s.slice(start, i).trim()); start = i + 1; }
  }
  return parts;
}
function sqlType(s) {
  s = compact(s).toLowerCase().replace(/\s*\[\s*\]/g, '[]').replace(/^(?:pg_catalog\.)/, '');
  const aliases = { int: 'integer', int4: 'integer', int8: 'bigint', int2: 'smallint', bool: 'boolean', 'character varying': 'varchar', decimal: 'numeric', float8: 'double precision', float4: 'real', 'timestamp with time zone': 'timestamptz', 'timestamp without time zone': 'timestamp' };
  if (s.endsWith('[]')) return `${sqlType(s.slice(0, -2))}[]`;
  return aliases[s] ?? s;
}
function argument(s, index = 0) {
  const d = /\bdefault\b|=/.exec(mask(s));
  const declaration = compact(d ? s.slice(0, d.index) : s);
  const m = declaration.match(/^(?:(inout|in|out|variadic)\s+)?([a-z_][\w]*)\s+(.+)$/i);
  if (!m) throw new Error(`Unsupported named argument: ${s}`);
  return { name: m[2], type: sqlType(m[3]), mode: (m[1] ?? 'in').toLowerCase(), ...(d ? { defaultSql: s.slice(d.index + d[0].length).trim() } : {}), index };
}
function target(s) {
  const m = s.trim().match(/^([a-z_][\w]*)\.([a-z_][\w]*)\s*\(/i);
  if (!m) throw new Error(`Unsupported function target: ${s}`);
  const open = s.indexOf('('), end = closing(s, open);
  const types = split(s.slice(open + 1, end)).map(sqlType);
  return `${m[1].toLowerCase()}.${m[2].toLowerCase()}(${types.join(',')})`;
}
function replay(files) {
  const functions = new Map(), enums = new Map(), dropped = [], gaps = [], unknownAcl = [];
  let definitions = 0;
  for (const file of files) for (const st of statements(file.sql)) {
    const s = mask(st.sql, false).trim(), trace = { file: file.file, line: st.line };
    let m;
    if ((m = s.match(/^create\s+type\s+([\w]+\.[\w]+)\s+as\s+enum\s*\(/i))) {
      const open = s.indexOf('('); enums.set(m[1], split(s.slice(open + 1, closing(s, open))).map(v => v.trim().slice(1, -1).replace(/''/g, "'")));
    } else if ((m = s.match(/^create\s+(or\s+replace\s+)?function\s+([\w]+)\.([\w]+)\s*\(/i))) {
      definitions++;
      const open = s.indexOf('('), end = closing(s, open);
      const args = split(s.slice(open + 1, end)).map(argument).filter(a => a.mode !== 'out');
      if (args.some(a => !['in', 'inout'].includes(a.mode))) throw new Error(`Unsupported argument mode in ${file.file}:${st.line}`);
      const signature = `${m[2]}.${m[3]}(${args.map(a => a.type).join(',')})`;
      const tail = s.slice(end + 1), returns = tail.match(/^\s*returns\s+([\s\S]*?)(?=\s+(?:language|as|stable|immutable|volatile|security|set)\b)/i);
      if (!returns) throw new Error(`Unparsed RETURNS: ${signature}`);
      const old = functions.get(signature);
      const header = mask(tail), bodyMatch = tail.match(/\bas\s+(\$(?:[a-z_][\w]*)?\$)([\s\S]*)\1\s*$/i);
      const body = bodyMatch?.[2] ?? '';
      const event = { ...trace, signature, action: old ? 'replace' : 'create' };
      functions.set(signature, { schema: m[2], name: m[3], signature, args, returns: compact(returns[1]),
        volatility: /\bimmutable\b/i.test(header) ? 'immutable' : /\bstable\b/i.test(header) ? 'stable' : 'volatile',
        security: /\bsecurity\s+definer\b/i.test(header) ? 'definer' : 'invoker', body,
        latest: event, history: [...(old?.history ?? []), event],
        // Null means not established in migrations; do not assume hosted default privileges.
        acl: old?.acl ?? { public: null, anon: null, authenticated: null, service_role: null }, aclHistory: old?.aclHistory ?? [],
      });
    } else if ((m = s.match(/^drop\s+function\s+(?:if\s+exists\s+)?([\s\S]*)$/i))) {
      for (const t of split(m[1].replace(/\s+(cascade|restrict)\s*$/i, ''))) {
        const signature = target(t); functions.delete(signature); dropped.push({ ...trace, signature });
      }
    } else if ((m = s.match(/^(grant|revoke)\s+(execute|all(?:\s+privileges)?)\s+on\s+function\s+([\s\S]*?)\s+(?:to|from)\s+([\s\S]*)$/i))) {
      const roles = split(m[4].replace(/\s+(?:with\s+grant\s+option|cascade|restrict)\s*$/i, '')).map(r => r.toLowerCase());
      for (const t of split(m[3])) {
        const signature = target(t), fn = functions.get(signature);
        if (!fn) { unknownAcl.push({ ...trace, signature, action: m[1].toLowerCase(), roles }); continue; }
        for (const role of roles) fn.acl[role] = m[1].toLowerCase() === 'grant';
        fn.aclHistory.push({ ...trace, signature, action: m[1].toLowerCase(), roles });
      }
    } else if (/^(?:alter\s+(?:default\s+privileges|function|type)|(?:grant|revoke).*\bon\s+all\s+functions)/i.test(s)) {
      gaps.push({ ...trace, reason: 'Unsupported function/type/default-privilege alteration; review before trusting inventory', statement: compact(s) });
    }
  }
  return { functions, enums, dropped, gaps, unknownAcl, definitions };
}
function executeFlags(fn) {
  const effective = role => fn.acl.public === true || fn.acl[role] === true ? true : fn.acl.public === false && fn.acl[role] === false ? false : null;
  return { public: fn.acl.public, anon: effective('anon'), authenticated: effective('authenticated'), service_role: effective('service_role'), explicit: fn.acl };
}
async function sourceFiles(dir) {
  const files = [];
  for (const entry of (await readdir(path.join(root, dir), { withFileTypes: true })).sort((a, b) => cmp(a.name, b.name))) {
    if (entry.name.startsWith('.') || ['node_modules', 'dist', 'build', 'coverage', 'vendor', 'documentation'].includes(entry.name)) continue;
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) files.push(...await sourceFiles(rel));
    else if (entry.isFile() && /\.(?:ts|tsx|js|jsx)$/.test(entry.name) && !/\.(?:test|spec)\./.test(entry.name)) files.push({ file: rel, sql: await readFile(path.join(root, rel), 'utf8') });
  }
  return files;
}
function jsWithoutComments(s) {
  let out = '', i = 0;
  while (i < s.length) {
    if (['"', "'", '`'].includes(s[i])) {
      const start = i, quote = s[i++];
      while (i < s.length) { if (s[i] === '\\') i += 2; else if (s[i++] === quote) break; }
      out += s.slice(start, i);
    } else if (s.startsWith('//', i) || s.startsWith('/*', i)) {
      const end = s.startsWith('//', i) ? s.indexOf('\n', i) : s.indexOf('*/', i + 2);
      const next = end < 0 ? s.length : end + (s.startsWith('/*', i) ? 2 : 0);
      out += s.slice(i, next).replace(/[^\n]/g, ' '); i = next;
    } else out += s[i++];
  }
  return out;
}
function usages(files) {
  const calls = [], dynamic = [], tables = new Map(), buckets = new Map(), realtime = [];
  const add = (map, name, ref) => map.set(name, [...(map.get(name) ?? []), ref]);
  for (const file of files) {
    const s = jsWithoutComments(file.sql);
    for (const m of s.matchAll(/\.rpc\s*(?:<[^;\n]+?>\s*)?\(\s*([^,\n)]+)/g)) {
      const literal = m[1].trim().match(/^(['"])([\w]+)\1$/), ref = { file: file.file, line: lineAt(s, m.index) };
      if (literal) calls.push({ name: literal[2], ...ref, kind: 'direct' });
      else {
        // Resolve a local wrapper whose first argument is forwarded to .rpc().
        const before = s.slice(0, m.index);
        const wrappers = [...before.matchAll(/(?:async\s+)?function\s+(\w+)\s*\(\s*(\w+)\s*[:,)]/g), ...before.matchAll(/(?:const|let)\s+(\w+)\s*=\s*(?:async\s*)?\(\s*(\w+)\s*[:,)]/g)].sort((a, b) => a.index - b.index);
        const wrapper = wrappers.at(-1);
        if (wrapper && wrapper[2] === m[1].trim()) {
          const re = new RegExp(`(?<![.\\w])${wrapper[1]}\\(\\s*(['"])([\\w]+)\\1`, 'g');
          let found = false;
          for (const w of s.matchAll(re)) { calls.push({ name: w[2], file: file.file, line: lineAt(s, w.index), kind: 'local-wrapper', via: { ...ref, wrapper: wrapper[1] } }); found = true; }
          if (found) continue;
        }
        dynamic.push({ ...ref, expression: m[1].trim() });
      }
    }
    for (const m of s.matchAll(/\.from\(\s*(['"])([\w-]+)\1\s*\)/g)) {
      const ref = { file: file.file, line: lineAt(s, m.index) };
      if (/storage\s*$/.test(s.slice(Math.max(0, m.index - 30), m.index))) add(buckets, m[2], ref);
      else add(tables, m[2], ref);
    }
    for (const m of s.matchAll(/\.on\(\s*(['"])(postgres_changes|broadcast)\1/g)) realtime.push({ file: file.file, line: lineAt(s, m.index), kind: m[2] });
  }
  return { calls, dynamic, tables, buckets, realtime };
}
function typeSchema(type, enums, nullable = true) {
  type = sqlType(type); let schema;
  if (type.endsWith('[]')) schema = { type: 'array', items: typeSchema(type.slice(0, -2), enums) };
  else if (enums.has(type)) schema = { type: 'string', enum: [...enums.get(type), ...(nullable ? [null] : [])] };
  else if (['integer', 'smallint', 'bigint'].includes(type)) schema = { type: 'integer', format: type === 'bigint' ? 'int64' : 'int32' };
  else if (['numeric', 'real', 'double precision'].includes(type)) schema = { type: 'number' };
  else if (type === 'boolean') schema = { type: 'boolean' };
  else if (['text', 'varchar', 'uuid', 'timestamptz', 'timestamp', 'date'].includes(type)) schema = { type: 'string', ...(type === 'uuid' ? { format: 'uuid' } : type === 'timestamptz' ? { format: 'date-time' } : type === 'date' ? { format: 'date' } : {}) };
  else if (['json', 'jsonb'].includes(type)) return { 'x-postgres-type': type, 'x-unresolved': 'Arbitrary JSON; object keys and business response variants are not inferred.' };
  else return { 'x-postgres-type': type, 'x-unresolved': 'SQL composite/domain/record shape is unresolved; no JSON envelope or fields inferred.' };
  if (nullable) schema.type = [schema.type, 'null'];
  return { ...schema, 'x-postgres-type': type };
}
function requestSchema(fn, enums) {
  return { title: fn.signature, type: 'object', properties: Object.fromEntries(fn.args.map(a => [a.name, { ...typeSchema(a.type, enums), ...(a.defaultSql !== undefined ? { 'x-postgres-default': a.defaultSql } : {}) }])),
    required: fn.args.filter(a => a.defaultSql === undefined).map(a => a.name), additionalProperties: false };
}
function responseSchema(fn, enums) {
  if (/^table\s*\(/i.test(fn.returns)) {
    const open = fn.returns.indexOf('('), fields = split(fn.returns.slice(open + 1, closing(fn.returns, open))).map(argument);
    return { type: 'array', items: { type: 'object', properties: Object.fromEntries(fields.map(a => [a.name, typeSchema(a.type, enums)])), required: fields.map(a => a.name) }, 'x-postgres-returns': fn.returns };
  }
  if (/^setof\s+/i.test(fn.returns)) return { type: 'array', items: typeSchema(fn.returns.replace(/^setof\s+/i, ''), enums), 'x-postgres-returns': fn.returns };
  if (fn.returns === 'void') return { 'x-postgres-returns': 'void', 'x-unresolved': 'Void response representation depends on PostgREST preferences.' };
  return { ...typeSchema(fn.returns, enums), 'x-postgres-returns': fn.returns };
}
function contract(fn) {
  const admin = [...fn.body.matchAll(/private\.is_admin\s*\(\s*(null|array\[[^\]]*\])/gi)].map(m => compact(m[1]));
  const roles = [...new Set(admin.flatMap(a => a === 'null' ? ['any admin membership'] : [...a.matchAll(/'([^']+)'/g)].map(m => m[1])))];
  // Messages and SQLSTATEs are source observations, not an exhaustive authorization model.
  const guards = [...fn.body.matchAll(/raise\s+exception\s+'((?:[^']|'')*)'[^;]*?(?:using\s+errcode\s*=\s*'([^']+)')?\s*;/gi)].map(m => ({ message: m[1].replace(/''/g, "'"), sqlstate: m[0].match(/errcode\s*=\s*'([^']+)'/i)?.[1] ?? 'P0001' }));
  return { classification: roles.length ? 'admin-guarded-or-admin-branch' : 'authenticated-or-participant; inspect guards/RLS', adminRoleReferences: roles,
    authorization: 'Role references can be alternative branches; they do not establish an exclusive role requirement. Invoker functions also depend on RLS. See latest source.',
    volatility: fn.volatility, security: fn.security, guards, optimisticConcurrencyArgument: fn.args.some(a => a.name === 'p_expected_version'),
    stability: 'Observed source contract, not a promise of API immutability. SQL IMMUTABLE is a volatility attribute, not API versioning.' };
}
const refs = entries => entries.map(r => `\`${r.file}:${r.line}\``).join(', ');
const cell = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const flag = v => v === null ? 'unknown' : v ? 'yes' : 'no';
function build(files, apps) {
  const state = replay(files), use = usages(apps);
  const all = [...state.functions.values()].filter(fn => fn.schema === 'public').sort((a, b) => cmp(a.signature, b.signature));
  const included = all.filter(fn => executeFlags(fn).authenticated === true && !/^(?:trigger|event_trigger)$/.test(fn.returns));
  const excluded = all.filter(fn => !included.includes(fn));
  const callsFor = name => use.calls.filter(c => c.name === name);
  const groups = new Map();
  for (const fn of included) groups.set(fn.name, [...(groups.get(fn.name) ?? []), fn]);
  const ordered = [...groups].sort(([a], [b]) => Number(callsFor(b).length > 0) - Number(callsFor(a).length > 0) || cmp(a, b));
  const missing = use.calls.filter(c => !all.some(fn => fn.name === c.name));
  const unknown = all.filter(fn => executeFlags(fn).authenticated === null);
  const stats = { migrations: files.length, functionDefinitions: state.definitions, activePrivateSignaturesExcluded: [...state.functions.values()].filter(fn => fn.schema !== 'public').length,
    activePublicSignatures: all.length, authenticatedPublicSignatures: included.length, openapiPaths: groups.size, overloadPaths: [...groups.values()].filter(v => v.length > 1).length,
    privilegedOrUnknownSignaturesExcluded: excluded.length, usedRpcNames: new Set(use.calls.map(c => c.name)).size, callSites: use.calls.length,
    missingCallSites: missing.length, unresolvedDynamicCalls: use.dynamic.length, unresolvedAuthenticatedFlags: unknown.length,
    unresolvedReturnSignatures: included.filter(fn => JSON.stringify(responseSchema(fn, state.enums)).includes('x-unresolved')).length };
  const gaps = { unsupportedMigrationStatements: state.gaps, aclTargetsNotDefinedInMigrations: state.unknownAcl, missingCallSites: missing, unresolvedDynamicCalls: use.dynamic,
    limitations: ['Offline source replay is not proof of deployed schema, exposed schemas, grants, role inheritance, default privileges, owners, or schema-cache state.',
      'Execute=true is a migration-observed grant, not permission to every row or operation. Unknown is never promoted to authenticated access.',
      'Explicit role grants are preserved on CREATE OR REPLACE and reset on DROP/recreate. PUBLIC grants apply to every role; revoking a direct grant does not override PUBLIC.',
      'Application discovery covers literal .rpc calls and local named forwarding wrappers in mobile/admin source, excluding builds, tests, dependencies and generated documentation. Cross-file or computed dispatch requires manual review.',
      'Composite return types and arbitrary JSON business payloads are intentionally unresolved. Argument nullability follows SQL types, while body validation can reject null.',
      'Guard messages and admin role references are observations, not a complete proof of authorization or all business invariants. Transitive private helpers and RLS remain authoritative.'] };
  const spec = { openapi: '3.1.0', info: { title: 'Taskro authenticated Supabase public RPCs', version: 'source-derived', description: 'Generated offline from ordered migrations. Authenticated public signatures only; service-only and private functions excluded. Unknown privileges and unresolved returns are recorded explicitly. Used app RPCs appear first.' },
    servers: [{ url: 'https://wswztjhjtromzitusjmd.supabase.co/rest/v1' }],
    security: [{ bearerAuth: [], publishableapikeyPlaceholder: [] }],
    tags: [{ name: 'Used by mobile/admin' }, { name: 'Other authenticated RPCs' }],
    'x-source-traceability': { generator: 'scripts/generate-rpc-reference.mjs', migrations: files.map(f => f.file), order: 'filename ascending; statement order; latest definition per input-type signature', latestMigration: files.at(-1)?.file },
    'x-coverage': stats, 'x-coverage-gaps': gaps,
    components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Supabase user access token: <USER_ACCESS_TOKEN>. Role grants and function guards still apply.' }, publishableapikeyPlaceholder: { type: 'apiKey', in: 'header', name: 'apikey', description: 'Project publishable key placeholder: <SUPABASE_PUBLISHABLE_KEY>. No key is embedded.' } } }, paths: {} };
  for (const [name, variants] of ordered) {
    const responses = variants.map(fn => responseSchema(fn, state.enums));
    spec.paths[`/rpc/${name}`] = { post: { operationId: `rpc_${name}`, summary: name, tags: [callsFor(name).length ? 'Used by mobile/admin' : 'Other authenticated RPCs'],
      description: `${variants.length > 1 ? 'Overloaded: supply argument names matching exactly one documented variant. ' : ''}POST JSON argument object. Omitted defaulted arguments use SQL defaults. Required means key presence, not a guarantee that null passes business guards. Return shape gaps are explicit.`,
      requestBody: { required: true, content: { 'application/json': { schema: variants.length === 1 ? requestSchema(variants[0], state.enums) : { oneOf: variants.map(fn => requestSchema(fn, state.enums)) } } } },
      responses: { '200': { description: 'RPC result; SQL return type only. Unresolved JSON or composite fields are not invented.', content: { 'application/json': { schema: responses.length === 1 ? responses[0] : { anyOf: responses } } } }, default: { description: 'PostgREST / SQL error, or a function-specific JSON failure returned with HTTP success. Inspect function guards; HTTP status is not inferred from SQLSTATE.' } },
      'x-application-calls': callsFor(name),
      'x-source-traceability': variants.map(fn => ({ signature: fn.signature, latest: fn.latest, definitions: fn.history, executeHistory: fn.aclHistory })),
      'x-rpc-variants': variants.map(fn => ({ signature: fn.signature, arguments: fn.args, returns: fn.returns, execute: executeFlags(fn), contract: contract(fn) })) } };
  }
  const md = ['# Supabase RPC reference', '', 'Generated by `node scripts/generate-rpc-reference.mjs`; do not edit generated files.', '',
    'Portal: [RPC Scalar](/docs/rpc) · [RPC OpenAPI](/docs/rpc.openapi.json) · [HTTP Scalar](/docs/api) · [HTTP OpenAPI](/docs/openapi.json).', '',
    `Source cutoff: \`${files.at(-1)?.file}\`. This is the final **migration-derived** contract, not a claim about the live database. No database, credentials, environment files or external services are used.`, '',
    '## Coverage', '', '| Measure | Count |', '| --- | ---: |', ...Object.entries(stats).map(([k, v]) => `| ${k} | ${v} |`), '',
    '## Authentication and contract boundaries', '',
    'Send `Authorization: Bearer <USER_ACCESS_TOKEN>` and `apikey: <SUPABASE_PUBLISHABLE_KEY>` to `https://wswztjhjtromzitusjmd.supabase.co/rest/v1/rpc/<name>`. No actual key is included. The public spec requires both headers even for demo RPCs that also grant anon EXECUTE.', '',
    'Flags below are migration-observed effective EXECUTE: explicit role grant or PUBLIC grant is yes; explicit revoke for both PUBLIC and the role is no; otherwise unknown. Hosted default privileges and role inheritance are not guessed. Service-role bypass of RLS does not establish function EXECUTE. Admin membership is an application guard, distinct from the authenticated database role. `private.is_admin` permits `super_admin` as well as referenced roles (see its source).', '',
    'The latest CREATE OR REPLACE wins only for the same input-type signature and preserves ACL history. Other signatures remain overloads until explicitly dropped. Required keys exclude SQL defaults; SQL default expressions are preserved as metadata rather than fabricated JSON defaults. Both offline settings overloads remain supported: six arguments preserve the existing QR path, seven arguments set/clear it.', '',
    'SQL volatility (`volatile`, `stable`, `immutable`) is recorded separately from API stability. No migration declares an immutable public API promise. Preserve argument names/types, version checks, participant/role checks, and existing response semantics when integrating. Source guard messages below are evidence of existing invariants; they are not an exhaustive authorization model.', '',
    '## Authenticated RPC inventory (app usage first)', '', '| RPC / signature | App call sites | Auth | Anon | Service | Latest source |', '| --- | --- | --- | --- | --- | --- |'];
  for (const [, variants] of ordered) for (const fn of variants) {
    const flags = executeFlags(fn);
    md.push(`| \`${cell(fn.signature)}\` | ${refs(callsFor(fn.name)) || 'No discovered app call'} | ${flag(flags.authenticated)} | ${flag(flags.anon)} | ${flag(flags.service_role)} | ${refs([fn.latest])} |`);
  }
  md.push('', '## Signature details and observed guards', '');
  for (const [, variants] of ordered) for (const fn of variants) {
    const c = contract(fn);
    md.push(`### \`${fn.signature}\``, '', `Latest: ${refs([fn.latest])}. Security: **${fn.security}**; SQL volatility: **${fn.volatility}**.`, '',
      `Arguments: ${fn.args.map(a => `\`${a.name}: ${a.type}\`${a.defaultSql === undefined ? ' (required)' : ` (optional; SQL default \`${a.defaultSql}\`)`}`).join('; ') || 'none; POST `{}`'}.`, '',
      `SQL return: \`${fn.returns}\`. ${JSON.stringify(responseSchema(fn, state.enums)).includes('x-unresolved') ? '**Unresolved return structure:** composite fields / arbitrary JSON payload keys are intentionally not inferred.' : 'Simple scalar or RETURNS TABLE columns are resolved in OpenAPI; business validation remains in SQL.'}`, '',
      `Admin role references: ${c.adminRoleReferences.join(', ') || 'none found in body; this does not establish unrestricted access'}. ${c.optimisticConcurrencyArgument ? 'Includes `p_expected_version`; use the current resource version and refresh on conflict.' : ''}`, '',
      ...(c.guards.length ? ['Observed exception contracts (SQLSTATE → message):', '', ...c.guards.map(g => `- \`${g.sqlstate}\` → ${cell(g.message)}`), ''] : ['No explicit RAISE EXCEPTION found in this body; RLS and called helpers can still reject access.', '']),
      `Definition history: ${refs(fn.history)}. Execute history: ${refs(fn.aclHistory)}.`, '');
  }
  md.push('## Privileged / unknown public functions excluded from OpenAPI', '', '| Signature | Auth | Anon | Service | Classification | App call sites | Source |', '| --- | --- | --- | --- | --- | --- | --- |');
  for (const fn of excluded) { const f = executeFlags(fn); md.push(`| \`${fn.signature}\` | ${flag(f.authenticated)} | ${flag(f.anon)} | ${flag(f.service_role)} | ${f.authenticated === false && f.service_role === true ? 'Service only; server integration, never client/Scalar' : 'Not established as authenticated callable'} | ${refs(callsFor(fn.name)) || 'No discovered app call'} | ${refs([fn.latest])} |`); }
  md.push('', 'Firebase identity and email worker functions are server-only integrations; their request/response schemas are intentionally absent from the public spec. Private-schema helpers are never RPC paths.', '',
    '## Dropped signatures', '', ...state.dropped.map(d => `- \`${d.signature}\` — ${refs([d])}`), '',
    '## Direct table, storage and realtime APIs', '',
    'These are SDK access patterns, not RPC endpoints. The inventory below records source usage, not a grant of CRUD permission. Check the table RLS, storage policies, publication membership and channel authorization before integrating.', '',
    'Tables use `supabase.from(table).select/insert/update/delete(...)` through `/rest/v1/<table>`; filters and `.single()` affect results. Writes require the relevant policy and can be intentionally routed through an RPC even when reads are direct. Source references identify actual operations; table schemas are outside this RPC spec.', '',
    '| Direct table literal | Source references |', '| --- | --- |', ...[...use.tables].sort(([a], [b]) => cmp(a, b)).map(([name, r]) => `| \`${name}\` | ${refs(r)} |`), '',
    'Storage uses `supabase.storage.from(bucket)` (Storage API `/storage/v1`), not `/rpc`. Upload and signed-URL permissions follow bucket policies; signed URLs expire and should not be persisted as object identifiers.', '',
    '| Storage bucket literal | Source references |', '| --- | --- |', ...[...use.buckets].sort(([a], [b]) => cmp(a, b)).map(([name, r]) => `| \`${name}\` | ${refs(r)} |`), '',
    'Realtime uses `supabase.channel(...).on(...).subscribe()` and channel cleanup via `removeChannel`. `postgres_changes` listens for database changes; `broadcast` carries channel messages. These subscriptions do not create RPCs or establish permission to mutate tables. Dynamic bucket/table/channel names and variable query builders require source review.', '',
    '| Realtime event kind | Source |', '| --- | --- |', ...use.realtime.map(r => `| \`${r.kind}\` | ${refs([r])} |`), '',
    '## Coverage gaps and regeneration', '', ...gaps.limitations.map(g => `- ${g}`), '',
    'Machine-readable gaps (including ACL references to functions not created in these migrations):', '', '```json', JSON.stringify({ ...gaps, limitations: undefined }, null, 2), '```', '',
    'Regenerate: `node scripts/generate-rpc-reference.mjs`.', '', 'Verify without writes: `node scripts/generate-rpc-reference.mjs --check`.', '', 'Parser / replay regression checks: `node scripts/generate-rpc-reference.mjs --self-test`.', '');
  return { spec, markdown: md.join('\n'), state, use };
}

function selfTest() {
  const fixture = sql => [{ file: 'fixture.sql', sql }];
  const src = `-- create function public.fake() returns text;
create function public.f(p_id uuid, p_n int default 2, p_js jsonb default '{"a":","}'::jsonb) returns text language sql as $body$ select 'create function public.nope()'; $body$;
revoke all on function public.f(uuid,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.f(uuid,int4,jsonb) to authenticated;
create or replace function public.f(p_id uuid, p_n integer default 3, p_js jsonb default '{}'::jsonb) returns text language sql stable as $$ select 'x'; $$;
create function public.f(p_id uuid) returns uuid language sql as $$ select p_id; $$;
revoke all on function public.f(uuid) from public,anon,authenticated;
grant execute on function public.f(uuid) to service_role;
create function public.old() returns boolean language sql as $$ select true; $$;
drop function public.old();`;
  const state = replay(fixture(src)), f = state.functions.get('public.f(uuid,integer,jsonb)');
  assert.equal(state.functions.size, 2); assert.equal(f.args[1].defaultSql, '3');
  assert.equal(f.history.length, 2); assert.equal(f.volatility, 'stable');
  assert.equal(executeFlags(f).authenticated, true); assert.equal(executeFlags(f).service_role, false);
  assert.equal(executeFlags(state.functions.get('public.f(uuid)')).authenticated, false);
  assert.deepEqual(requestSchema(f, state.enums).required, ['p_id']);
  assert.deepEqual(split("text, numeric(10,2), text default array['a','b']"), ['text', 'numeric(10,2)', "text default array['a','b']"]);
  assert.equal(statements('/* a /* nested */ b */ select $$x;y$$; select 1;').length, 2);
  const pub = replay(fixture(`create function public.x() returns text language sql as $$select 'x'$$; grant execute on function public.x() to public; revoke execute on function public.x() from authenticated;`));
  assert.equal(executeFlags(pub.functions.get('public.x()')).authenticated, true);
  const unknown = replay(fixture(`create function public.x() returns text language sql as $$select 'x'$$;`));
  assert.equal(executeFlags(unknown.functions.get('public.x()')).authenticated, null);
  const reset = replay(fixture(`${src}\ndrop function public.f(uuid,integer,jsonb); create function public.f(p_id uuid,p_n int,p_js jsonb) returns text language sql as $$select 'x'$$;`));
  assert.equal(executeFlags(reset.functions.get('public.f(uuid,integer,jsonb)')).authenticated, null);
  const app = [{ file: 'apps/mobile/src/test.ts', sql: `async function invoke(name: string, args: unknown) { return db.rpc(name,args); } invoke('f', {}); db.rpc('direct'); db.rpc(computed);` }];
  assert.deepEqual(usages(app).calls.map(c => c.name), ['f', 'direct']); assert.equal(usages(app).dynamic.length, 1);
  const arrow = usages([{ file: 'demo.ts', sql: `const rpc = async (name: string, args: unknown) => { return db.rpc(name,args); }; rpc('create_demo_room', {}); rpc('read_demo_room', {});` }]);
  assert.deepEqual(arrow.calls.map(c => c.name), ['create_demo_room', 'read_demo_room']); assert.equal(arrow.dynamic.length, 0);
  const built = build(fixture(src), app);
  assert.equal(Object.keys(built.spec.paths).length, 1);
  assert.equal(built.spec.paths['/rpc/f'].post['x-rpc-variants'].length, 1);
  assert.equal(typeSchema('public.unknown', new Map())['x-unresolved'].includes('unresolved'), true);
  assert.deepEqual(typeSchema('uuid[]', new Map()).items.type, ['string', 'null']);
  const table = responseSchema({ returns: 'table(id uuid,value integer)' }, new Map());
  assert.deepEqual(table.items.required, ['id', 'value']);
  assert.equal(replay(fixture('revoke execute on function public.external() from authenticated;')).unknownAcl.length, 1);
  assert.equal(replay(fixture('alter default privileges revoke execute on functions from public;')).gaps.length, 1);
  const overload = build(fixture(`${src}\ngrant execute on function public.f(uuid) to authenticated;`), []);
  assert.equal(overload.spec.paths['/rpc/f'].post.requestBody.content['application/json'].schema.oneOf.length, 2);
  console.log('RPC parser/replay self-tests passed (comments/dollar bodies, defaults, aliases, replace/ACL, overloads, drops, unknown auth, wrappers, schemas).');
}
async function main() {
  const args = process.argv.slice(2);
  if (args.some(a => !['--check', '--self-test'].includes(a))) throw new Error('Usage: node scripts/generate-rpc-reference.mjs [--check | --self-test]');
  if (args.includes('--self-test')) { selfTest(); return; }
  const migrations = (await readdir(path.join(root, 'supabase/migrations'))).filter(f => f.endsWith('.sql')).sort(cmp);
  const files = await Promise.all(migrations.map(async f => ({ file: `supabase/migrations/${f}`, sql: await readFile(path.join(root, 'supabase/migrations', f), 'utf8') })));
  const apps = (await Promise.all(['apps/mobile/src', 'apps/mobile/app', 'apps/admin/app', 'apps/admin/components', 'apps/admin/lib'].map(async dir => {
    try { return await sourceFiles(dir); } catch (e) { if (e.code === 'ENOENT' && dir === 'apps/mobile/app') return []; throw e; }
  }))).flat().sort((a, b) => cmp(a.file, b.file));
  const result = build(files, apps);
  const content = [JSON.stringify(result.spec, null, 2) + '\n', result.markdown];
  for (let i = 0; i < outputs.length; i++) {
    const dest = path.join(root, outputs[i]);
    if (args.includes('--check')) assert.equal(await readFile(dest, 'utf8'), content[i], `Generated file out of date: ${outputs[i]}`);
    else { await mkdir(path.dirname(dest), { recursive: true }); await writeFile(dest, content[i]); }
  }
  console.log(`${args.includes('--check') ? 'Verified' : 'Generated'} ${outputs.join(' and ')}`);
  console.log(JSON.stringify(result.spec['x-coverage'], null, 2));
  if (result.state.gaps.length || result.spec['x-coverage'].missingCallSites || result.use.dynamic.length) process.exitCode = 1;
}
await main();
