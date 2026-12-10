---
title: Pretty Print vs Minified
metaDescription: "Learn the difference between pretty-printed and minified JSON, when to use each format, and how formatting affects file size."
level: practical
order: 11
keyTerms: []
relatedTools: [json-formatter, json-trimmer]
relatedLearn: [minify-json, parse-stringify]
publishedAt: "2025-12-03"
updatedAt: "2026-10-27"
---

**Quick answer:** Pretty-printed JSON adds indentation and newlines for humans; minified JSON strips every optional byte of whitespace. **The data is identical** - only the formatting differs, and both parse to exactly the same value. Use minified for anything crossing a network or sitting in storage, and pretty-printed for config files, committed fixtures and debugging. Whitespace is typically **10-30%** of an unminified payload before gzip. Switch a document between the two with the [JSON Formatter](/tools/json-formatter/).

## What is pretty-printed JSON?

Pretty-printed JSON (also called "formatted" or "beautified" JSON) adds indentation and line breaks to make the structure visually clear:

```json
{
  "user": {
    "name": "Alice",
    "age": 30,
    "roles": [
      "admin",
      "editor"
    ]
  }
}
```

Use pretty-printed JSON for:
- Configuration files checked into version control
- API responses during development and debugging
- Log files where humans need to read the output
- Documentation and README examples

## What is minified JSON?

Minified JSON strips every whitespace character that is not inside a string value:

```json
{"user":{"name":"Alice","age":30,"roles":["admin","editor"]}}
```

Use minified JSON for:
- HTTP API responses in production (smaller payload = faster transfer)
- Storing JSON in databases where each byte counts
- Embedding JSON in JavaScript bundles
- Any context where machines read it but humans do not

## How much size difference does minification make?

The difference depends on the amount of whitespace in the original document. For large responses, measure both forms and their compressed transfer sizes before deciding whether minification matters for your workload.

## Does formatting change the data?

No. Whitespace outside string values is not meaningful in JSON. The two forms below are identical to every JSON parser:

```json
{
  "x": 1,
  "y": 2
}
```

```json
{"x":1,"y":2}
```

The only exception: whitespace inside a string value is part of the data and is preserved exactly.

## How do I convert between the two?

In JavaScript:

```json
{"name": "Alice", "score": 42}
```

```javascript
// Minify: parse then re-stringify without indent
const minified = JSON.stringify(JSON.parse(jsonString));

// Pretty-print: parse then re-stringify with indent
const pretty = JSON.stringify(JSON.parse(jsonString), null, 2);
```

Or use a tool - no code required.

## Frequently asked questions

**Does minifying JSON change the data?**
No. Whitespace between tokens carries no meaning in JSON, so a pretty-printed and a minified document parse to exactly the same value.

**Should I minify JSON in production?**
Minify anything crossing a network or sitting in storage, and keep pretty-printed files for configuration, committed fixtures and anything a human will diff or review.

**How much smaller is minified JSON?**
Whitespace is typically 10-30% of a pretty-printed document, so that is roughly what you save. Over a gzipped connection the gap narrows a lot, because indentation compresses extremely well.

## Try it in JSON Prism

The [JSON Formatter](/tools/json-formatter/) converts between pretty and minified with one click. To strip comments, extra whitespace, or redundant keys before minifying, run it through the [JSON Trimmer](/tools/json-trimmer/) first.

## Continue learning

Explore related topics: [Sorting JSON Keys Alphabetically](/learn/sort-json-keys/).
