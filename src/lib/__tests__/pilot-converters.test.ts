import { describe, expect, it } from "vitest";
import { csvToJson, jsonToTypeScript, yamlToJson } from "../pilot-converters";

describe("pilot converters", () => {
  it("handles quoted CSV fields, optional inference and leading zeros", () => {
    expect(csvToJson('sku;count;note\r\n001;3;"a;""b"""', ";", true)).toEqual([
      { sku: "001", count: 3, note: 'a;"b"' },
    ]);
    expect(() => csvToJson('a,b\n"oops,b')).toThrow();
    expect(() => csvToJson("a,a\n1,2")).toThrow();
    expect(() => csvToJson("a,b\n1")).toThrow();
    expect(csvToJson('\uFEFF"id"\tvalue\n1\t9007199254740993e0\n2\t0.10000000000000001', "\t", true)).toEqual([
      { id: 1, value: "9007199254740993e0" },
      { id: 2, value: "0.10000000000000001" },
    ]);
  });
  it("resolves YAML merges and rejects duplicate keys", () => {
    expect(yamlToJson("base: &base\n  count: 2\nitem:\n  <<: *base\n  name: Ada"))
      .toEqual({ base: { count: 2 }, item: { count: 2, name: "Ada" } });
    expect(() => yamlToJson("a: 1\na: 2")).toThrow();
    expect(() => yamlToJson("a: .inf")).toThrow("NaN");
    expect(() => yamlToJson("a: 9007199254740993")).toThrow("safe range");
    expect(() => yamlToJson("? [a, b]\n: 1")).toThrow("keys must be strings");
  });
  it("infers optional properties and distinct types from object arrays", () => {
    expect(jsonToTypeScript('[{"id":1,"name":"Ada"},{"id":2,"active":true}]', "Item"))
      .toBe("export type Item = Array<{\n  id: number;\n  name?: string;\n  active?: boolean;\n}>;");
    expect(() => jsonToTypeScript("{}", "bad name")).toThrow();
  });
});
