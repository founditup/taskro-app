const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { JSDOM } = require("jsdom");

test("inspection shows the customer question and recovers from a stale offer in place", async () => {
  const dom = new JSDOM("<div id='app'></div>");
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const React = require("react");
  const { createRoot } = require("react-dom/client");
  const original = { id: "task", version: 2, customer_id: "customer", status: "draft", pricing_status: "pending" };
  const question = { id: 2, actor_id: "customer", kind: "question", message: "Does this cover fuel?" };
  const offer = { id: 1, actor_id: "admin", kind: "offer", amount_paise: 5000 };
  class PricingChanged extends Error {}
  let reads = 0;
  let writes = 0;
  const api = {
    PricingChanged,
    canPrice: (status) => status === "draft",
    loadReview: async () => ++reads === 1
      ? { task: original, entries: [question, offer] }
      : { task: { ...original, version: 3, status: "requested", pricing_status: "accepted" }, entries: [{ id: 3, actor_id: "customer", kind: "accept" }, question, offer] },
    savePricing: async (...args) => {
      writes++;
      assert.deepEqual(args.slice(0, 5), ["admin", "task", 2, "50.00", "Includes fuel"]);
      throw new PricingChanged("Review the refreshed conversation.");
    },
  };
  const source = fs.readFileSync(path.join(__dirname, "../components/task-pricing.tsx"), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports, require: name => name === "@/lib/task-pricing" ? api : require(name) });
  function Inspection() {
    const [task, setTask] = React.useState(original);
    return React.createElement(exports.TaskPricing, { adminId: "admin", task, onBusyChange: () => {}, onReviewed: setTask, onSaved: assert.fail });
  }
  const root = createRoot(document.getElementById("app"));
  try {
    await React.act(() => root.render(React.createElement(Inspection)));
    assert.match(document.body.textContent, /Customer asksDoes this cover fuel/);
    assert.equal(document.querySelector("input").value, "50.00");
    assert.equal(document.querySelector("form button").disabled, true);
    const textarea = document.querySelector("textarea");
    await React.act(() => {
      Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set.call(textarea, "Includes fuel");
      textarea.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
    assert.equal(document.querySelector("form button").disabled, false);
    await React.act(() => document.querySelector("form button").click());
    assert.equal(writes, 1);
    assert.equal(reads, 2);
    assert.equal(document.querySelector("form"), null);
    assert.match(document.body.textContent, /Pricing closed · accepted/);
  } finally {
    await React.act(() => root.unmount());
    dom.window.close();
    delete global.document;
    delete global.window;
    delete global.IS_REACT_ACT_ENVIRONMENT;
  }
});
