/* LocaleProof • The browser and the command line load this same file. */
(function (root) {
  "use strict";

  const limit = 256 * 1024;
  const pathTo = (parent, key) =>
    parent + "/" + key.replace(/~/g, "~0").replace(/\//g, "~1");
  const type = value => Array.isArray(value) ? "array" : value === null ? "null" : typeof value;
  const branch = value => type(value) === "object" || Array.isArray(value);

  class InputError extends Error {
    constructor(side, reason) {
      super(side + " • " + reason);
      this.name = "InputError";
      this.side = side;
    }
  }

  // JSON.parse validates syntax. Walk valid tokens separately to retain offsets
  // and catch duplicate decoded keys before using any last-write-wins values.
  function parse(text, side) {
    const fail = reason => { throw new InputError(side, reason); };
    if (typeof text !== "string" || text.length > limit) fail("Use at most 262,144 characters.");
    let value;
    try {
      value = JSON.parse(text);
    } catch (error) {
      const pos = error.message.match(/\bline (\d+) column (\d+)/);
      fail("Invalid JSON" + (pos ? " at line " + pos[1] + ", column " + pos[2] : "") + ".");
    }
    if (type(value) !== "object") fail("Start with an object of message keys.");
    const tokens = /"(?:[^"\\]|\\.)*"|[{}\[\]]|[^,:\s{}\[\]"]+/g;
    const next = () => tokens.exec(text)[0];
    const places = new Map();
    const starts = [0];
    for (const m of text.matchAll(/\r\n?|\n/g)) starts.push(m.index + m[0].length);
    function lineAt(offset) {
      let low = 0, high = starts.length;
      while (low + 1 < high) {
        const mid = (low + high) >>> 1;
        if (starts[mid] <= offset) low = mid;
        else high = mid;
      }
      return low + 1;
    }
    function walk(path, token, depth) {
      if (depth > 32) fail("Maximum nesting depth is 32.");
      if (places.size >= 5000) fail("Use at most 5,000 nodes per catalog.");
      const start = tokens.lastIndex - token.length;
      const loc = { line: lineAt(start), start, end: tokens.lastIndex };
      places.set(path, loc);
      if (token === "{") {
        for (let key = next(); key !== "}"; key = next()) {
          const name = JSON.parse(key);
          if (name.length > 256) fail("Use keys of at most 256 characters.");
          const child = pathTo(path, name);
          if (places.has(child)) fail("Duplicate key at line " + lineAt(tokens.lastIndex - key.length) + ".");
          walk(child, next(), depth + 1);
        }
      } else if (token === "[") {
        let index = 0;
        for (let item = next(); item !== "]"; item = next()) {
          walk(pathTo(path, String(index++)), item, depth + 1);
        }
      }
    }
    walk("", next(), 0);
    return { value, places };
  }

  // An unordered multiset preserves multiplicity. Automatic printf arguments
  // consume their positions in encounter order, so keep those in an array.
  function signatures(message) {
    const named = [], numbered = [], sequential = [];
    const pattern = /\{\{[ \t]*[A-Za-z_][\w.-]*[ \t]*\}\}|\$\{[A-Za-z_][\w.-]*\}|\{(?:[A-Za-z_][\w.-]*|\d+)\}|%%|%(?:([1-9]\d*)\$)?[-+ #]*\d*(?:\.\d+)?[sdifuxX]/g;
    for (const [token, index] of message.matchAll(pattern)) {
      if (!token.startsWith("%")) named.push(token.replace(/[ \t]/g, ""));
      else if (token === "%%" || index) numbered.push(token);
      else sequential.push(token);
    }
    return [named.sort(), numbered.sort(), sequential];
  }

  const fixes = {
    missing: "Add the source key to the translation.",
    extra: "Remove the extra entry or update the source catalog first.",
    shape: "Match the source container or string type.",
    empty: "Replace the blank value with a translation.",
    named: "Keep each named or braced token and its count. Order is flexible.",
    numbered: "Keep each explicit position, format and escaped percent.",
    sequential: "Restore the order and formatting of implicit arguments."
  };

  function audit(sourceText, targetText) {
    const src = parse(sourceText, "Source");
    const dst = parse(targetText, "Translation");
    let total = 0, passed = 0;
    function inspectSource(value, path) {
      if (branch(value)) {
        for (const key of Object.keys(value)) inspectSource(value[key], pathTo(path, key));
        return;
      }
      if (typeof value !== "string" || !value.trim()) {
        throw new InputError("Source", "Expected nonempty text at line " + src.places.get(path).line + ".");
      }
      total++;
    }
    inspectSource(src.value, "");
    if (!total) throw new InputError("Source", "Include at least one message.");

    const issues = [];
    function add(kind, path, expected, found) {
      const fallback = path.slice(0, path.lastIndexOf("/"));
      issues.push({
        kind, path, expected, found, fix: fixes[kind],
        source: src.places.get(path) || src.places.get(fallback),
        target: dst.places.get(path) || dst.places.get(fallback)
      });
    }
    function compare(a, b, path) {
      if (type(a) !== type(b)) {
        if (typeof a === "string" && b === null) add("empty", path, "text", "null");
        else add("shape", path, type(a), type(b));
        return;
      }
      if (branch(a)) {
        for (const key of Object.keys(a)) {
          const child = pathTo(path, key);
          if (Object.hasOwn(b, key)) compare(a[key], b[key], child);
          else add("missing", child, type(a[key]), "absent");
        }
        for (const key of Object.keys(b)) {
          if (!Object.hasOwn(a, key)) add("extra", pathTo(path, key), "absent", type(b[key]));
        }
        return;
      }
      if (!b.trim()) {
        add("empty", path, "text", "blank");
        return;
      }
      const before = issues.length;
      const expected = signatures(a), found = signatures(b);
      ["named", "numbered", "sequential"].forEach((kind, i) => {
        if (JSON.stringify(expected[i]) !== JSON.stringify(found[i])) {
          add(kind, path, expected[i], found[i]);
        }
      });
      if (issues.length === before) passed++;
    }
    compare(src.value, dst.value, "");
    return { status: issues.length ? "HOLD" : "PASS", total, passed, issues };
  }

  const api = Object.freeze({ audit, InputError, limit });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LocaleProof = api;
})(globalThis);
