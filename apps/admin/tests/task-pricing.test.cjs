const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "../lib/task-pricing.ts"), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS } }).outputText;
function loadPricing(rpc) {
  const exports = {};
  vm.runInNewContext(compiled, { exports, require: () => ({
    requireAdmin: async () => ({ id: "admin", roles: ["operations"] }),
    getSupabase: () => ({ rpc }),
  }) });
  return exports;
}

test("prices preserve paise and reject invalid or unsafe amounts", () => {
  const { parsePrice } = loadPricing();
  assert.equal(parsePrice("100.05"), 10005);
  assert.equal(parsePrice("0.1"), 10);
  for (const invalid of ["", "0", "-1", "0.001", "1e3", "9999999999999999"]) {
    assert.throws(() => parsePrice(invalid));
  }
});

test("review includes submitted and rejected drafts", () => {
  const { canPrice, canReview } = loadPricing();
  for (const state of ["pending", "question", "offered", "rejected"]) assert.ok(canPrice("draft", state));
  for (const state of ["legacy", "collecting", "accepted"]) assert.equal(canPrice("draft", state), false);
  assert.equal(canPrice("expired", "pending"), false);
  for (const role of ["operations", "finance", "super_admin"]) assert.ok(canReview([role]));
  assert.equal(canReview(["support"]), false);
});

test("price answers and clarification requests use the reviewed task version", async () => {
  const calls = [];
  const pricing = loadPricing(async (name, args) => {
    calls.push([name, { ...args }]);
    return { data: { id: "task" } };
  });
  await pricing.savePricing("admin", "task", 4, "50.01", " Yes ", true);
  await pricing.savePricing("admin", "task", 5, null, "Which size?", true);
  await assert.rejects(pricing.savePricing("admin", "task", 4, "49.99", "", true), /₹50/);
  await assert.rejects(pricing.savePricing("other", "task", 4, "50", "", true), /access required/);
  assert.deepEqual(calls, [
    ["admin_price_task", { p_task_id: "task", p_expected_version: 4, p_amount_paise: 5001, p_message: "Yes" }],
    ["admin_price_task", { p_task_id: "task", p_expected_version: 5, p_amount_paise: null, p_message: "Which size?" }],
  ]);
});

test("a concurrent revision requires a fresh review", async () => {
  const pricing = loadPricing(async () => ({ error: { code: "40001" } }));
  await assert.rejects(pricing.savePricing("admin", "task", 4, "50", "", true), /refresh/);
});

test("queue separates admin decisions from customer replies", () => {
  const { pricingQueues } = loadPricing();
  assert.deepEqual([...pricingQueues.admin.states], ["pending", "rejected"]);
  assert.deepEqual([...pricingQueues.customer.states], ["offered", "question"]);
});

test("pricing closes and refreshes when a customer accepts during review", async () => {
  const pricing = loadPricing(async () => ({ error: { code: "22023", message: "Task unavailable for pricing" } }));
  await assert.rejects(pricing.savePricing("admin", "task", 7, "50", "", true), err => err instanceof pricing.PricingChanged);
});

test("approval is version checked and does not require payment or a price", async () => {
  const calls = [];
  const pricing = loadPricing(async (name, args) => {
    calls.push([name, { ...args }]);
    return { data: { id: "task", approval_status: "approved" } };
  });
  await pricing.approveTask("admin", "task", 6);
  await assert.rejects(pricing.approveTask("other", "task", 6), /access required/);
  assert.deepEqual(calls, [["admin_approve_task", { p_task_id: "task", p_expected_version: 6, p_message: null }]]);
  const stale = loadPricing(async () => ({ error: { code: "40001" } }));
  await assert.rejects(stale.approveTask("admin", "task", 6), err => err instanceof stale.PricingChanged);
});
