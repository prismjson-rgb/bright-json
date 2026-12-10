---
title: CSV to JSON Converter
metaTitle: CSV to JSON Converter – Free Online | JSON Prism
metaDescription: Convert CSV to JSON in your browser. Choose a delimiter and optional type inference, then copy an array of objects. Nothing is uploaded.
summary: Turn a CSV table into an array of JSON objects without uploading your data.
category: Convert
badge: Transform
order: 7.11
keywords: [csv to json, csv to json converter]
relatedTools: [json-to-csv, json-converter, json-formatter]
relatedLearn: [convert-json-to-csv, json-vs-xml-csv]
highlights:
  - Paste or upload a CSV file
  - Choose a delimiter and optional type inference
  - Convert privately in your browser
useCases:
  - Importing spreadsheet rows into an API
  - Preparing JSON fixtures from CSV data
faqs:
  - question: How are CSV headers used?
    answer: The first row supplies object keys. Headers must be unique and non-empty, and every data row must have the same number of fields.
  - question: Are values converted to numbers automatically?
    answer: Values stay strings by default. Enable type inference to convert true, false, null and safe JSON-shaped numbers. Leading-zero integers remain strings.
  - question: Can quoted fields contain commas and line breaks?
    answer: Yes. Quote the entire field and double any quote inside it. Line breaks inside quoted fields stay in the value.
  - question: Are dotted headers converted into nested objects?
    answer: No. A header such as address.city remains a literal property name. Check the structure before sending the result to an API.
---
## How the conversion works

The first row names the columns. Each following row becomes an object in a JSON array, with one property per header. Headers are case-sensitive and must be unique and non-empty. Each row needs the same number of fields as the header, so an incomplete row produces an error rather than silently moving values to the wrong property. Commas are the default separator, but the delimiter menu also offers semicolons and tabs.

Quoted fields can contain the delimiter, a line break or a double quote. Use two double quotes to represent a literal double quote inside a quoted field. A byte-order mark at the start of the first header is removed. Dotted column names such as `address.city` remain literal keys rather than becoming nested objects. The [JSON to CSV Converter](/tools/json-to-csv/) flattens nested objects to dotted columns, so check this distinction when round-tripping data.

## Worked example: a simple table

Input:

```csv
name,age
Ada,37
Lin,29
```

With inference off, the output is:

```json
[{"name":"Ada","age":"37"},{"name":"Lin","age":"29"}]
```

## Worked example: quoted cells and leading zeros

Input:

```csv
sku,address.city,note
001,Paris,"said ""hello"""
```

With inference enabled, the output is:

```json
[{"sku":"001","address.city":"Paris","note":"said \"hello\""}]
```

`001` stays text because converting it to a number would remove its leading zeros. The dotted name stays a single JSON key. Quoted empty cells and unquoted empty cells both become empty strings.

## Options and limits

Choose comma, semicolon or tab to match the source file. With **Infer types** off, every cell stays a string. When enabled, lowercase `true`, `false` and `null` become their JSON equivalents. JSON-shaped numbers that JavaScript can round-trip safely become numbers. Unsafe integers, decimals that would lose precision and integers with leading zeros stay strings. Leave inference off when you need to preserve the original spelling of every value.

Indent controls how many spaces appear in the output. The converter accepts uploads up to 4 MB and processes up to one million characters or 50,000 CSV fields per conversion. Unicode text is retained. CSV has no native null or nested object type, and an empty cell is not automatically a JSON null. If a field contains JSON text, it remains a string. Review the result with the [JSON Formatter](/tools/json-formatter/) before using it.

## Do it in code

Python's standard library reads the header and returns strings:

```python
import csv, json, io
rows = list(csv.DictReader(io.StringIO("name,age\nAda,37")))
print(json.dumps(rows, ensure_ascii=False, indent=2))
```

For a known, simple CSV without quoted delimiters, JavaScript can map fields like this. Use a CSV parser for general files with quoted commas or newlines.

```js
const [header, ...rows] = "name,age\nAda,37".split("\n");
const keys = header.split(",");
const result = rows.map(row => Object.fromEntries(row.split(",").map((value, i) => [keys[i], value])));
```

The [CSV conversion lesson](/learn/convert-json-to-csv/) explains how tabular data differs from nested JSON. For the other direction, use the [JSON to CSV Converter](/tools/json-to-csv/).
