"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { csvToJson, jsonToTypeScript, yamlToJson, type PilotConverter } from "@/lib/pilot-converters";
import { MAX_BODY_BYTES } from "@/lib/input-limits";

const samples: Record<PilotConverter, string> = {
  "csv-to-json": 'name,age\nAda,37\nLin,29',
  "yaml-to-json": 'name: Ada\nroles:\n  - admin\n  - editor',
  "json-to-typescript": '[{"name":"Ada","active":true},{"name":"Lin"}]',
};

export function InlinePilotConverter({ slug }: { slug: PilotConverter }) {
  const [input, setInput] = useState(samples[slug]);
  const [delimiter, setDelimiter] = useState(",");
  const [inferTypes, setInferTypes] = useState(false);
  const [indent, setIndent] = useState(2);
  const [rootName, setRootName] = useState("Root");
  const [uploadError, setUploadError] = useState("");
  const uploadId = useRef(0);
  const deferredInput = useDeferredValue(input);
  const { output, error } = useMemo(() => {
    if (!deferredInput.trim()) return { output: "", error: "" };
    try {
      if (slug === "json-to-typescript") return { output: jsonToTypeScript(deferredInput, rootName), error: "" };
      const value = slug === "csv-to-json" ? csvToJson(deferredInput, delimiter, inferTypes) : yamlToJson(deferredInput);
      return { output: JSON.stringify(value, null, indent), error: "" };
    } catch (exception) {
      return { output: "", error: exception instanceof Error ? exception.message : "Conversion failed." };
    }
  }, [slug, deferredInput, delimiter, inferTypes, indent, rootName]);

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0b1624] p-4 text-slate-200 shadow-xl">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="cursor-pointer rounded border border-white/20 px-3 py-2">Upload file
          <input type="file" className="sr-only" accept=".csv,.tsv,.yaml,.yml,.json,text/plain" onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const id = ++uploadId.current;
            if (file.size > MAX_BODY_BYTES) {
              setUploadError("Choose a file of 4 MB or less.");
              return;
            }
            try {
              const text = await file.text();
              if (id === uploadId.current) {
                setInput(text);
                setUploadError("");
              }
            } catch {
              if (id === uploadId.current) setUploadError("The file could not be read.");
            }
          }} />
        </label>
        {slug === "csv-to-json" && <>
          <label>Delimiter <select className="bg-slate-800 p-1" value={delimiter} onChange={(event) => setDelimiter(event.target.value)}><option value=",">Comma</option><option value=";">Semicolon</option><option value={"\t"}>Tab</option></select></label>
          <label><input type="checkbox" checked={inferTypes} onChange={(event) => setInferTypes(event.target.checked)} /> Infer types</label>
        </>}
        {slug !== "json-to-typescript" && <label>Indent <select className="bg-slate-800 p-1" value={indent} onChange={(event) => setIndent(Number(event.target.value))}><option value={2}>2 spaces</option><option value={4}>4 spaces</option><option value={0}>None</option></select></label>}
        {slug === "json-to-typescript" && <label>Root name <input className="w-28 rounded bg-slate-800 p-1" value={rootName} onChange={(event) => setRootName(event.target.value)} /></label>}
      </div>
      {uploadError && <p role="alert" className="mt-2 text-sm text-red-300">{uploadError}</p>}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <label className="text-sm">Input<textarea className="mt-2 h-48 w-full resize-y rounded bg-slate-900 p-3 font-mono text-sm" value={input} onChange={(event) => {
          uploadId.current++;
          setUploadError("");
          setInput(event.target.value);
        }} spellCheck={false} /></label>
        <label className="text-sm">Output<textarea className="mt-2 h-48 w-full resize-y rounded bg-slate-900 p-3 font-mono text-sm" value={output} readOnly /></label>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
        <span>Runs in your browser</span>
        {slug === "csv-to-json" && <Link href="/tools/json-to-csv/">Reverse: JSON to CSV Converter →</Link>}
        {slug === "yaml-to-json" && <Link href="/tools/json-to-yaml/">Reverse: JSON to YAML Converter →</Link>}
        {slug === "json-to-typescript" && <Link href="/tools/json-formatter/">Format JSON →</Link>}
      </div>
    </div>
  );
}
