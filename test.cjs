"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { audit, InputError, limit } = require("./localeproof.js");
const { source, draft, fixed } = require("./examples.js");

const run = (a, b) => audit(JSON.stringify(a), JSON.stringify(b));
const check = (a, b) => run({ msg: a }, { msg: b }).issues.map(x => x.kind);
const cli = (...args) => spawnSync(process.execPath, [path.join(__dirname, "check.cjs"), ...args],
  { encoding: "utf8", timeout: 5000 });

test("draft and corrected release decisions", () => {
  const report = run(source, draft);
  assert.deepEqual([report.status, report.total, report.passed], ["HOLD", 10, 4]);
  assert.deepEqual(report.issues.map(x => x.kind),
    ["named", "sequential", "empty", "missing", "sequential", "shape"]);
  assert.deepEqual(run(source, fixed), { status: "PASS", total: 10, passed: 10, issues: [] });
});

test("named, braced numeric and explicitly positioned tokens may move", () => {
  assert.deepEqual(check("Hello {user} in {{ room }} {0} %1$s %2$.2f",
    "%2$.2f %1$s {0} {{room}} 里的 {user}，你好"), []);
});

test("the token family and multiplicity matter", () => {
  assert.deepEqual(check("{{user}} {user} {user}", "{{user}} {user}"), ["named"]);
  assert.deepEqual(check("$"+"{user}", "{user}"), ["named"]);
  assert.deepEqual(check("{User}", "{user}"), ["named"]);
});

test("implicit printf order and precision are significant", () => {
  assert.deepEqual(check("%s used %d", "%d / %s"), ["sequential"]);
  assert.deepEqual(check("%08.2f", "%08.3f"), ["sequential"]);
  assert.deepEqual(check("Save %d%%", "节省 %d"), ["numbered"]);
  assert.deepEqual(check("Save %d%%", "节省 %d%%"), []);
});

test("changing a positional argument type fails", () => {
  assert.deepEqual(check("%1$d %2$s", "%2$s %1$s"), ["numbered"]);
});

test("one message can fail multiple checks", () => {
  const report = run({ item: "{x} %1$s %d" }, { item: "空" });
  assert.equal(report.passed, 0);
  assert.deepEqual(report.issues.map(x => x.kind), ["named", "numbered", "sequential"]);
});

test("extra fields prevent passing even when all source messages pass", () => {
  const report = run({ one: "A" }, { one: "甲", old: "乙" });
  assert.deepEqual([report.passed, report.status, report.issues[0].kind], [1, "HOLD", "extra"]);
});

test("a missing branch yields a single action covering all its leaves", () => {
  const report = run({ page: { a: "A", b: "B" } }, {});
  assert.deepEqual([report.passed, report.total, report.issues.length], [0, 2, 1]);
  assert.equal(report.issues[0].target.start, 0);
});

test("object and array shapes differ, arrays are compared by index", () => {
  assert.deepEqual(check(["A"], { 0: "甲" }), ["shape"]);
  assert.deepEqual(check(["A", "B"], ["甲"]), ["missing"]);
  assert.deepEqual(check(["A"], ["甲", "乙"]), ["extra"]);
});

test("blank and null values are distinct from an object", () => {
  for (const x of [null, "", "  ", "\t\n", "\u3000"]) assert.deepEqual(check("A", x), ["empty"]);
  for (const x of [{}, [], false, 12]) assert.deepEqual(check("A", x), ["shape"]);
});

test("dangerous-looking keys remain ordinary own data and do not affect prototypes", () => {
  const s = '{"__proto__":{"polluted":"test"},"toString":"test","constructor":"test"}';
  assert.equal(audit(s, s).status, "PASS");
  assert.equal(audit(s, "{}").issues.length, 3);
  assert.equal({}.polluted, undefined);
});

test("slash and tilde keys are unambiguous in JSON Pointer paths", () => {
  const report = run({ "a/b": { "~test": "Hello {x}" }, a: { b: "A" } },
    { "a/b": { "~test": "你好" }, a: { b: "乙" } });
  assert.equal(report.issues[0].path, "/a~1b/~0test");
});

test("escaped strings and CRLF keep usable line and selection offsets", () => {
  const raw = '{\r\n  "x": "引号\\"{}:",\r\n  "caption": "你好 🌏"\r\n}';
  const report = audit('{"x":"Quote","caption":"Hi {a}"}', raw);
  const { line, start, end } = report.issues[0].target;
  assert.equal(line, 3);
  assert.equal(raw.slice(start, end), '"你好 🌏"');
});

test("invalid input and duplicate decoded keys are rejected", () => {
  const good = '{"a":"A"}';
  for (const doc of ["[]", "null", "{", '{"a":"a","\\u0061":"b"}', '{"x":{"a":"a","a":"b"}}']) {
    assert.throws(() => audit(good, doc), InputError);
  }
  for (const x of ["{}", '{"a":42}', '{"a":" "}']) assert.throws(() => audit(x, good), InputError);
});

test("report contains paths and tokens but omits the message text", () => {
  const report = run({ greeting: "Private note {name}" }, { greeting: "新内容" });
  assert.doesNotMatch(JSON.stringify(report), /Private note|新内容/);
});

test("input, depth, key and node count bounds", () => {
  const good = '{"a":"A"}';
  assert.throws(() => audit(good, " ".repeat(limit + 1)), InputError);
  assert.throws(() => run({ ["x".repeat(257)]: "ok" }, {}), InputError);
  assert.throws(() => run({ a: Array(5000).fill("x") }, {}), InputError);
  let deep = "leaf";
  for (let i = 0; i < 33; i++) deep = { k: deep };
  assert.throws(() => run(deep, {}), InputError);
});

test("large percent sequences without a supported conversion finish", () => {
  assert.deepEqual(check("%" + "0".repeat(90000), "ordinary"), []);
});

test("CLI returns 0, 1 and 2 and matches the shared checker", () => {
  const clean = cli("--fixed"), bad = cli("--demo"), invalid = cli("--unknown");
  assert.deepEqual([clean.status, bad.status, invalid.status], [0, 1, 2]);
  assert.deepEqual(JSON.parse(bad.stdout),
    audit(JSON.stringify(source, null, 2), JSON.stringify(draft, null, 2)));
  assert.equal(JSON.parse(invalid.stderr).status, "INVALID");
  assert.equal(cli("missing-source.json", "missing-target.json").status, 2);
});
