"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { OnMount } from "@monaco-editor/react";
import type { EditorSettings } from "@/lib/settings";
import type { DebugIssue } from "@/lib/json-debug";
import type { WorkspaceStart } from "@/lib/workspace-start";

const Editor = dynamic(() => import("@monaco-editor/react"), { ssr: false });
type MountedEditor = Parameters<OnMount>[0];
type Monaco = Parameters<OnMount>[1];

function setDiagnosticMarkers(editor: MountedEditor, monaco: Monaco, issues: DebugIssue[]) {
  const model = editor.getModel();
  if (!model) return;
  monaco.editor.setModelMarkers(model, "json-debug", issues.map((issue) => ({
    severity: issue.severity === "error" ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
    message: `${issue.title}\n${issue.message}`,
    startLineNumber: issue.line,
    startColumn: issue.col,
    endLineNumber: issue.line,
    endColumn: issue.col + issue.length,
  })));
}

interface JsonEditorProps {
  value: string;
  onChange: (value: string) => void;
  error: string | null;
  dark: boolean;
  editorSettings?: EditorSettings;
  onFocusChange?: (focused: boolean) => void;
  /** Rich diagnostics (analyzeJson output) - drives Monaco's error/warning markers. */
  issues?: DebugIssue[];
  /** Fires when the user clicks directly on a marked (issue) token in the editor. */
  onIssueFocus?: (issue: DebugIssue) => void;
  /** Hands the mounted Monaco editor instance up so the parent can reveal/jump to lines. */
  onEditorMount?: (editor: MountedEditor) => void;
  hasPendingJump?: boolean;
  takeInitialSelection?: () => WorkspaceStart["selection"];
}

export default function JsonEditor({ value, onChange, error, dark, editorSettings, onFocusChange, issues, onIssueFocus, onEditorMount, hasPendingJump, takeInitialSelection }: JsonEditorProps) {
  const editorRef = useRef<{ editor: MountedEditor; monaco: Monaco } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const onFocusChangeRef = useRef(onFocusChange);
  useEffect(() => { onFocusChangeRef.current = onFocusChange; }, [onFocusChange]);
  const issuesRef = useRef<DebugIssue[]>(issues ?? []);
  useEffect(() => { issuesRef.current = issues ?? []; }, [issues]);
  const onIssueFocusRef = useRef(onIssueFocus);
  useEffect(() => { onIssueFocusRef.current = onIssueFocus; }, [onIssueFocus]);

  const [requested, setRequested] = useState(false);
  const [mounted, setMounted] = useState(false);
  // Load Monaco once the browser is idle so the full editor appears without
  // waiting for the user to click into the plain textarea first.
  useEffect(() => {
    if (requested) return;
    const trigger = () => setRequested(true);
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(trigger, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(trigger, 1200);
    return () => window.clearTimeout(id);
  }, [requested]);
  useEffect(() => {
    const selection = takeInitialSelection?.();
    if (!selection || !textareaRef.current) return;
    textareaRef.current.focus({ preventScroll: true });
    textareaRef.current.setSelectionRange(selection.start, selection.end);
  }, [takeInitialSelection]);

  const handleMount = useCallback<OnMount>((editor, monaco) => {
    editorRef.current = { editor, monaco };

    // Editor owns Cmd+F while it has focus (Monaco's native find/replace widget).
    // The app-level search (right-side tree view) only takes over Cmd+F when
    // focus is elsewhere, gated via onFocusChange below.
    editor.onDidFocusEditorText(() => onFocusChangeRef.current?.(true));
    editor.onDidBlurEditorText(() => onFocusChangeRef.current?.(false));

    // Clicking directly on a marked (squiggly-underlined) token focuses the
    // matching issue in the JSON Debugger panel, if one is open.
    editor.onMouseDown((e) => {
      const pos = e.target?.position;
      if (!pos) return;
      const hit = issuesRef.current.find(
        (issue) => issue.line === pos.lineNumber && pos.column >= issue.col && pos.column <= issue.col + issue.length
      );
      if (hit) onIssueFocusRef.current?.(hit);
    });

    setDiagnosticMarkers(editor, monaco, issuesRef.current);
    const textarea = textareaRef.current;
    const model = editor.getModel();
    if (textarea && textarea === document.activeElement && model) {
      const start = model.getPositionAt(textarea.selectionStart);
      const end = model.getPositionAt(textarea.selectionEnd);
      editor.setSelection(new monaco.Range(start.lineNumber, start.column, end.lineNumber, end.column));
      editor.focus();
    }
    setMounted(true);
    onEditorMount?.(editor);
  }, [onEditorMount]);

  // analyzeJson() is the single diagnostic authority: every squiggle in the
  // editor comes from the same issue list the JSON Debugger panel renders.
  useEffect(() => {
    const instance = editorRef.current;
    if (instance) setDiagnosticMarkers(instance.editor, instance.monaco, issues ?? []);
  }, [issues]);

  const opts = editorSettings ?? {
    fontSize: 13,
    fontFamily: "'JetBrains Mono', monospace",
    minimap: false,
    lineNumbers: "on" as const,
    wordWrap: "on" as const,
    tabSize: 2,
    paddingTop: 12,
    renderLineHighlight: "line" as const,
    bracketPairColorization: true,
  };

  return (
    <div className="h-full w-full relative">
      {!mounted && (
        <textarea
          ref={textareaRef}
          aria-label="JSON editor"
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => {
            setRequested(true);
            onFocusChange?.(true);
          }}
          onBlur={() => onFocusChange?.(false)}
          className="h-full w-full resize-none bg-transparent px-4 pt-3 font-mono text-[13px] leading-5 text-foreground/90 outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-primary"
        />
      )}
      {(requested || hasPendingJump || mounted) && (
        <div className={`absolute inset-0 ${mounted ? "" : "pointer-events-none opacity-0"}`}>
      <Editor
        height="100%"
        language="json"
        theme={dark ? "vs-dark" : "vs"}
        value={value}
        onChange={(v) => onChange(v || "")}
        onMount={handleMount}
        options={{
          ariaLabel: "JSON editor. Press Control M to toggle Tab moving focus.",
          tabFocusMode: true,
          fontSize: opts.fontSize,
          fontFamily: opts.fontFamily,
          minimap: { enabled: opts.minimap },
          lineNumbers: opts.lineNumbers,
          scrollBeyondLastLine: false,
          wordWrap: opts.wordWrap,
          automaticLayout: true,
          padding: { top: opts.paddingTop },
          renderLineHighlight: opts.renderLineHighlight,
          bracketPairColorization: { enabled: opts.bracketPairColorization },
          tabSize: opts.tabSize,
        }}
      />
        </div>
      )}
      {error && (
        <div className="absolute bottom-0 left-0 right-0 bg-error/90 text-white text-xs px-3 py-1.5 font-mono truncate animate-slide-up">
          ⚠ {error}
        </div>
      )}
    </div>
  );
}
