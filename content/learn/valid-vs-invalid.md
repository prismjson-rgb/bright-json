---
title: Valid vs Invalid JSON
metaDescription: "Learn what makes JSON valid or invalid, with examples of trailing commas, single quotes, comments, and unsupported values."
level: comfortable
order: 8
keyTerms: []
relatedTools: [json-validator, json-debugger]
relatedLearn: [common-mistakes, syntax-rules, unexpected-token-in-json]
publishedAt: "2025-12-03"
updatedAt: "2026-10-27"
---

**Quick answer:** JSON is valid when it satisfies [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259) exactly: one root value, double-quoted string keys, no trailing commas, no comments, lowercase `true`/`false`/`null`, and no JavaScript-only values such as `undefined`, `NaN` or `Infinity`. A single character out of place fails the **whole document** - there is no partial parse. Valid is not the same as correct, though: a document can parse cleanly and still be wrong for your schema. Find the exact failure position with the [JSON Debugger](/tools/json-debugger/).

## What makes JSON valid?

A valid JSON document must satisfy all of these:

- The root value is an object `{}`, array `[]`, string, number, boolean, or null
- All object keys are strings in double quotes
- Strings use double quotes - not single quotes, not backticks
- No trailing commas after the last item in an object or array
- `true`, `false`, and `null` are lowercase
- No comments of any kind
- No JavaScript-only values like `undefined`, `NaN`, or `Infinity`

## Valid vs invalid examples

```json
{"a": 1, "b": [2, 3]}
```

That is valid. Now compare these common mistakes:

**Trailing comma** - parse error in every standard parser:

```json
{"name": "Alice", "age": 30,}
```

**Single quotes** - valid JavaScript, invalid JSON:

```json
{'name': 'Alice'}
```

**Unquoted key** - valid JavaScript object literal, invalid JSON:

```json
{name: "Alice"}
```

**`undefined` is not a JSON value** - use `null` or omit the property:

```json
{"result": undefined}
```

**`NaN` and `Infinity` are not valid** - JSON has no representation for these:

```json
{"ratio": NaN, "limit": Infinity}
```

**Comments are not allowed** - even `//` breaks JSON parsers:

```json
{
  "port": 3000
  // default port
}
```

## Why is JSON so strict?

JSON's strictness is intentional. A simpler grammar means parsers in any language can be small, fast, and interoperable. JSON5, JSONC, and YAML relax these rules - but they are not JSON and cannot be parsed by `JSON.parse()`.

## How to tell if JSON is valid

1. Try `JSON.parse(yourString)` in a browser console - it throws a `SyntaxError` with a line number if invalid
2. Paste into an online validator
3. Look at the error message - it usually says "Unexpected token" and points to the problem character

## What is the difference between valid JSON and valid data?

JSON can be syntactically valid but semantically wrong. For example, this is valid JSON:

```json
{
  "age": -999,
  "email": "not-an-email",
  "status": "launched"
}
```

It parses without error, but the values may break your application. That is where JSON Schema validation comes in - see [JSON Schema Basics](/learn/json-schema-basics/).

## Frequently asked questions

**How do I know whether my JSON is valid?**
Parse it - any parser is the authority, since validity is defined by the grammar rather than by taste. The usual culprits are a trailing comma, single quotes, unquoted keys, comments, and JavaScript-only values such as `undefined` or `NaN`.

**Is an empty file valid JSON?**
No. A JSON document must contain exactly one value, so empty input is a parse error. `{}`, `[]`, `null`, `0` and `""` are all valid documents.

**Can JSON have comments?**
No. JSON has no comment syntax at all - neither `//` nor `/* */`. Use JSON5 or JSONC if your file is hand-edited, or carry the note in an ordinary key such as `"_comment"`.

**Why does my JSON fail when it looks correct?**
Usually an invisible character: a [byte order mark](/learn/json-bom-error/) at the start of the file, a curly quote pasted in from a word processor, or a raw newline inside a string.

## Try it in JSON Prism

Paste suspect JSON into the [JSON Validator](/tools/json-validator/) for an instant validity check with precise error locations. For deeper debugging - including identifying where data violates expected shapes - try the [JSON Debugger](/tools/json-debugger/).

## Continue learning

Explore related topics: [How to Validate Webhook JSON Payloads](/learn/validate-webhook-payloads/), [The BOM Error: Unexpected Token at Position 0](/learn/json-bom-error/), [Duplicate Keys in JSON: What Happens](/learn/json-duplicate-keys/).
