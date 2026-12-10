---
title: "Duplicate Keys in JSON: What Happens"
metaTitle: "Duplicate Keys in JSON: Valid but Dangerous"
metaDescription: "JSON doesn't forbid duplicate object keys, but parsers disagree on what to do. Learn the real behavior, the security risks, and how to avoid them."
searchTitle: "JSON Duplicate Keys: Are They Allowed? What Happens"
searchDescription: "Can JSON have duplicate keys? The spec says names should be unique, but parsers disagree. See what each parser does and how to detect duplicates."
level: advanced
order: 45
keyTerms: [duplicate keys, json object, last wins, parser behavior, json security]
relatedTools: [json-validator, json-debugger]
relatedLearn: [json-null-vs-missing, common-mistakes]
publishedAt: "2026-06-25"
updatedAt: "2026-10-27"
---

**Quick answer:** The JSON spec **doesn't forbid** duplicate object keys, but it doesn't define what they mean either - so behavior is parser-dependent. Most parsers keep the **last** value (`{"a":1,"a":2}` → `2`), some keep the first, and a few error or collect both. This ambiguity is a real **security risk** when two systems parse the same payload differently. Avoid duplicates entirely; detect them by inspecting structure in the [JSON Structure Analyzer](/tools/json-structure-analyzer/).

## What does RFC 8259 say about duplicate keys?

[RFC 8259](https://www.rfc-editor.org/rfc/rfc8259) says the names in an object **SHOULD** be unique, but stops short of requiring it. So this is technically valid JSON:

```json
{ "role": "user", "role": "admin" }
```

Because the spec leaves it undefined, every parser is free to choose - and they don't agree.

## Which value wins when JSON has duplicate keys?

Most mainstream parsers keep the **last** occurrence, but none of this is guaranteed by the
standard - it is each implementation's choice:

| Parser | Default behavior with `{"role":"user","role":"admin"}` |
|---|---|
| JavaScript `JSON.parse` (ECMAScript) | Last wins → `"admin"` |
| Python `json` (stdlib) | Last wins; `object_pairs_hook` lets you detect or reject repeats |
| Go `encoding/json` | Last wins |
| Rust `serde_json` (into a map) | Last wins |
| Ruby `JSON.parse` | Last wins |
| PHP `json_decode` | Last wins |
| Java Jackson | Last wins by default; strict duplicate detection is opt-in |
| `jq` | Last wins |
| PostgreSQL `json` vs `jsonb` | `json` stores the raw text including both pairs; `jsonb` keeps the last |
| Strict validators and linters | Reject the document outright |

The PostgreSQL row is the clearest illustration of the hazard: the **same database** gives two
different answers depending on which column type you chose - see [JSON in PostgreSQL](/learn/json-in-postgres/).
You cannot rely on one answer across languages, which is exactly the problem.

## Are duplicate JSON keys a security risk?

Diverging behavior becomes a vulnerability when **two components parse the same JSON differently**. Imagine an auth gateway and a backend:

```json
{ "user": "alice", "role": "user", "role": "admin" }
```

If the gateway reads the *first* `role` (`"user"`) for its access check but the backend reads the *last* (`"admin"`) when acting, an attacker can smuggle elevated privileges past the check. The same class of confusion enables filter bypasses and request-smuggling-style attacks. For the broader picture, see [JSON Security Considerations](/learn/security/).

## How do you prevent duplicate keys in JSON?

- **Don't produce them.** Serializers (`JSON.stringify`, `json.dumps`) can't emit duplicate keys from a normal object/dict, so generating JSON from data is inherently safe - see [Parse and Stringify](/learn/parse-stringify/).
- **Reject them on input.** Use a parser or validator that errors on duplicates for untrusted data, or post-process to detect repeated keys before trusting the payload.
- **Inspect suspicious documents.** The [JSON Structure Analyzer](/tools/json-structure-analyzer/) surfaces the object's actual keys so repeats stand out, and the [JSON Validator](/tools/json-validator/) confirms overall validity.
- **Pin behavior** in security-sensitive code: parse once, in one place, and pass the resulting object around - never re-parse the raw text in a component that might disagree.

## Frequently asked questions

**Are duplicate keys valid in JSON?**
Technically yes - the spec says keys *should* be unique but doesn't forbid duplicates. Whether a parser accepts them, and which value it keeps, is undefined by the standard.

**Which value wins with duplicate keys?**
Most mainstream parsers (JavaScript, Python, Go) keep the **last** occurrence. But some keep the first, and some reject the input, so the behavior isn't portable.

**Are duplicate keys a security risk?**
Yes. If two systems parse the same payload and disagree on which duplicate wins, an attacker can slip different values past a check and into the action - a real source of auth-bypass and smuggling bugs.

**How do I prevent duplicate keys?**
Generate JSON with a serializer (which can't emit duplicates), and validate untrusted input with a parser that rejects them. Parse once and reuse the object rather than re-parsing the raw text.

## Continue learning

Explore related topics: [Sorting JSON Keys Alphabetically](/learn/sort-json-keys/), [How to Validate Webhook JSON Payloads](/learn/validate-webhook-payloads/), [Merging JSON Objects: Shallow vs Deep](/learn/merge-json-objects/).
