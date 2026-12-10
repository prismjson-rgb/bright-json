---
title: JSON Schema - Structure Your Data
level: intermediate
order: 12
metaTitle: "JSON Schema Tutorial: Validate and Define JSON Structure"
metaDescription: "JSON Schema defines and validates JSON structure. Learn type checking, required fields, patterns, and validation tools."
keyTerms: []
relatedTools: [json-schema-validator, json-validator, json-best-practices-checker]
relatedLearn: [validate-llm-json-schema, common-patterns, valid-vs-invalid]
publishedAt: "2025-12-10"
updatedAt: "2026-10-27"
---

**Quick answer:** JSON Schema is a **vocabulary for describing and validating JSON structure** - which properties are required, what type each must be, and what values are allowed. It works as a type system for JSON across every language, so you can reject bad API requests before processing them, catch response drift in tests, and generate both documentation and TypeScript types from one source of truth. Validate a document against a schema with the [JSON Schema Validator](/tools/json-schema-validator/).

## Why use JSON Schema?

Without a schema, you discover data problems at runtime - a missing field causes a null pointer exception, an unexpected string breaks a calculation. JSON Schema moves this check earlier:

- Validate API request bodies before processing them
- Validate API responses in tests to catch schema drift
- Generate documentation and TypeScript types from a single source of truth
- Enable autocomplete in editors that understand JSON Schema (VS Code does)

## Basic schema structure

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "name": {"type": "string"},
    "age": {"type": "number", "minimum": 0},
    "email": {"type": "string", "format": "email"}
  },
  "required": ["name", "email"]
}
```

This schema says: the data must be an object, it must have `name` (string) and `email` (string in email format), and `age` is optional but must be a non-negative number if present.

## Key schema keywords

| Keyword | Purpose |
|---------|---------|
| `type` | Value type: string, number, integer, boolean, null, object, array |
| `properties` | Define allowed keys and their schemas |
| `required` | List of keys that must be present |
| `minimum` / `maximum` | Numeric bounds |
| `minLength` / `maxLength` | String length bounds |
| `pattern` | Regex pattern a string must match |
| `enum` | List of allowed values |
| `format` | Semantic format: email, uri, date, date-time |
| `items` | Schema for array elements |
| `additionalProperties` | Whether unknown keys are allowed |

## A more complete example

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": {"type": "integer", "minimum": 1},
    "username": {"type": "string", "minLength": 3, "maxLength": 32},
    "email": {"type": "string", "format": "email"},
    "role": {"type": "string", "enum": ["admin", "editor", "viewer"]},
    "tags": {
      "type": "array",
      "items": {"type": "string"},
      "maxItems": 10
    },
    "createdAt": {"type": "string", "format": "date-time"}
  },
  "required": ["id", "username", "email", "role"],
  "additionalProperties": false
}
```

`additionalProperties: false` means any key not listed in `properties` will cause a validation failure - useful for strict API contracts.

## Validating data against a schema in JavaScript

```javascript
// Using Ajv (the most popular JSON Schema validator)
import Ajv from "ajv";
import addFormats from "ajv-formats";

const ajv = new Ajv();
addFormats(ajv);

const validate = ajv.compile(schema);
const valid = validate(data);

if (!valid) {
  console.log(validate.errors);
}
```

## JSON Schema in other languages

- Python: `jsonschema` library (`pip install jsonschema`)
- Go: `gojsonschema` or `santhosh-tekuri/jsonschema`
- Java: `json-schema-validator` (Everit or networknt)
- PHP: `justinrainbow/json-schema`

## Frequently asked questions

**What is JSON Schema used for?**
Describing the shape JSON must have, and validating documents against that description - which properties are required, what type each must be, and which values are allowed. It lets you reject malformed data at the boundary instead of discovering it deep in your code.

**Is JSON Schema part of the JSON specification?**
No. JSON Schema is a separate specification with its own version history, published as numbered drafts. A document can be perfectly valid JSON and still violate your schema.

**How do I make a field required in JSON Schema?**
List its name in the `required` array on the enclosing object, not on the property itself. Note that being required only means the key must be present - allowing or forbidding `null` is a separate rule about its type.

## Try it in JSON Prism

Paste a document and a schema side by side in the [JSON Schema Validator](/tools/json-schema-validator/) to see exactly which keyword failed and where. The [JSON Best Practices Checker](/tools/json-best-practices-checker/) analyzes your JSON for structural problems without requiring you to write a schema at all. For a visual breakdown of your JSON's structure - types, depths, key frequency - use the [JSON Structure Analyzer](/tools/json-structure-analyzer/).

## Continue learning

Explore related topics: [JSON in Go: Marshal, Unmarshal, and Struct Tags](/learn/json-in-go/), [Sorting JSON Keys Alphabetically](/learn/sort-json-keys/), [JSON in PostgreSQL: json vs jsonb](/learn/json-in-postgres/), [JSON Tree View vs Graph View: Which to Use](/learn/tree-vs-graph-view/), [How to Validate Webhook JSON Payloads](/learn/validate-webhook-payloads/), [Dates in JSON: The Right Way](/learn/json-dates/), [JSON vs Protocol Buffers (Protobuf)](/learn/json-vs-protobuf/), [Duplicate Keys in JSON: What Happens](/learn/json-duplicate-keys/).
