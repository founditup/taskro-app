const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");

const source = fs.readFileSync(path.join(__dirname, "../components/admin-auth-shell.tsx"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function destinations(env) {
  const exports = {};
  vm.runInNewContext(compiled, { exports, require, process: { env } });
  const html = renderToStaticMarkup(React.createElement(exports.AdminAuthShell, { view: "login" }));
  return Array.from(JSDOM.fragment(html).querySelectorAll(".control-auth-apps a"), link => link.href);
}

test("admin login links send workers to the independent app by default", () => {
  assert.deepEqual(destinations({}), [
    "/demo",
    "https://taskro-app.vercel.app/demo/get-help",
    "https://taskro-taskheroes.vercel.app/demo/taskhero",
    "https://taskro-taskheroes.vercel.app/taskhero",
  ]);
});

test("customer and worker destinations can be configured independently", () => {
  assert.deepEqual(destinations({
    NEXT_PUBLIC_TASKRO_APP_URL: "https://customer.example",
    NEXT_PUBLIC_TASKHERO_APP_URL: "https://worker.example/",
  }), [
    "/demo",
    "https://customer.example/demo/get-help",
    "https://worker.example/demo/taskhero",
    "https://worker.example/taskhero",
  ]);
});
