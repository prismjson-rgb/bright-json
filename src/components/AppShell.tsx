"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  LEGACY_TABS_KEY,
  WORKSPACE_DB_NAME,
  WORKSPACE_OPENED_KEY,
  WORKSPACE_SAMPLE,
  type WorkspaceStart,
} from "@/lib/workspace-start";

type WorkspaceComponent = (typeof import("./Workspace"))["default"];

const PENDING_DRAFT_KEY = "json-prism-pending-workspace-draft";

let pendingDraft: string | undefined;

function warnAboutPendingDraft(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = "";
}

function rememberDraft(value: string | undefined) {
  pendingDraft = value;
  window.removeEventListener("beforeunload", warnAboutPendingDraft);
  try {
    if (value === undefined) sessionStorage.removeItem(PENDING_DRAFT_KEY);
    else sessionStorage.setItem(PENDING_DRAFT_KEY, value);
  } catch {
    if (value !== undefined) window.addEventListener("beforeunload", warnAboutPendingDraft);
  }
}

function restoreDraft() {
  try { pendingDraft ??= sessionStorage.getItem(PENDING_DRAFT_KEY) ?? undefined; }
  catch { /* An interrupted draft can still be recovered within this document. */ }
  return pendingDraft;
}

export default function AppShell() {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const requestRef = useRef<Promise<{ default: WorkspaceComponent }> | null>(null);
  const loadedRef = useRef<WorkspaceComponent | null>(null);
  const composingRef = useRef(false);
  const [workspace, setWorkspace] = useState<{ Component: WorkspaceComponent; start: WorkspaceStart } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  const mountLoadedWorkspace = useCallback(() => {
    const Component = loadedRef.current;
    if (!Component || composingRef.current) return;
    loadedRef.current = null;
    const textarea = textareaRef.current;
    if (!textarea) return;
    const selection = textarea === document.activeElement
      ? { start: textarea.selectionStart, end: textarea.selectionEnd }
      : buttonRef.current === document.activeElement ? { start: 0, end: 0 } : undefined;
    const draft = textarea.value !== WORKSPACE_SAMPLE ? textarea.value : undefined;
    try { localStorage.setItem(WORKSPACE_OPENED_KEY, "1"); } catch { /* Optional preference. */ }
    setWorkspace({ Component, start: { draft, selection } });
  }, []);

  const open = useCallback(() => {
    if (requestRef.current) return;
    setPending(true);
    setError(false);
    const request = import("./Workspace");
    requestRef.current = request;
    void request.then(({ default: Component }) => {
      loadedRef.current = Component;
      mountLoadedWorkspace();
    }).catch(() => {
      requestRef.current = null;
      setPending(false);
      setError(true);
    });
  }, [mountLoadedWorkspace]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const sharing = /^#(?:json|curl|curlcmd|open-bundle)=/.test(url.hash);
    // A share link has its own payload. Keep any unfinished draft for the next
    // visit to the editor without a shared payload.
    const savedDraft = sharing ? undefined : restoreDraft();
    if (savedDraft !== undefined && textareaRef.current && textareaRef.current.value === WORKSPACE_SAMPLE) {
      textareaRef.current.value = savedDraft;
    }
    if (sharing || url.searchParams.has("tool") || url.hash === "#workspace") {
      open();
      return;
    }
    const textarea = textareaRef.current;
    if (textarea && (textarea === document.activeElement || textarea.value !== WORKSPACE_SAMPLE)) {
      if (textarea.value !== WORKSPACE_SAMPLE) {
        rememberDraft(textarea.value);
      }
      open();
      return;
    }
    try {
      if (localStorage.getItem(WORKSPACE_OPENED_KEY) || localStorage.getItem(LEGACY_TABS_KEY)) {
        open();
        return;
      }
    } catch { /* The workspace handles storage access when it opens. */ }

    // Recognize workspaces saved before the preference above was introduced.
    let cancelled = false;
    try {
      void window.indexedDB?.databases?.().then((databases) => {
        if (!cancelled && databases.some((database) => database.name === WORKSPACE_DB_NAME)) open();
      }).catch(() => {});
    } catch { /* Opening the workspace remains available if storage is blocked. */ }
    return () => { cancelled = true; };
  }, [open]);

  useEffect(() => {
    if (workspace?.start.draft !== undefined && workspace.start.draft === pendingDraft) rememberDraft(undefined);
  }, [workspace]);

  if (workspace) return <workspace.Component {...workspace.start} />;

  return (
    <main id="workspace" className="flex h-dvh min-h-[30rem] flex-col bg-bg [font-family:system-ui,sans-serif]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface1 px-4 py-3 sm:px-6">
        <span className="text-sm font-semibold text-foreground">JSON Prism</span>
        <nav aria-label="Site navigation" className="flex items-center gap-4 text-sm text-muted-foreground">
          <Link href="/tools/" prefetch={false}>Tools</Link>
          <Link href="/learn/" prefetch={false}>Learn</Link>
        </nav>
      </header>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-10 pt-7 sm:px-8 sm:pt-10">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div>
            <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">JSON workspace</h2>
            <p className="mt-1 text-sm text-muted-foreground">Edit, format or debug JSON in your browser.</p>
          </div>
          <button ref={buttonRef} type="button" onClick={open} aria-busy={pending} className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground">
            Open workspace
          </button>
        </div>
        <label htmlFor="workspace-entry-json" className="sr-only">JSON editor</label>
        <textarea
          ref={textareaRef}
          id="workspace-entry-json"
          defaultValue={WORKSPACE_SAMPLE}
          onFocus={open}
          onChange={(event) => {
            rememberDraft(event.target.value !== WORKSPACE_SAMPLE ? event.target.value : undefined);
            open();
          }}
          onCompositionStart={() => { composingRef.current = true; }}
          onCompositionEnd={() => {
            composingRef.current = false;
            mountLoadedWorkspace();
          }}
          spellCheck={false}
          className="min-h-72 flex-1 resize-none rounded-md border border-border bg-surface1 p-4 text-[13px] leading-5 text-foreground [font-family:ui-monospace,monospace] focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
        />
        {pending && <p role="status" className="sr-only">Opening workspace</p>}
        {error && <p role="alert" className="mt-3 text-sm text-destructive">The workspace could not load. Your input is still here. Try opening it again.</p>}
      </div>
    </main>
  );
}
