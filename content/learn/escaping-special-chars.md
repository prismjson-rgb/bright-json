---
title: Escaping and Special Characters
metaDescription: "Learn how JSON escaping works for quotes, backslashes, newlines, tabs, Unicode characters, and other special string values."
level: intermediate
order: 13
keyTerms: []
relatedTools: [json-validator, json-debugger, json-to-string, string-to-json]
relatedLearn: [json-bom-error, common-mistakes, syntax-rules]
publishedAt: "2025-12-04"
updatedAt: "2026-10-27"
---

**Quick answer:** Inside a JSON string you **must** escape the double quote (`\"`), the backslash (`\\`) and every control character below `U+0020` - including literal newlines and tabs, which have to be written `\n` and `\t`. Forward slash may be escaped as `\/` but does not have to be, and any Unicode character can be written `\uXXXX`. A raw newline inside a string is the most common escaping failure, and parsers report it as an unexpected token. Check escaping with the [JSON Validator](/tools/json-validator/).

## Required escape sequences

| Sequence | Meaning |
|----------|---------|
| `\"` | Double quote |
| `\\` | Backslash |
| `\/` | Forward slash (optional but allowed) |
| `\b` | Backspace |
| `\f` | Form feed |
| `\n` | Newline (line feed) |
| `\r` | Carriage return |
| `\t` | Horizontal tab |
| `\uXXXX` | Any Unicode character by code point |

## Common escaping examples

Embedding a double quote inside a string:

```json
"She said \"hello\" and walked away."
```

A Windows file path (backslashes must be doubled):

```json
"C:\\Users\\Alice\\Documents\\report.json"
```

A tab-separated value:

```json
"Name\tAge\tCity"
```

A multi-line string (literal newlines are not allowed - use `\n`):

```json
"Line one\nLine two\nLine three"
```

A copyright symbol using Unicode escape:

```json
"\u00A9 2024 JSON Prism"
```

An emoji using a Unicode surrogate pair:

```json
"\uD83D\uDE80"
```

## What happens if you include a raw newline?

A real newline character inside a JSON string is invalid. This will cause a parse error:

```json
{
  "note": "line one
line two"
}
```

Use `\n` instead:

```json
{
  "note": "line one\nline two"
}
```

## Do you need to escape forward slashes?

No. The JSON spec allows `\/` as an escape for `/`, but it is entirely optional. Both of these are valid:

```json
{"url": "https://example.com/api"}
```

```json
{"url": "https:\/\/example.com\/api"}
```

Some older JSON generators escape forward slashes by default. Both forms parse identically.

## Escaping in practice

Most programming languages and JSON libraries handle escaping automatically when you serialize data. You only need to think about escaping when you are writing raw JSON by hand or building JSON strings through string concatenation (which you should avoid - use a serializer instead).

## Frequently asked questions

**Which characters must be escaped in JSON?**
The double quote (`\"`), the backslash (`\\`), and every control character below `U+0020` - newline, tab, carriage return and the rest. Everything else may appear literally inside a string.

**How do I put a newline inside a JSON string?**
Write the two-character escape `\n`. A real line break inside a quoted string is a control character and makes the document invalid, which is why pasting multi-line text into JSON so often breaks it.

**Do I need to escape forward slashes in JSON?**
No. `\/` is permitted but never required. It exists mainly so JSON embedded in an HTML `<script>` block cannot accidentally contain the string `</script>`.

**How do I include emoji or non-ASCII characters in JSON?**
Write them literally, as long as the document is UTF-8 - which [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259) requires for data exchanged between systems. The `\uXXXX` form is the portable fallback, and characters outside the basic plane need a surrogate pair.

## Try it in JSON Prism

If your JSON contains escaped characters and you are unsure whether they are correct, paste it into the [JSON Formatter](/tools/json-formatter/) - it will display the actual decoded values clearly. For the underlying rules that govern all JSON strings, see [JSON Syntax Rules](/learn/syntax-rules/).

## Continue learning

Explore related topics: [The BOM Error: Unexpected Token at Position 0](/learn/json-bom-error/).
