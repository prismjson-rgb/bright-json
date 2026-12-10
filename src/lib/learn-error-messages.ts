export const ERROR_MESSAGES = [
  { message: "Unexpected token < in JSON at position 0", parser: "Older V8", cause: "An HTML response arrived instead of JSON.", fix: "Check the response status, URL and content type.", lesson: "unexpected-token-in-json" },
  { message: "Unexpected end of JSON input", parser: "V8, empty input", cause: "The input is empty, truncated or missing a closing delimiter.", fix: "Check the response and close the structure.", lesson: "unexpected-end-of-json-input" },
  { message: "Expected double-quoted property name in JSON at position 7 (line 1 column 8)", parser: "Modern V8", cause: "A trailing comma precedes the closing brace.", fix: "Remove the final comma.", lesson: "fixing-trailing-commas" },
  { message: "Unexpected token ' in JSON at position 1", parser: "Older V8", cause: "A string or property uses single quotes.", fix: "Use double quotes for JSON strings and keys.", lesson: "fix-single-quotes-json" },
  { message: "Expecting property name enclosed in double quotes: line 1 column 2 (char 1)", parser: "Python", cause: "An object key is unquoted.", fix: "Wrap the key in double quotes.", lesson: "fix-unquoted-keys-json" },
  { message: "Expected ',' or '}' after property value in JSON at position 7 (line 1 column 8)", parser: "Modern V8", cause: "A comma is missing between object members.", fix: "Insert a comma between the members.", lesson: "missing-comma-json" },
  { message: "Unexpected UTF-8 BOM (decode using utf-8-sig): line 1 column 1 (char 0)", parser: "Python", cause: "A byte-order mark appears before the JSON text.", fix: "Strip the BOM or decode with utf-8-sig.", lesson: "json-bom-error" },
  { message: "Expected ':' after property name in JSON at position 5 (line 1 column 6)", parser: "Modern V8", cause: "A colon is missing after an object key.", fix: "Inspect the offset and add the colon after the key.", lesson: "json-parse-error-position" },
  { message: "Unexpected token o in JSON at position 1", parser: "Older V8", cause: "An object was passed to JSON.parse instead of JSON text.", fix: "Use the object directly or pass JSON text to the parser.", lesson: "parse-stringify" },
  { message: "Unexpected non-whitespace character after JSON at position 8 (line 2 column 1)", parser: "Modern V8", cause: "Two JSON values appear one after the other.", fix: "Parse each JSONL line separately or wrap the values in an array.", lesson: "json-vs-jsonl" },
  { message: "Bad control character in string literal in JSON at position 5 (line 1 column 6)", parser: "Modern V8", cause: "A string contains a raw newline or tab.", fix: "Escape the control character inside the string.", lesson: "escaping-special-chars" },
] as const;

export const DEBUGGER_EXAMPLES: Record<string, string> = {
  "unexpected-token-in-json": "<html>Not found</html>",
  "unexpected-end-of-json-input": '{"items": [1, 2',
  "json-bom-error": '\uFEFF{"ok": true}',
};
