const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

test("category list loads the fields needed to edit existing records", () => {
  const source = fs.readFileSync(path.join(__dirname, "../lib/live-data.ts"), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports });
  const category = exports.datasets.find(item => item.table === "categories");
  assert.ok(category);
  assert.ok(category.columns.includes("slug"));
  assert.ok(category.columns.includes("name"));
  assert.ok(category.details.includes("description"));
});
