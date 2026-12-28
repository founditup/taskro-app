const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

function loadAuth({ memberships = [{ role: "operations" }], status = "active", user = { id: "admin-user" }, membershipError = null, profileError = null } = {}) {
  const queries = [];
  const db = {
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    from(table) {
      const query = {
        select() { return query; },
        eq(column, value) {
          queries.push({ table, column, value });
          return table === "admin_memberships" ? Promise.resolve({ data: memberships, error: membershipError }) : query;
        },
        single: async () => ({ data: { full_name: "Admin", status, role: "super_admin" }, error: profileError }),
      };
      return query;
    },
  };
  const source = fs.readFileSync(path.join(__dirname, "../lib/supabase.ts"), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: () => ({ createClient: () => db }),
    process: { env: { NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-test-key" } },
  });
  return { ...exports, queries };
}

test("email sign-in normalizes casing and rejects phone aliases", () => {
  const { normalizeEmail } = loadAuth();
  assert.equal(normalizeEmail("  Admin@Taskro.in  "), "admin@taskro.in");
  for (const input of ["", "9876543210", "admin@", "@taskro.in", "admin taskro.in"]) assert.throws(() => normalizeEmail(input));
});

test("profile role alone never grants console access", async () => {
  const { requireAdmin } = loadAuth({ memberships: [] });
  await assert.rejects(requireAdmin(), /database admin membership/);
});

test("inactive profile is rejected even with a real membership", async () => {
  for (const status of ["pending", "suspended", "deleted"]) {
    await assert.rejects(loadAuth({ status }).requireAdmin(), /active account/);
  }
});

test("missing session and failed membership reads fail closed", async () => {
  await assert.rejects(loadAuth({ user: null }).requireAdmin(), /Sign in/);
  await assert.rejects(loadAuth({ membershipError: { message: "permission denied" } }).requireAdmin(), /verification failed/);
  await assert.rejects(loadAuth({ profileError: { message: "unavailable" } }).requireAdmin(), /Account verification failed/);
});

test("membership verification is scoped to the authenticated user", async () => {
  const auth = loadAuth();
  const identity = await auth.requireAdmin();
  assert.equal(identity.id, "admin-user");
  assert.equal(identity.roles.join(","), "operations");
  assert.equal(auth.queries.length, 2);
  assert.equal(auth.queries[0].column, "user_id");
  assert.equal(auth.queries[0].value, "admin-user");
  assert.equal(auth.queries[1].column, "id");
  assert.equal(auth.queries[1].value, "admin-user");
});

test("password recovery callback stays on the admin origin and fixed path", () => {
  const source = fs.readFileSync(path.join(__dirname, "../lib/recovery.ts"), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports, URL });
  assert.equal(exports.adminRecoveryRedirect("https://admin.taskro.in"), "https://admin.taskro.in/?recovery=1");
  assert.equal(exports.adminRecoveryRedirect("http://localhost:3000"), "http://localhost:3000/?recovery=1");
  for (const origin of ["http://admin.taskro.in", "https://admin.taskro.in/elsewhere", "https://user@admin.taskro.in", "javascript:alert(1)"]) {
    assert.throws(() => exports.adminRecoveryRedirect(origin));
  }
});
