---
title: YAML to JSON Converter
metaTitle: YAML to JSON Converter – Free Online | JSON Prism
metaDescription: Convert YAML to JSON in your browser, including YAML anchors and merge keys. Paste or upload a file and copy the formatted result.
summary: Convert YAML configuration and data into JSON locally in your browser.
category: Convert
badge: Transform
order: 7.21
keywords: [yaml to json, yaml to json converter]
relatedTools: [json-to-yaml, json-converter, json-formatter]
relatedLearn: [json-vs-yaml, json-alternatives]
highlights:
  - Paste or upload YAML
  - Resolve anchors and merge keys
  - Convert in your browser
useCases:
  - Converting configuration into JSON
  - Inspecting nested YAML as JSON
faqs:
  - question: Are YAML comments included in JSON?
    answer: No. JSON has no comment syntax, so comments are omitted from the converted data.
  - question: Does conversion resolve YAML anchors?
    answer: Yes. Aliases are resolved and merge keys are applied before JSON is produced, subject to an alias expansion limit.
  - question: What happens to YAML strings and numbers?
    answer: YAML scalar parsing determines their values. Quote identifiers and numbers that must remain strings, such as codes with leading zeros.
  - question: Can I convert multiple YAML documents at once?
    answer: The converter expects one YAML document. Convert separate documents one at a time.
---
## How the conversion works

YAML mappings become JSON objects, sequences become arrays, and scalar values become strings, numbers, booleans or null according to the parser. Indentation gives YAML its structure, so inconsistent indentation can produce an error. Quote numeric or boolean keys to use them as JSON object names. Complex keys need to be rewritten as strings. YAML comments and formatting do not appear in the JSON output.

Anchors label a value and aliases reuse it. The converter resolves aliases and applies YAML merge keys before producing JSON, so the output contains the expanded data. The parser limits alias expansion to avoid excessive work. Duplicate YAML mapping keys are rejected. A document must contain valid YAML and the converter handles one document at a time.

## Worked example: simple mapping

Input:

```yaml
name: Ada
active: true
roles:
  - editor
  - admin
```

Output:

```json
{"name":"Ada","active":true,"roles":["editor","admin"]}
```

## Worked example: anchors and merge keys

Input:

```yaml
defaults: &defaults
  retries: 3
  region: east
service:
  <<: *defaults
  region: west
```

Output:

```json
{"defaults":{"retries":3,"region":"east"},"service":{"retries":3,"region":"west"}}
```

The explicit `region` in `service` overrides the merged value. The anchor itself has no JSON representation, so it does not appear in the output.

## Options and limits

Choose two spaces, four spaces or no indentation for the resulting JSON. The converter accepts uploads up to 4 MB and processes up to one million characters and 64 nesting levels on your device. Unicode is preserved in JSON strings. Quote integers outside JavaScript's safe range and decimals that need exact precision. The converter rejects infinity and NaN because JSON has no equivalent numeric values. YAML null values become JSON `null`. Custom YAML tags may not retain their original type.

For a predictable round trip, use string keys and ordinary JSON-compatible values. Check generated data with the [JSON Validator](/tools/json-validator/) and use the [JSON to YAML Converter](/tools/json-to-yaml/) for the reverse direction. The [JSON vs YAML lesson](/learn/json-vs-yaml/) explains why the formats differ.

## Do it in code

Python with PyYAML parses a document into a Python value before encoding it:

```python
import json, yaml
data = yaml.safe_load("name: Ada\nactive: true")
print(json.dumps(data, ensure_ascii=False, indent=2))
```

JavaScript with the `yaml` package can convert a document in the same way:

```js
import { parse } from "yaml";
const data = parse("name: Ada\nactive: true", { merge: true });
console.log(JSON.stringify(data, null, 2));
```
