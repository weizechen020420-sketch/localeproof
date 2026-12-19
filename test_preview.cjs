"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const html = fs.readFileSync(path.join(__dirname, "preview.html"), "utf8");
const parts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
const preview = vm.runInNewContext(parts[0][1] + "\n({fields, labels, markets, formatCard, measure})");

test("both inline scripts parse and the standalone preview has no external assets", () => {
  assert.equal(parts.length, 2);
  for (const part of parts) new vm.Script(part[1]);
  assert.doesNotMatch(html, /(?:src|href)=["']https?:|fetch\s*\(|innerHTML/);
});

test("all four fixtures expose the same seven controls", () => {
  assert.equal(Object.keys(preview.markets).length, 4);
  assert.equal(preview.fields.length, 7);
  for (const lang of Object.keys(preview.markets)) {
    const doc = preview.formatCard(lang);
    assert.deepEqual(Object.keys(doc.strings), Array.from(preview.fields));
    assert.ok(Object.values(doc.strings).every(x => x.trim()));
    assert.equal(doc.dir, lang === "ar-EG" ? "rtl" : "ltr");
    assert.equal(preview.labels.length, preview.fields.length);
  }
});

test("currency, decimal formatting and UTC date match each market", () => {
  for (const [lang, currency] of Object.entries({
    "en-US": "USD", "de-DE": "EUR", "ar-EG": "EGP", "zh-CN": "CNY"
  })) {
    const doc = preview.formatCard(lang);
    assert.equal(doc.currency, currency);
    assert.equal(doc.strings.price, new Intl.NumberFormat(lang, {
      style: "currency", currency
    }).format(doc.amount));
    const date = new Date(Date.UTC(2027, 8, 18));
    assert.equal(doc.strings.date, new Intl.DateTimeFormat(lang, {
      year: "numeric", month: "long", day: "numeric", timeZone: "UTC"
    }).format(date));
  }
});

test("overflow arithmetic distinguishes fits, horizontal clipping and vertical clipping", () => {
  for (const [width, height, x, y] of [[100,40,0,0],[99,39,0,0],[101,40,1,0],[100,58,0,18],[146,66,46,26]]) {
    const m = preview.measure({clientWidth:100, clientHeight:40, scrollWidth:width, scrollHeight:height});
    assert.deepEqual([m.excessX,m.excessY,m.clipped],[x,y,x+y>0]);
  }
});
