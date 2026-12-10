"use client";

import JsonViewerClient from "./JsonViewerClient";
import { Providers } from "./Providers";
import { Toaster } from "./ui/sonner";
import type { WorkspaceStart } from "@/lib/workspace-start";

export default function Workspace({ draft, selection }: WorkspaceStart) {
  return (
    <Providers>
      <JsonViewerClient draft={draft} selection={selection} />
      <Toaster />
    </Providers>
  );
}
