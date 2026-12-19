#!/usr/bin/env node
"use strict";
const fs = require("node:fs");
const { audit, InputError, limit } = require("./localeproof.js");
const examples = require("./examples.js");

function read(path) {
  const file = fs.statSync(path);
  if (!file.isFile() || file.size > 4 * limit) throw new Error("Expected a small regular file.");
  return new TextDecoder("utf-8", { fatal: true }).decode(fs.readFileSync(path));
}

function inputs(args) {
  if (args.length === 1 && ["--demo", "--fixed"].includes(args[0])) {
    const which = args[0] === "--demo" ? "draft" : "fixed";
    return [examples.source, examples[which]].map(x => JSON.stringify(x, null, 2));
  }
  if (args.length !== 2 || args.some(x => x.startsWith("--"))) {
    throw new InputError("Usage", "node check.cjs source.json target.json | --demo | --fixed");
  }
  return args.map(read);
}

try {
  const report = audit(...inputs(process.argv.slice(2)));
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.issues.length ? 1 : 0;
} catch (error) {
  const reason = error instanceof InputError ? error.message : "Check file paths, size and UTF-8 encoding.";
  console.error(JSON.stringify({ status: "INVALID", reason }));
  process.exitCode = 2;
}
