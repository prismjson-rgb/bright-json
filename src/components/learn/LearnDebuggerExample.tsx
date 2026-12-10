"use client";

import { useState } from "react";
import Link from "next/link";
import { encodeJson, isTooLarge } from "@/lib/share";

export function LearnDebuggerExample({ example }: { example: string }) {
  const [value, setValue] = useState(example);
  let href = "";
  try {
    href = `/app/?tool=json-debugger#json=${encodeJson(value)}`;
  } catch {
    // Oversized payloads can be pasted directly into the debugger.
  }
  const canOpen = Boolean(href) && !isTooLarge(href);

  return (
    <section className="learn-diagnostic" aria-label="Try this example in the JSON Debugger">
      <div className="learn-card-heading">Try this example in the JSON Debugger</div>
      <div className="learn-diagnostic-body">
        <label htmlFor="debugger-example">Edit the failing input or paste your own</label>
        <textarea id="debugger-example" spellCheck={false} value={value} onChange={(event) => setValue(event.target.value)} />
        {canOpen ? <a className="inline-flex min-h-11 items-center" href={href}>Diagnose in JSON Debugger →</a> : <p>Input is too large for a link. Open the <Link href="/tools/json-debugger/">JSON Debugger</Link> and paste it there.</p>}
      </div>
    </section>
  );
}
