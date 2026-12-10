---
title: JSON to TypeScript Converter
metaTitle: JSON to TypeScript Converter – Free Online | JSON Prism
metaDescription: Generate TypeScript types from JSON in your browser. Inspect inferred fields, optional properties and arrays without uploading your data.
summary: Generate a TypeScript type from sample JSON in your browser.
category: Convert
badge: Transform
order: 7.31
keywords: [json to typescript, json to typescript converter]
relatedTools: [json-formatter, json-validator, json-converter]
relatedLearn: [parse-json-javascript, json-schema-basics]
highlights:
  - Paste or upload a JSON example
  - Infer optional fields in object arrays
  - Generate types locally in your browser
useCases:
  - Drafting types for API response examples
  - Exploring the shape of JSON fixtures
faqs:
  - question: How are optional properties inferred?
    answer: A property is optional when it appears in some but not all objects in the same array. The output reflects only the examples supplied.
  - question: What type is an empty array?
    answer: An empty array becomes unknown[] because the sample provides no information about its elements.
  - question: How are mixed values represented?
    answer: Different observed types are combined into a TypeScript union. JSON null becomes the null type.
  - question: Does the converter validate future API responses?
    answer: No. TypeScript types are compile-time declarations. Use runtime validation such as JSON Schema to check external data.
---
## How the conversion works

Paste a JSON value and the converter creates an exported TypeScript type alias. JSON strings, numbers and booleans map to `string`, `number` and `boolean`. Null becomes `null`. Objects become nested object types, and arrays become `Array<...>` with a union when their elements have different shapes or primitive types. An empty array becomes `unknown[]` because no element type can be inferred.

For an array containing objects, the converter gathers property names across all records. A property missing from some records receives the optional `?` marker. Property names that are not valid identifiers are quoted. The type describes the examples given and cannot predict fields or variants absent from the input.

## Worked example: one object

Input:

```json
{"name":"Ada","active":true}
```

Output:

```typescript
export type Root = {
  name: string;
  active: boolean;
};
```

## Worked example: optional fields and null

Input:

```json
[{"id":1,"label":null},{"id":2}]
```

Output:

```typescript
export type Root = Array<{
  id: number;
  label?: null;
}>;
```

The optional marker means the property was absent in one record. It is different from `null`, which was explicitly present in the other record. Include representative records before relying on an inferred type.

## Options and limits

Set **Root name** to the exported type name. It must begin with a letter, underscore or dollar sign. Choose a name outside the TypeScript keywords and the built-in names `Array` and `Record`. Files up to 4 MB can be uploaded. The converter processes up to one million characters and 64 nesting levels on your device. Unicode in property names is retained using quoted TypeScript property names when needed. JSON numbers become `number`. Preserve big identifiers as strings in the source JSON when you need their exact values.

Null is a distinct type, and empty objects become `Record<string, never>`. This is a snapshot of sample data rather than a complete contract. TypeScript declarations do not validate data at runtime. Review generated types against the API documentation and consider a schema for validation.

## Do it in code

Python can produce a type alias for a simple flat object:

```python
import json
sample = json.loads('{"name":"Ada","active":true}')
types = {str: "string", bool: "boolean", int: "number", float: "number"}
fields = [f"  {json.dumps(key)}: {types[type(value)]};" for key, value in sample.items()]
print("export type Root = {\n" + "\n".join(fields) + "\n};")
```

JavaScript can produce the same flat object type. For nested objects, arrays and optional properties, use the converter above or a full generator.

```js
const sample = JSON.parse('{"name":"Ada","active":true}');
const fields = Object.entries(sample).map(([key, value]) =>
  `  ${JSON.stringify(key)}: ${typeof value};`
);
console.log(`export type Root = {\n${fields.join("\n")}\n};`);
```

Use the [JSON Formatter](/tools/json-formatter/) to inspect sample input, and read [JSON Schema basics](/learn/json-schema-basics/) for runtime validation.
