const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

const source = fs.readFileSync("src/lib/id.ts", "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const loaded = { exports: {} };
new Function("module", "exports", compiled)(loaded, loaded.exports);
const { createUuid } = loaded.exports;

test("UUID helper uses the native secure-context API when available", () => {
  let called = false;
  const value = createUuid({
    randomUUID: () => {
      called = true;
      return "12345678-1234-4234-8234-123456789abc";
    },
    getRandomValues: () => {
      throw new Error("fallback should not run");
    },
  });
  assert.equal(called, true);
  assert.equal(value, "12345678-1234-4234-8234-123456789abc");
});

test("UUID helper emits a v4 UUID from getRandomValues when randomUUID is unavailable", () => {
  const value = createUuid({ getRandomValues: (bytes) => bytes.fill(0) });
  assert.equal(value, "00000000-0000-4000-8000-000000000000");
});

test("UUID helper fails clearly without a cryptographic random source", () => {
  assert.throws(() => createUuid({}), /cryptographically secure UUID source is unavailable/i);
});

test("Web source routes ID creation through the compatible helper", () => {
  const files = fs.readdirSync("src", { recursive: true }).filter((file) => /\.(?:ts|tsx)$/.test(file));
  for (const file of files) {
    const content = fs.readFileSync(`src/${file}`, "utf8");
    assert.doesNotMatch(content, /(?:window\.)?crypto\.randomUUID\(\)/, file);
  }
});
