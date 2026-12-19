# LocaleProof

[**Try the live checker**](https://weizechen020420-sketch.github.io/localeproof/) · [Layout review](https://weizechen020420-sketch.github.io/localeproof/preview.html) · [中文导读](https://weizechen020420-sketch.github.io/localeproof/#guide) · [Check engine](localeproof.js) · [Tests](test.cjs)

A translation moved a date in front of an amount. Another put a number where the application expects a name. Which change would break the formatter?

LocaleProof checks whether translated JSON messages preserve keys, structure and supported formatting tokens. The web app and Node CLI use the same JavaScript engine. The examples are synthetic. This is an AI-assisted engineering project.

## Review a release in one minute

1. Open **Draft example**. Four of ten messages pass. The six findings are listed below.
2. Choose **Named or braced token**, then click the line number. Add `{{team}}` to the invitation in the translation editor. The count updates to five passing messages.
3. Switch to **Fixed example** for a clean result. Switch back to **My edits** to resume your changes. Reloading clears the in-page edits.
4. Download a JSON report. It includes every finding, even when the screen is filtered.

| Message path | Draft problem | Repair |
| --- | --- | --- |
| `/workspace/invite` | The invitation lost the team name | Restore `{{team}}` |
| `/workspace/usage` | The argument order changed to `%d` then `%s` | Put the name before the credit count |
| `/workspace/quota` | Value is `null` | Supply translated text |
| `/workspace/help` | The key is missing | Add it under `workspace` |
| `/billing/cost` | `%.2f` became `%f` | Keep the two decimal places |
| `/billing/receipt` | A string became an object | Restore the string value |

**Two intentional passes.** The welcome message swaps `{team}` and `{name}`. The payment reminder places `%2$s` before `%1$s`. Both keep their bindings. Unnumbered `%s` and `%d` consume arguments in sequence. Their order matters.

## Test a localized subscription card

[Open the layout review](https://weizechen020420-sketch.github.io/localeproof/preview.html). A structurally valid translation can still disappear behind an ellipsis. Compare the original and revised versions of the same fictional subscription card. Start with German at 300 CSS pixels and 120% text size. Switch to Arabic to check right-to-left alignment. US English and Simplified Chinese are also available.

Change the card width or text size. Seven text boxes per layout are measured using the browser’s actual scroll and client dimensions. Orange outlines mark overflow. Compare the height of the two cards before adopting the wrapping fix. Download an audit to save the locale, text, dimensions and affected controls. The standalone `preview.html` also works offline.

Dates are formatted in UTC. Each market uses an independent synthetic price. There is no exchange-rate calculation or checkout. This review uses a fixed example, separate from the JSON input editors. It does not measure language quality, glyph coverage, overlapping elements or accessibility. Results depend on the browser and fonts.

## Run locally

Use Node.js 18 or later. Download or clone the repository and open a terminal in the repository directory. No package installation is needed.

```sh
node --test test.cjs test_preview.cjs
node check.cjs --fixed
node check.cjs --demo
```

The last command intentionally exits 1. To review your own UTF-8 catalogs and save the report, supply the reference file first.

```sh
node check.cjs en.json zh-CN.json > findings.json
```

| Exit | Meaning | Output |
| ---: | --- | --- |
| 0 | All supported checks passed | JSON on stdout |
| 1 | At least one issue needs review | JSON on stdout |
| 2 | Invalid catalog, unreadable file or usage error | JSON on stderr |

In a continuous integration job, run the command with the two files as a separate step. Preserve `findings.json` on failures. An invalid input leaves that file empty. Check stderr before treating an empty report as a successful release.

To use the web app offline, keep `index.html`, `examples.js` and `localeproof.js` together and open `index.html` in a modern browser. The page makes no requests to a translation service. Entered data stays in memory until reload. Browser extensions and form recovery can have their own storage behavior.

## Supported inputs

Use a top-level JSON object. The reference must contain at least one nonblank string. Objects and arrays may nest. Arrays compare by index. Extra target entries are findings. Missing branches produce one action for the parent, with every message underneath excluded from the passing count. One string can have several issues. A report may show all reference messages passing and still block on extra keys.

| Family | Examples | Matching rule |
| --- | --- | --- |
| Braced | `{name}`, `{order.id}`, `{0}`, `{{ count }}`, `$` followed immediately by `{total}` | Preserve exact family, case and count. Reordering is allowed. Horizontal padding inside double braces is ignored. |
| Explicit printf and literal percent | `%2$s`, `%1$.2f`, `%%` | Match exact token counts, in any order |
| Implicit printf | `%d`, `%s`, `%.2f`, `%08x` | Keep the exact sequence, including format and precision |

Token names use ASCII letters or an underscore first, followed by ASCII letters, digits, underscores, dots or hyphens. Single braces also accept numeric indices. The printf subset recognizes `s d i f u x X`, optional nonzero position, simple flags, numeric width and numeric precision. Use these rules on catalogs with the corresponding syntax. Plain percent text or literal braces can resemble a token. Do not mix explicit and implicit printf binding in one message.

The checker does not evaluate plural rules, ICU MessageFormat, arbitrary escape conventions, HTML, linguistic meaning or real formatter output. It can miss unsupported or malformed syntax, same-type argument swaps, reordered string arrays and untranslated strings. Run application tests and a language review before shipping.

**Bounds.** Each input allows up to 262,144 UTF-16 code units, 5,000 nodes including the root, 32 nesting levels below the root and 256 code units per key. Duplicate decoded keys are rejected. Repeated labels under different parents are valid.

## Hand off a finding

Use the JSON Pointer path in `issues[].path` to identify the entry. `~1` encodes a slash and `~0` encodes a tilde. Each source and target location gives a one-based line and zero-based UTF-16 selection offsets, with an exclusive end. A missing key points to the opening delimiter of its parent. The report omits full message strings. Keys, token names and offsets can still reveal sensitive details. Inspect the file before sharing.

**Suggested check for the next reviewer.** Restore the missing team token, rerun the check and confirm that the unrelated precision warning remains. Compare with [the corrected fixture](examples.js). A pass only describes the checks listed above.

## 中文导读

先打开[检查页](https://weizechen020420-sketch.github.io/localeproof/#guide)，看草稿中六处问题。点击问题右侧的行号可以选中译文。把 `{{team}}` 补回邀请语，结果会从 4/10 变为 5/10。切到修复稿，10 条全部通过。两次分数仅代表这组模拟文案的结构和参数检查结果。翻译是否准确仍需人工判断。

[布局检查页](https://weizechen020420-sketch.github.io/localeproof/preview.html#guide)可以切换中、英、德、阿拉伯语，改变卡片宽度和文字大小，查看七个文本区域是否被截断。网页会计算实际溢出像素，导出当前模拟场景的对比结果。
