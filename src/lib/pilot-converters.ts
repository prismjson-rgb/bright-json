import { parseDocument } from "yaml";
import { isSafeNumber } from "lossless-json";
import { assertInputBudget, MAX_INPUT_CHARS, MAX_JSON_DEPTH, MAX_JSON_TOKENS } from "./input-limits";

export type PilotConverter = "csv-to-json" | "yaml-to-json" | "json-to-typescript";

function assertTextSize(input: string) {
  if (input.length > MAX_INPUT_CHARS) {
    throw new Error("Input exceeds one million characters. Split the document into smaller parts.");
  }
}

export function csvToJson(input: string, delimiter = ",", inferTypes = false): unknown[] {
  assertTextSize(input);
  input = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let closedQuote = false;
  let fields = 0;
  function endField() {
    if (++fields > MAX_JSON_TOKENS) throw new Error("CSV exceeds the processing limit of 50,000 fields.");
    row.push(cell);
    cell = "";
    closedQuote = false;
  }
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') { quoted = false; closedQuote = true; }
      else cell += char;
    } else if (char === '"' && !cell && !closedQuote) quoted = true;
    else if (char === delimiter) endField();
    else if (char === "\n" || char === "\r") {
      endField();
      rows.push(row);
      row = [];
      if (char === "\r" && input[i + 1] === "\n") i++;
    } else {
      if (closedQuote || char === '"') throw new Error("Invalid quote in CSV field.");
      cell += char;
    }
  }
  if (quoted) throw new Error("Unclosed quoted CSV field.");
  if (cell || row.length || closedQuote) {
    endField();
    rows.push(row);
  }
  const [headers, ...records] = rows;
  if (!headers) return [];
  if (headers.some((h) => !h) || new Set(headers).size !== headers.length) throw new Error("CSV headers must be non-empty and unique.");
  return records.map((values) => {
    if (values.length !== headers.length) throw new Error("Each CSV row must have the same number of fields as the header.");
    return Object.fromEntries(headers.map((header, index) => {
      const value = values[index];
      if (!inferTypes) return [header, value];
      if (value === "true") return [header, true];
      if (value === "false") return [header, false];
      if (value === "null") return [header, null];
      if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value)) {
        const number = Number(value);
        if (isSafeNumber(value) && (!Number.isInteger(number) || Number.isSafeInteger(number))) {
          return [header, number];
        }
      }
      return [header, value];
    }));
  });
}

export function yamlToJson(input: string): unknown {
  assertTextSize(input);
  const doc = parseDocument(input, { merge: true, uniqueKeys: true, intAsBigInt: true });
  if (doc.errors.length) throw doc.errors[0];
  const value = doc.toJS({ mapAsMap: true, maxAliasCount: 100 });

  let nodes = 0;
  function convert(node: unknown, depth: number): unknown {
    if (depth > MAX_JSON_DEPTH) throw new Error("YAML exceeds the nesting limit or contains a cyclic alias.");
    if (++nodes > MAX_JSON_TOKENS) throw new Error("Expanded YAML exceeds the processing limit. Split the document into smaller parts.");
    if (node instanceof Map) {
      return Object.fromEntries(Array.from(node, ([key, entry]) => {
        if (typeof key !== "string") throw new Error("JSON object keys must be strings. Quote non-string YAML keys before converting.");
        return [key, convert(entry, depth + 1)];
      }));
    }
    if (Array.isArray(node)) return node.map((item) => convert(item, depth + 1));
    if (typeof node === "bigint") {
      const number = Number(node);
      if (!Number.isSafeInteger(number)) throw new Error("Quote YAML integers outside JavaScript's safe range to preserve their exact value.");
      return number;
    }
    if (typeof node === "number" && !Number.isFinite(node)) {
      throw new Error("JSON has no value for YAML infinity or NaN. Use a quoted string or null.");
    }
    return node;
  }

  return convert(value, 0);
}

function typeFor(value: unknown, depth: number): string {
  if (value === null) return "null";
  if (Array.isArray(value)) {
    if (!value.length) return "unknown[]";
    if (value.every((item) => item !== null && typeof item === "object" && !Array.isArray(item))) {
      return `Array<${objectType(value as Record<string, unknown>[], depth)}>`;
    }
    const types = [...new Set(value.map((item) => typeFor(item, depth)))];
    return `Array<${types.join(" | ")}>`;
  }
  if (typeof value === "object") return objectType([value as Record<string, unknown>], depth);
  return typeof value;
}

function objectType(records: Record<string, unknown>[], depth: number): string {
  const properties = new Map<string, { present: number; types: Set<string> }>();
  for (const record of records) {
    for (const [key, value] of Object.entries(record)) {
      const type = typeFor(value, depth + 1);
      const property = properties.get(key);
      if (property) {
        property.present++;
        property.types.add(type);
      } else {
        properties.set(key, { present: 1, types: new Set([type]) });
      }
    }
  }
  if (!properties.size) return "Record<string, never>";
  const indent = "  ".repeat(depth + 1);
  const fields = Array.from(properties, ([key, { present, types }]) => {
    const name = /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);
    return `${indent}${name}${present < records.length ? "?" : ""}: ${[...types].join(" | ")};`;
  });
  return `{\n${fields.join("\n")}\n${"  ".repeat(depth)}}`;
}

export function jsonToTypeScript(input: string, rootName = "Root"): string {
  assertInputBudget(input);
  const reserved = new Set(["break", "case", "catch", "class", "const", "continue", "debugger", "default", "delete", "do", "else", "enum", "export", "extends", "false", "finally", "for", "function", "if", "import", "in", "instanceof", "new", "null", "return", "super", "switch", "this", "throw", "true", "try", "typeof", "var", "void", "while", "with", "as", "implements", "interface", "let", "package", "private", "protected", "public", "static", "yield", "any", "boolean", "constructor", "declare", "get", "module", "require", "number", "set", "string", "symbol", "type", "from", "of", "unknown", "never", "object", "undefined"]);
  if (!/^[A-Za-z_$][\w$]*$/.test(rootName) || reserved.has(rootName) || ["await", "Array", "Record"].includes(rootName)) {
    throw new Error("Choose a TypeScript identifier that is not a reserved word, Array or Record.");
  }
  return `export type ${rootName} = ${typeFor(JSON.parse(input), 0)};`;
}
