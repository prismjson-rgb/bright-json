import { describe, expect, it } from "vitest";
import { DEBUGGER_EXAMPLES } from "./learn-error-messages";
import { decodeJson, encodeJson } from "./share";

describe("lesson debugger examples", () => {
  it("retains the invalid input including the invisible BOM through workspace sharing", () => {
    for (const example of Object.values(DEBUGGER_EXAMPLES)) {
      expect(() => JSON.parse(example)).toThrow();
      expect(decodeJson(encodeJson(example))).toBe(example);
    }
    expect(DEBUGGER_EXAMPLES["json-bom-error"].charCodeAt(0)).toBe(0xfeff);
  });
});
