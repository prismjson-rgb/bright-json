"use client";
import { parseJsonSafe, formatJsonPrecisely } from "@/lib/precise-json";
import { emptyHistory, recordChange, travelHistory } from "@/lib/json-history";
import { useCallback, useEffect, useRef, useState } from "react";
import type { OnMount } from "@monaco-editor/react";
import dynamic from "next/dynamic";
import {
  ChevronsDownUp, ChevronsUpDown, Copy, Check,
  Minimize2, Maximize2, ArrowUpDown, Sparkles, Wrench, Upload, MousePointerClick, Share2, X,
  ChevronDown, Eye, Undo2, Redo2, MoreHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "@/hooks/useTheme";
import { useJsonParser } from "@/hooks/useJsonParser";
import { useJsonSearch } from "@/hooks/useJsonSearch";
import { useJsonDebug } from "@/hooks/useJsonDebug";
import { useDonatePrompt } from "@/hooks/useDonatePrompt";
import { useIsMobile } from "@/hooks/use-mobile";
import { DonatePromptModal } from "@/components/DonatePromptModal";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import JsonEditor from "@/components/JsonEditor";
import JsonTabBar from "@/components/JsonTabBar";
import OverlaySidebar from "@/components/OverlaySidebar";
import AppHeader from "@/components/app/AppHeader";
import ModeTabs from "@/components/app/ModeTabs";
import ToolBrowser from "@/components/app/ToolBrowser";
import DeploymentNotice from "@/components/app/DeploymentNotice";
import { refreshWorkspace } from "@/lib/refresh-workspace";
import { DEFAULT_FAVOURITES, FAVOURITES_KEY, parseFavourites } from "@/lib/workspace-tools";
import { readPreference, writePreference } from "@/lib/local-preferences";
import type { ToolSlug } from "@/lib/tool-links";
import LeftRail from "@/components/app/LeftRail";
import MobileHeader from "@/components/app/MobileHeader";
import { AppButton } from "@/components/app/AppButton";
import { InfoHelp } from "@/components/app/InfoHelp";
import { MODES, getModeLayout, type PanelMode } from "@/lib/modes";
import type { WorkspaceStart } from "@/lib/workspace-start";

const panelLoading = () => (
  <div className="flex items-center justify-center flex-1 min-h-[200px] text-muted-foreground text-sm">
    Loading…
  </div>
);

const JsonTreeView = dynamic(() => import("@/components/JsonTreeView"), { ssr: false, loading: panelLoading });
const JsonVisualEditor = dynamic(() => import("@/components/JsonVisualEditor"), { ssr: false, loading: panelLoading });
const JsonDiffViewer = dynamic(() => import("@/components/JsonDiffViewer"), { ssr: false, loading: panelLoading });
const JsonConvertPanel = dynamic(() => import("@/components/JsonConvertPanel"), { ssr: false, loading: panelLoading });
const JsonSearchPanel = dynamic(() => import("@/components/JsonSearchPanel"), { ssr: false, loading: panelLoading });
const JsonNoteEditor = dynamic(() => import("@/components/JsonNoteEditor"), { ssr: false, loading: panelLoading });
const JsonMockGenerator = dynamic(() => import("@/components/JsonMockGenerator"), { ssr: false, loading: panelLoading });
const JsonDebugger = dynamic(() => import("@/components/JsonDebugger"), { ssr: false, loading: panelLoading });
const JsonFixPreview = dynamic(() => import("@/components/JsonFixPreview"), { ssr: false });
const JsonTrimmer = dynamic(() => import("@/components/JsonTrimmer"), { ssr: false, loading: panelLoading });
const JsonAiCleaner = dynamic(() => import("@/components/JsonAiCleaner"), { ssr: false, loading: panelLoading });
const JsonUnescapePanel = dynamic(() => import("@/components/JsonUnescapePanel"), { ssr: false, loading: panelLoading });
const JsonMinimalMode = dynamic(() => import("@/components/JsonMinimalMode"), { ssr: false, loading: panelLoading });
const JsonStructureAnalyzer = dynamic(() => import("@/components/JsonStructureAnalyzer"), { ssr: false, loading: panelLoading });
const JsonBestPractices = dynamic(() => import("@/components/JsonBestPractices"), { ssr: false, loading: panelLoading });
const JsonTokenEstimator = dynamic(() => import("@/components/JsonTokenEstimator"), { ssr: false, loading: panelLoading });
const JsonSchemaValidator = dynamic(() => import("@/components/JsonSchemaValidator"), { ssr: false, loading: panelLoading });
const JsonLearnPanel = dynamic(() => import("@/components/JsonLearnPanel"), { ssr: false, loading: panelLoading });
const JsonSharePanel = dynamic(() => import("@/components/JsonSharePanel"), { ssr: false, loading: panelLoading });
const SettingsPanel = dynamic(() => import("@/components/SettingsPanel"), { ssr: false, loading: panelLoading });
const JsonFlowView = dynamic(() => import("@/components/JsonFlowView"), { ssr: false, loading: panelLoading });
import { useSettings } from "@/contexts/SettingsContext";
import { repairJson, summarizeFixes, type DebugIssue } from "@/lib/json-debug";
import { safeDecodeJsonAsync, decodeCurlShare, decodeCurlCmd, decodeBundleAsync } from "@/lib/share";
import { parseCurl, executeCurl, labelFromCurlRequest } from "@/lib/curl-executor";
import { getToolLaunchConfig, type ToolLaunchConfig } from "@/lib/tool-links";
import {
  loadTabs,
  saveTabs,
  createTab,
  getNextTabName,
  defaultTabs,
  type TabsState,
  type CurlMeta,
} from "@/lib/tabs-storage";
import CurlPanel from "@/components/CurlPanel";
import CurlMetaBar from "@/components/CurlMetaBar";

// Re-exported so older imports continue to resolve; canonical source is @/lib/modes.
export type { PanelMode } from "@/lib/modes";

function getInitialTabs(draft?: string): TabsState {
  const tabs = defaultTabs();
  if (draft !== undefined) tabs[0].json = draft;
  return { tabs, activeId: tabs[0].id };
}

/** Debounce tab persistence so we do not stringify/write multi‑MB JSON on every keystroke. */
const TABS_SAVE_DEBOUNCE_MS = 400;

function isJsonLikeFile(file: File): boolean {
  const name = file.name.toLowerCase();
  if (name.endsWith(".json") || name.endsWith(".txt")) return true;
  const t = file.type;
  return t === "application/json" || t === "text/plain";
}

function readFileAsText(file: File): Promise<string> {
  if (file.size > 4_000_000) return Promise.reject(new Error("File exceeds the 4 MB import limit."));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read file"));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Read failed"));
    reader.readAsText(file);
  });
}

export default function JsonViewerClient({ draft, selection }: WorkspaceStart) {
  const [tabsState, setTabsState] = useState<TabsState>(() => getInitialTabs(draft));
  const initialTabsRef = useRef(tabsState);
  const initialEditorSelection = useRef(selection);
  const takeInitialEditorSelection = useCallback(() => {
    const startupSelection = initialEditorSelection.current;
    initialEditorSelection.current = undefined;
    return startupSelection;
  }, []);
  const [tabsHydrated, setTabsHydrated] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [saveStatus, setSaveStatus] = useState("Restoring tabs…");
  const savedTabsRef = useRef<TabsState | null>(null);
  const tabsStateRef = useRef(tabsState);
  tabsStateRef.current = tabsState;
  const activeTab = tabsState.tabs.find((t) => t.id === tabsState.activeId) ?? tabsState.tabs[0];
  const json = activeTab?.json ?? "";

  const syncTabJson = useCallback((value: string, typing = false) => {
    const state = tabsStateRef.current;
    const tab = state.tabs.find(tab => tab.id === state.activeId);
    if (!tab || tab.json === value) return;
    const history = recordChange(tab.history ?? emptyHistory(), tab.json, value, typing);
    tabsStateRef.current = { ...state, tabs: state.tabs.map(t => t.id === tab.id ? { ...t, json: value, history } : t) };
    setTabsState((prev) => ({
      ...prev,
      tabs: prev.tabs.map((t) => (t.id === tab.id ? { ...t, json: value, history } : t)),
    }));
  }, []);

  const { setJson: setParserJson, parsed, error, format, minify, sortKeys } = useJsonParser(json, syncTabJson);
  const { dark, toggle } = useTheme();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [toolsOpen, setToolsOpen] = useState(false);
  const [favourites, setFavourites] = useState<ToolSlug[]>(DEFAULT_FAVOURITES);
  useEffect(() => { setFavourites(parseFavourites(readPreference(FAVOURITES_KEY))); }, []);
  const toggleFavourite = (slug: ToolSlug) => {
    const next = favourites.includes(slug) ? favourites.filter(item => item !== slug) : [...favourites, slug];
    setFavourites(next);
    if (!writePreference(FAVOURITES_KEY, JSON.stringify(next))) toast.error("Favourites updated for this session only. Browser storage is unavailable.");
  };

  const [mode, setMode] = useState<PanelMode>("tree");
  const [searchOpen, setSearchOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expandAll, setExpandAll] = useState<boolean | undefined>(undefined);
  const [launchConfig, setLaunchConfig] = useState<ToolLaunchConfig | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileDragOver, setFileDragOver] = useState(false);
  const [curlOpen, setCurlOpen] = useState(false);
  const [curlCommand, setCurlCommand] = useState<string | undefined>(undefined);
  const [flowFullscreen, setFlowFullscreen] = useState(false);
  const editorFocusedRef = useRef(false);

  const { query, setQuery, matchCount, currentMatchIndex, currentMatch, nextMatch, prevMatch } = useJsonSearch(parsed);

  // analyzeJson() is the single diagnostic authority: the editor's Monaco
  // markers, the JSON Debugger panel, and the fix-preview dialog all read
  // from this one list so they never drift out of sync with each other.
  const issues = useJsonDebug(json);
  const fixableIssues = issues.filter((i) => i.autoFixable);
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);
  const [fixPreviewOpen, setFixPreviewOpen] = useState(false);
  const [fixPreviewMounted, setFixPreviewMounted] = useState(false);
  const openFixPreview = () => {
    setFixPreviewMounted(true);
    setFixPreviewOpen(true);
  };
  const editorApiRef = useRef<Parameters<OnMount>[0] | null>(null);
  const pendingEditorJump = useRef<DebugIssue | null>(null);
  const [hasPendingJump, setHasPendingJump] = useState(false);

  const jumpToIssue = useCallback((issue: DebugIssue) => {
    const editor = editorApiRef.current;
    if (!editor) {
      pendingEditorJump.current = issue;
      setHasPendingJump(true);
      return;
    }
    editor.revealLineInCenter(issue.line);
    editor.setPosition({ lineNumber: issue.line, column: issue.col });
    editor.focus();
  }, []);

  const handleEditorMount = useCallback((editor: Parameters<OnMount>[0]) => {
    editorApiRef.current = editor;
    editor.onDidDispose(() => {
      if (editorApiRef.current === editor) editorApiRef.current = null;
    });
    const issue = pendingEditorJump.current;
    if (issue) {
      pendingEditorJump.current = null;
      setHasPendingJump(false);
      jumpToIssue(issue);
    }
  }, [jumpToIssue]);

  const handleSelectIssue = useCallback((issue: DebugIssue) => {
    setActiveIssueId(issue.id);
    jumpToIssue(issue);
  }, [jumpToIssue]);

  const handleIssueFocusFromEditor = useCallback((issue: DebugIssue) => {
    setActiveIssueId(issue.id);
  }, []);

  const setJson = useCallback(
    (value: string) => {
      syncTabJson(value);
      setParserJson(value);
    },
    [setParserJson, syncTabJson]
  );

  const editJson = useCallback((value: string) => {
    syncTabJson(value, true);
    setParserJson(value);
  }, [syncTabJson, setParserJson]);

  const changeHistory = useCallback((direction: "undo" | "redo") => {
    const state = tabsStateRef.current;
    const tab = state.tabs.find(tab => tab.id === state.activeId);
    if (!tab) return;
    const result = travelHistory(tab.history ?? emptyHistory(), tab.json, direction);
    if (result.value === tab.json) return;
    const next = { ...state, tabs: state.tabs.map(t => t.id === tab.id ? { ...t, json: result.value, history: result.history } : t) };
    tabsStateRef.current = next;
    setTabsState(next);
    setParserJson(result.value);
  }, [setParserJson]);
  const activeHistory = activeTab?.history;

  // Capture the source editor shortcut before Monaco handles it. Other editors
  // (notes, diff, schema, search fields) keep their own native undo behavior.
  const handleHistoryKey: React.KeyboardEventHandler<HTMLDivElement> = event => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key !== "z" && key !== "y") return;
    const target = event.target as HTMLElement;
    const sourceEditor = target.closest("[data-source-json-editor]");
    if (!sourceEditor && target.closest('input, textarea, [contenteditable="true"], .monaco-editor, [role="dialog"]')) return;
    event.preventDefault();
    event.stopPropagation();
    changeHistory(key === "y" || event.shiftKey ? "redo" : "undo");
  };

  /** Applies a fix result (from the fast path or the preview dialog) and
   *  reports back exactly what changed, instead of a generic success toast. */
  const applyFixResult = useCallback((fixedJson: string, summaryLines: string[]) => {
    setJson(fixedJson);
    if (summaryLines.length > 0) {
      toast.success("Fixed JSON", { description: `${summaryLines.join(" · ")} - JSON is now valid.` });
    } else {
      toast.success("JSON repaired");
    }
  }, [setJson]);

  /** Fast path: repair → reparse → reformat in one step, no preview. */
  const handleRepairJson = useCallback(() => {
    if (!json.trim()) return;
    try {
      const fixed = repairJson(json);
      const obj = parseJsonSafe(fixed);
      const indent = settings.format.beautifyIndent;
      const out = JSON.stringify(obj, null, indent);
      applyFixResult(out, summarizeFixes(issues));
    } catch {
      toast.error("Could not repair JSON - structure may need manual edits");
    }
  }, [json, issues, applyFixResult, settings.format.beautifyIndent]);

  // Sync parser when switching tabs (not on json edit - only when activeId changes)
  useEffect(() => {
    setParserJson(activeTab?.json ?? "");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabsState.activeId]);

  // Load persisted tabs from IndexedDB (async); avoid saving defaults before hydration completes
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let loaded = null;
      try { loaded = await loadTabs(); if (!cancelled) setStorageReady(true); }
      catch { if (!cancelled) setSaveStatus("Storage unavailable: export your work before leaving."); }
      if (!cancelled) {
        if (loaded) {
          const restored = loaded;
          savedTabsRef.current = restored;
          setTabsState((current) => {
            if (draft === undefined && current === initialTabsRef.current) return restored;
            const tabs = [...restored.tabs];
            for (const tab of current.tabs) tabs.push({ ...tab, name: getNextTabName(tabs) });
            return { tabs, activeId: current.activeId };
          });
        }
        setTabsHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [draft]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tool = params.get("tool");
    if (!tool) return;

    const config = getToolLaunchConfig(tool);
    if (!config) return;

    setLaunchConfig(config);
    if (config.mode) setMode(config.mode);
    if (config.opensShare) setShareOpen(true);
  }, []);

  // Debounced persist - avoids blocking the main thread on every keystroke
  useEffect(() => {
    if (!tabsHydrated || !storageReady) return;
    setSaveStatus("Unsaved changes…");
    const id = window.setTimeout(() => {
      setSaveStatus("Saving…");
      void saveTabs(tabsState).then(() => {
        savedTabsRef.current = tabsState;
        if (tabsStateRef.current === tabsState) setSaveStatus("Saved on this device");
      }).catch(() => setSaveStatus("Not saved: storage blocked or full. Export your work."));
    }, TABS_SAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [tabsState, tabsHydrated, storageReady]);

  // Flush latest tabs when leaving or hiding the tab (debounce may not have run yet)
  useEffect(() => {
    const flush = () => {
      if (!tabsHydrated || !storageReady) return;
      const snapshot = tabsStateRef.current;
      void saveTabs(snapshot).then(() => { savedTabsRef.current = snapshot; }).catch(() => setSaveStatus("Not saved: export your work before leaving."));
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      const unsaved = tabsHydrated
        ? savedTabsRef.current !== tabsStateRef.current
        : draft !== undefined || initialTabsRef.current !== tabsStateRef.current;
      if (unsaved) {
        event.preventDefault(); event.returnValue = "";
      }
      flush();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [draft, tabsHydrated, storageReady]);

  // Load from URL hash after storage hydrate so hash wins over restored tabs
  useEffect(() => {
    if (!tabsHydrated) return;
    const hash = window.location.hash;

    const jsonMatch = hash.match(/^#json=(.+)/);
    if (jsonMatch) {
      const nameParam = new URLSearchParams(window.location.search).get("name");
      let cancelled = false;
      void safeDecodeJsonAsync(jsonMatch[1]).then((decoded) => {
        if (!cancelled && decoded) {
          if (nameParam || draft !== undefined) {
            const tab = { id: crypto.randomUUID(), name: nameParam || "Shared JSON", json: decoded };
            setTabsState((prev) => ({ tabs: [...prev.tabs, tab], activeId: tab.id }));
            setParserJson(decoded);
          } else {
            setJson(decoded);
          }
        }
      });
      return () => { cancelled = true; };
    }

    const curlMatch = hash.match(/^#curl=(.+)/);
    if (curlMatch) {
      let cancelled = false;
      void decodeCurlShare(curlMatch[1]).then((payload) => {
        if (cancelled || !payload) return;
        const meta: CurlMeta = {
          command: payload.curl,
          method: payload.meta.method,
          url: payload.meta.url,
          status: payload.meta.status,
          statusText: payload.meta.statusText,
          responseHeaders: payload.meta.responseHeaders,
          timing: payload.meta.timing,
        };
        const label = labelFromCurlRequest({ url: meta.url, method: meta.method });
        const tab = { id: crypto.randomUUID(), name: label, json: payload.json, curlMeta: meta };
        setTabsState((prev) => ({ tabs: [...prev.tabs, tab], activeId: tab.id }));
        setParserJson(payload.json);
      });
      return () => { cancelled = true; };
    }

    const curlCmdMatch = hash.match(/^#curlcmd=(.+)/);
    if (curlCmdMatch) {
      let cancelled = false;
      void decodeCurlCmd(curlCmdMatch[1]).then((cmd) => {
        if (cancelled || !cmd) return;
        setCurlCommand(cmd);
        setCurlOpen(true);
      });
      return () => { cancelled = true; };
    }

    const openBundleMatch = hash.match(/^#open-bundle=(.+)/);
    if (openBundleMatch) {
      let cancelled = false;
      void decodeBundleAsync(openBundleMatch[1]).then((bundleEntries) => {
        if (cancelled || !bundleEntries.length) return;
        const newTabs = bundleEntries.map((entry) => ({
          id: crypto.randomUUID(),
          name: entry.title || "Shared JSON",
          json: entry.json,
        }));
        setTabsState((prev) => ({ tabs: [...prev.tabs, ...newTabs], activeId: newTabs[0].id }));
        setParserJson(newTabs[0].json);
      });
      return () => { cancelled = true; };
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabsHydrated]);

  const addTab = useCallback(() => {
    const newTab = createTab(getNextTabName(tabsState.tabs));
    setTabsState((prev) => ({
      tabs: [...prev.tabs, newTab],
      activeId: newTab.id,
    }));
  }, [tabsState.tabs]);

  const closeTab = useCallback(
    (id: string) => {
      const idx = tabsState.tabs.findIndex((t) => t.id === id);
      if (idx < 0) return;
      const nextTabs = tabsState.tabs.filter((t) => t.id !== id);
      if (nextTabs.length === 0) return;
      let nextActive = tabsState.activeId;
      if (tabsState.activeId === id) {
        nextActive = nextTabs[Math.min(idx, nextTabs.length - 1)]?.id ?? nextTabs[0].id;
      }
      setTabsState({ tabs: nextTabs, activeId: nextActive });
    },
    [tabsState]
  );

  const switchTab = useCallback((id: string) => {
    setTabsState((prev) => ({ ...prev, activeId: id }));
  }, []);

  const renameTab = useCallback((id: string, name: string) => {
    const trimmed = name.trim() || "Untitled";
    setTabsState((prev) => ({
      ...prev,
      tabs: prev.tabs.map((t) => (t.id === id ? { ...t, name: trimmed } : t)),
    }));
  }, []);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(json);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [json]);

  const handleDownload = useCallback((content?: string, filename = "data.json") => {
    const toDownload = content ?? json;
    if (!toDownload.trim()) return;
    const blob = new Blob([toDownload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, [json]);

  const importJsonTextItems = useCallback(
    (items: { content: string; filename?: string }[]) => {
      if (!items.length) return;
      const normalized = items.map(({ content, filename }) => {
        let parsed = content;
        try {
          parsed = formatJsonPrecisely(content);
        } catch {
          /* keep raw so user can fix in editor */
        }
        return { parsed, filename };
      });
      const lastParsed = normalized[normalized.length - 1].parsed;
      setTabsState((prev) => {
        let tabs = prev.tabs;
        let activeId = prev.activeId;
        for (const { parsed, filename } of normalized) {
          const newTab = createTab(filename?.replace(/\.json$/i, "") || "Imported");
          newTab.json = parsed;
          tabs = [...tabs, newTab];
          activeId = newTab.id;
        }
        return { tabs, activeId };
      });
      setParserJson(lastParsed);
    },
    [setParserJson]
  );

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files?.length) return;
      const list = Array.from(files);
      const picked = list.filter(isJsonLikeFile);
      const toRead = picked.length ? picked : list.length === 1 ? list : [];
      if (!toRead.length) {
        toast.error("Choose .json or .txt files");
        e.target.value = "";
        return;
      }
      try {
        const items = await Promise.all(
          toRead.map(async (file) => ({
            content: await readFileAsText(file),
            filename: file.name,
          }))
        );
        importJsonTextItems(items);
      } catch {
        toast.error("Could not read file");
      }
      e.target.value = "";
    },
    [importJsonTextItems]
  );

  const onEditorDragEnter = useCallback((e: React.DragEvent<HTMLElement>) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    setFileDragOver(true);
  }, []);

  const onEditorDragLeave = useCallback((e: React.DragEvent<HTMLElement>) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    const related = e.relatedTarget as Node | null;
    if (related && e.currentTarget.contains(related)) return;
    setFileDragOver(false);
  }, []);

  /** Capture phase so file drops work over Monaco (which otherwise consumes drag/drop). */
  const onEditorDragOverCapture = useCallback((e: React.DragEvent<HTMLElement>) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
  }, []);

  const onEditorDropCapture = useCallback(
    async (e: React.DragEvent<HTMLElement>) => {
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      e.stopPropagation();
      setFileDragOver(false);
      const raw = Array.from(e.dataTransfer.files ?? []);
      const jsonLike = raw.filter(isJsonLikeFile);
      const toImport = jsonLike.length ? jsonLike : raw.length === 1 ? raw : [];
      if (!toImport.length) {
        toast.error("Drop one or more .json or .txt files");
        return;
      }
      try {
        const items = await Promise.all(
          toImport.map(async (file) => ({
            content: await readFileAsText(file),
            filename: file.name,
          }))
        );
        importJsonTextItems(items);
        toast.success(toImport.length === 1 ? "File imported" : `${toImport.length} files imported`);
      } catch {
        toast.error("Could not read dropped file");
      }
    },
    [importJsonTextItems]
  );

  /** CurlPanel calls this. Parses the command, runs it, creates a new tab with curlMeta. */
  const executeCurlCommand = useCallback(
    async (command: string, signal: AbortSignal): Promise<boolean> => {
      try {
        const req = parseCurl(command);
        const res = await executeCurl(req, signal);
        const meta: CurlMeta = {
          command,
          method: req.method,
          url: req.url,
          status: res.status,
          statusText: res.statusText,
          responseHeaders: res.headers,
          timing: res.timing,
        };
        const label = labelFromCurlRequest(req);
        const tab = { id: crypto.randomUUID(), name: label, json: res.body, curlMeta: meta };
        setTabsState((prev) => ({ tabs: [...prev.tabs, tab], activeId: tab.id }));
        setParserJson(res.body);
        toast.success(`${res.status} ${res.statusText} · ${res.timing}ms`);
        return true;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return false;
        const msg = e instanceof Error ? e.message : "Request failed";
        const isNetwork =
          e instanceof TypeError ||
          /failed to fetch/i.test(msg) ||
          /networkerror/i.test(msg) ||
          msg === "Load failed";
        toast.error(
          isNetwork
            ? "Could not reach URL. Check the address, HTTPS, and CORS (the server must allow this site)."
            : msg,
        );
        return false;
      }
    },
    [setParserJson],
  );

  // Single mode-selection handler: routes "share" to the overlay, closes mobile
  // sheet, and clears search unless the new mode supports it.
  const handleModeSelect = useCallback((m: PanelMode) => {
    if (m === "share") {
      setShareOpen(true);
      if (isMobile) setMobileMenuOpen(false);
      return;
    }
    setMode(m);
    if (m !== "tree" && m !== "visual") setSearchOpen(false);
    if (isMobile) setMobileMenuOpen(false);
  }, [isMobile]);

  const handleSearchToggle = useCallback(() => {
    // Search only renders in tree/visual modes, so jump there if needed.
    if (!(mode === "tree" || mode === "visual")) setMode("tree");
    setSearchOpen((s) => !s);
    if (isMobile) setMobileMenuOpen(false);
  }, [isMobile, mode]);

  const handleShareClick = useCallback(() => {
    setShareOpen(true);
    if (isMobile) setMobileMenuOpen(false);
  }, [isMobile]);

  const handleSettingsClick = useCallback(() => {
    setSettingsOpen(true);
    if (isMobile) setMobileMenuOpen(false);
  }, [isMobile]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.shiftKey && e.key.toLowerCase() === "k") { e.preventDefault(); setToolsOpen(open => !open); return; }
      if (toolsOpen) return;
      if (e.key === "Escape") {
        if (flowFullscreen) { setFlowFullscreen(false); return; }
        if (shareOpen) { setShareOpen(false); return; }
        if (settingsOpen) { setSettingsOpen(false); return; }
        if (mode !== "tree" && mode !== "visual") { setMode("tree"); setSearchOpen(false); }
        else if (searchOpen) { setSearchOpen(false); setQuery(""); }
      } else if (mod && !e.shiftKey && e.key.toLowerCase() === "f") {
        // Editor owns Cmd+F while focused (Monaco's native find/replace).
        if (editorFocusedRef.current) return;
        e.preventDefault();
        setMode("tree");
        setSearchOpen(true);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "f") {
        e.preventDefault(); format({ indent: settings.format.beautifyIndent, sortKeys: settings.format.sortKeysOnBeautify });
      } else if (mod && e.key.toLowerCase() === "m") {
        e.preventDefault(); minify();
      } else if (mod && e.key.toLowerCase() === "l") {
        e.preventDefault(); toggle();
      } else if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault(); setMode(m => m === "diff" ? "tree" : "diff");
      } else if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setMode("tree");
        setSearchOpen(s => !s);
      } else if (mod && e.key.toLowerCase() === "t") {
        e.preventDefault();
        addTab();
      } else if (mod && e.key.toLowerCase() === "w") {
        e.preventDefault();
        if (tabsState.tabs.length > 1) closeTab(tabsState.activeId);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [toolsOpen, mode, searchOpen, shareOpen, settingsOpen, flowFullscreen, format, minify, toggle, setQuery, settings.format.beautifyIndent, settings.format.sortKeysOnBeautify, addTab, closeTab, tabsState.tabs.length, tabsState.activeId]);

  const lineCount = json.split("\n").length;
  const modeCfg = MODES[mode];
  const layout = getModeLayout(mode);

  const handleUseJson = useCallback((j: string) => {
    setJson(j);
    setMode("tree");
  }, [setJson]);

  const hasJson = !!json.trim();
  const donatePrompt = useDonatePrompt(hasJson);

  // Status bar label mirrors the current overlay/mode context.
  const statusLabel = shareOpen
    ? "Share & Export"
    : settingsOpen
    ? "Settings"
    : mode === "tree"
    ? null
    : modeCfg.label;

  const selectTool = (slug: ToolSlug) => {
    const config = getToolLaunchConfig(slug)!;
    setToolsOpen(false);
    setMobileMenuOpen(false);
    if (slug === "json-bundle-viewer") { window.open(config.appHref, "_blank", "noopener,noreferrer"); return; }
    setLaunchConfig(config);
    handleModeSelect(slug === "learn-json" ? "learn" : config.opensShare ? "share" : config.mode ?? "tree");
  };
  const documentTabs = <JsonTabBar tabs={tabsState.tabs} activeId={tabsState.activeId} onSwitch={switchTab} onClose={closeTab} onRename={renameTab} onAdd={addTab} />;

  const railProps = {
    favourites, onToggleFavourite: toggleFavourite, onSelectTool: selectTool,
    onOpenTools: () => { setMobileMenuOpen(false); setToolsOpen(true); },
    mode,
    onModeChange: handleModeSelect,
    hasJson,
    onImport: () => fileRef.current?.click(),
    onExport: () => handleDownload(),
    onOpenCurl: () => { setCurlCommand(undefined); setCurlOpen(true); },
  };

  const headerProps = {
    documentTabs,
    mode,
    onModeChange: handleModeSelect,
    dark,
    onToggleTheme: toggle,
    onOpenShare: handleShareClick,
    onOpenSettings: handleSettingsClick,
    searchOpen,
    onSearchToggle: handleSearchToggle,
    shareActive: shareOpen,
    settingsActive: settingsOpen,
    hasJson,
    railCollapsed,
    onToggleRail: () => setRailCollapsed((c) => !c),
  };

  const refreshDeployment = async () => {
    if (!tabsHydrated || !storageReady) throw new Error("Storage is unavailable. Export your work before refreshing.");
    await refreshWorkspace(() => tabsStateRef.current, snapshot => { savedTabsRef.current = snapshot; });
  };

  return (
    <div className="workspace flex flex-col h-dvh bg-bg" onKeyDownCapture={handleHistoryKey}>
      <DeploymentNotice onRefresh={refreshDeployment} />
      <div className="hidden md:contents">
        <AppHeader {...headerProps} />
      </div>

      <div className="workspace-body flex flex-1 min-h-0 bg-bg">
        <div className="hidden md:contents">
          {!railCollapsed && <LeftRail {...railProps} collapsed={false} />}
        </div>

        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent side="left" className="w-[min(100vw-2rem,16rem)] min-w-[11rem] p-0 gap-0 border-r border-border bg-surface1 overflow-hidden [&>button]:hidden">
            <SheetTitle className="sr-only">Navigation menu</SheetTitle>
            <LeftRail {...railProps} onClose={() => setMobileMenuOpen(false)} />
          </SheetContent>
        </Sheet>

        <div className="workspace-main flex flex-col flex-1 min-w-0 min-h-0">
          <div className="md:hidden shrink-0">
            <MobileHeader
              onOpenMenu={() => setMobileMenuOpen(true)}
              onOpenShare={handleShareClick}
              onOpenSettings={handleSettingsClick}
              searchOpen={searchOpen}
              onSearchToggle={handleSearchToggle}
              shareActive={shareOpen}
              settingsActive={settingsOpen}
              hasJson={hasJson}
            />
          </div>
          <div className="border-b border-border md:hidden shrink-0">{documentTabs}</div>
          <div className="workspace-toolbar flex flex-col items-stretch gap-2 px-2 py-2 border-b border-border shrink-0 md:flex-row md:flex-wrap md:items-center md:gap-3 md:px-3">
            <ModeTabs mode={mode} onChange={handleModeSelect} className="w-full md:w-auto" />
            <div className="hidden flex-1 md:block" />
            <div className="workspace-actions flex w-full items-center gap-1 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden md:w-auto md:overflow-visible">
                  <AppButton onClick={() => changeHistory("undo")} disabled={!activeHistory?.past.length} title="Undo (Ctrl/Cmd+Z)" aria-label="Undo JSON change" leftIcon={<Undo2 className="w-3.5 h-3.5" />} label="Undo" hideLabelOnMobile />
                  <AppButton onClick={() => changeHistory("redo")} disabled={!activeHistory?.future.length} title="Redo (Ctrl/Cmd+Shift+Z or Ctrl+Y)" aria-label="Redo JSON change" leftIcon={<Redo2 className="w-3.5 h-3.5" />} label="Redo" hideLabelOnMobile />
                  <AppButton
                    onClick={() => format({ indent: settings.format.beautifyIndent, sortKeys: settings.format.sortKeysOnBeautify })}
                    disabled={!hasJson}
                    title="Beautify (⌘⇧F)"
                    className="workspace-beautify"
                    leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                    label="Beautify"
                    hideLabelOnMobile
                  />
                  <AppButton
                    onClick={minify}
                    disabled={!hasJson}
                    title="Minify (⌘M)"
                    leftIcon={<Minimize2 className="w-3.5 h-3.5" />}
                    label="Minify"
                    hideLabelOnMobile
                    className="hidden md:flex"
                  />
                  <AppButton
                    onClick={sortKeys}
                    disabled={!hasJson}
                    title="Sort keys"
                    leftIcon={<ArrowUpDown className="w-3.5 h-3.5" />}
                    label="Sort keys"
                    hideLabelOnMobile
                    className="hidden md:flex"
                  />
                  <div className="hidden items-center md:flex">
                    <AppButton
                      onClick={handleRepairJson}
                      disabled={!hasJson || fixableIssues.length === 0}
                      title="Fix invalid JSON (quotes, commas, brackets, etc.)"
                      leftIcon={<Wrench className="w-3.5 h-3.5" />}
                      label="Fix"
                      hideLabelOnMobile
                      className="rounded-r-none"
                    />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <AppButton
                          disabled={!hasJson || fixableIssues.length === 0}
                          title="Fix options"
                          iconOnly
                          leftIcon={<ChevronDown className="w-3 h-3" />}
                          className="rounded-l-none border-l border-border/50 px-1 w-5"
                        />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        <DropdownMenuItem onClick={handleRepairJson} className="text-xs gap-2">
                          <Wrench className="w-3.5 h-3.5" /> Fix automatically
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={openFixPreview} className="text-xs gap-2">
                          <Eye className="w-3.5 h-3.5" /> Preview changes
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                <AppButton onClick={handleCopy} disabled={!hasJson} title="Copy JSON" leftIcon={copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} label={copied ? "Copied!" : "Copy"} hideLabelOnMobile />
                <div className="md:hidden">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <AppButton
                        title="More editing actions"
                        aria-label="More editing actions"
                        leftIcon={<MoreHorizontal className="w-4 h-4" />}
                        iconOnly
                      />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={minify} disabled={!hasJson} className="text-xs gap-2">
                        <Minimize2 className="w-3.5 h-3.5" /> Minify
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={sortKeys} disabled={!hasJson} className="text-xs gap-2">
                        <ArrowUpDown className="w-3.5 h-3.5" /> Sort keys
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleRepairJson} disabled={!hasJson || fixableIssues.length === 0} className="text-xs gap-2">
                        <Wrench className="w-3.5 h-3.5" /> Fix automatically
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={openFixPreview} disabled={!hasJson || fixableIssues.length === 0} className="text-xs gap-2">
                        <Eye className="w-3.5 h-3.5" /> Preview fixes
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <AppButton
                  onClick={handleShareClick}
                  disabled={!hasJson}
                  title="Share & Export (⌘⇧S)"
                  active={shareOpen}
                  leftIcon={<Share2 className="w-3.5 h-3.5" />}
                  label="Share"
                  hideLabelOnMobile
                  className="hidden md:flex"
                />
            </div>
          </div>
                          <input
                  ref={fileRef}
                  type="file"
                  accept=".json,.txt,application/json,text/plain"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
        {layout === "focused" && mode === "diff" && (
          <main className="flex flex-1 min-h-0 flex-col min-w-0">
            <div className="pane-header">
              <span className="inline-flex items-center gap-1">
                Diff Viewer
                <InfoHelp text={MODES.diff.help} label="About Diff Viewer" side="bottom" />
              </span>
              <span className="text-[10px] font-normal normal-case tracking-normal opacity-50 ml-3">Left = current editor · Right = paste to compare</span>
              <button onClick={() => setMode("tree")} className="ml-auto flex items-center gap-1 text-[10px] px-2 py-1 rounded-md bg-muted/60 hover:bg-destructive/15 hover:text-destructive text-muted-foreground transition-colors duration-150" title="Exit (Esc)">&times; Exit · Esc</button>
            </div>
            <JsonDiffViewer dark={dark} originalJson={json} editorSettings={settings.editor} />
          </main>
        )}

        {layout === "focused" && mode === "clean" && (
          <main className="flex flex-1 min-h-0 flex-col min-w-0">
            <JsonAiCleaner onUseJson={handleUseJson} dark={dark} />
          </main>
        )}

        {layout === "focused" && mode === "unescape" && (
          <main className="flex flex-1 min-h-0 flex-col min-w-0">
            <JsonUnescapePanel onUseJson={handleUseJson} dark={dark} />
          </main>
        )}

        {layout === "split" && (
          <main className="flex flex-1 min-h-0 flex-col md:flex-row min-w-0 overflow-y-auto md:overflow-visible">
            <section
              className="flex flex-col min-w-0 border-r border-border bg-surface1 min-h-[70vh] md:flex-1 md:min-h-0 shrink-0 relative"
              onDragEnter={onEditorDragEnter}
              onDragLeave={onEditorDragLeave}
              onDragOverCapture={onEditorDragOverCapture}
              onDropCapture={onEditorDropCapture}
            >
              {fileDragOver && (
                <div
                  className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none rounded-[inherit] m-px bg-primary/10 border-2 border-dashed border-primary/80 backdrop-blur-[1px]"
                  aria-hidden
                >
                  <span className="text-sm font-medium text-foreground px-4 py-2 rounded-lg bg-background/95 shadow-sm border border-border">
                    Drop JSON files to open
                  </span>
                </div>
              )}
              <div className="pane-header flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 shrink-0">
                  Editor <span className="normal-case font-normal text-muted-foreground truncate max-w-[180px]">{activeTab?.name}</span>
                  <InfoHelp
                    text="Edit the active tab here. Beautify, minify, import files, drag JSON onto this column, or fetch from a URL. Tabs persist in this browser."
                    label="About the editor"
                    side="bottom"
                  />
                </span>
                <span className="ml-auto text-[10px] font-normal normal-case tracking-normal opacity-60">{lineCount} lines</span>
              </div>
              {activeTab?.curlMeta && (
                <CurlMetaBar
                  meta={activeTab.curlMeta}
                  onRerun={() => {
                    setCurlCommand(activeTab.curlMeta?.command);
                    setCurlOpen(true);
                  }}
                />
              )}
              {error && <p role="alert" className="px-3 py-2 text-xs text-destructive">{error}</p>}
              <div className="flex-1 min-h-0 relative" data-source-json-editor>
                <JsonEditor
                  value={json}
                  onChange={editJson}
                  error={error}
                  dark={dark}
                  editorSettings={settings.editor}
                  onFocusChange={(focused) => { editorFocusedRef.current = focused; }}
                  issues={issues}
                  onIssueFocus={handleIssueFocusFromEditor}
                  onEditorMount={handleEditorMount}
                  hasPendingJump={hasPendingJump}
                  takeInitialSelection={takeInitialEditorSelection}
                />
                {!hasJson && (
                  <div className="absolute inset-0 z-10 pointer-events-none flex flex-col items-center justify-center p-6 text-center">
                      <div className="max-w-[280px] bg-surface1/60 backdrop-blur-md border border-border/80 rounded-xl p-6 shadow-sm text-sm text-foreground/80 pointer-events-auto cursor-default">
                        <p className="font-medium mb-4 text-[13px]">Editor is empty</p>
                        {launchConfig && (
                          <div className="mb-4 rounded-lg border border-primary/25 bg-primary/10 px-3 py-2 text-left">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                              {launchConfig.title} ready
                            </p>
                            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                              {launchConfig.hint}
                            </p>
                          </div>
                        )}
                        <div className="text-xs text-muted-foreground flex flex-col gap-2">
                        <AppButton
                          variant="ghost"
                          onClick={() => fileRef.current?.click()}
                          leftIcon={<Upload className="w-[14px] h-[14px]" />}
                          label="Import from device"
                          className="w-full justify-center bg-secondary/30 hover:bg-secondary/60 text-foreground"
                        />
                        <div className="flex items-center gap-2 my-1 opacity-50">
                          <div className="flex-1 h-px bg-border" />
                          <span className="text-[10px] uppercase tracking-wider">or</span>
                          <div className="flex-1 h-px bg-border" />
                        </div>
                        <div className="flex items-center justify-center gap-1.5 text-text3/80 font-medium py-1.5 select-none bg-secondary/20 rounded-md border border-border/30 border-dashed">
                          <MousePointerClick className="w-[14px] h-[14px]" />
                          Drag & drop files here
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="flex flex-col min-w-0 bg-surface2 min-h-[60vh] md:flex-1 md:min-h-0 shrink-0">
              {(mode === "tree" || mode === "visual") && searchOpen && (
                <JsonSearchPanel query={query} matchCount={matchCount} currentMatchIndex={currentMatchIndex} onQueryChange={setQuery} onNext={nextMatch} onPrev={prevMatch} onClose={() => { setSearchOpen(false); setQuery(""); }} />
              )}

              {(mode === "tree" || mode === "visual" || mode === "flow") && (
                <>
                  <div className="pane-header">
                    <span className="inline-flex items-center gap-1">
                      {mode === "visual" ? "Visual Editor" : mode === "flow" ? "Flow View" : "Tree View"}
                      <InfoHelp text={MODES[mode].help} label={`About ${MODES[mode].label}`} side="bottom" />
                    </span>
                    <div className="flex items-center gap-1.5 ml-2">
                      <AppButton
                        onClick={handleCopy}
                        disabled={!json.trim()}
                        title="Copy JSON"
                        leftIcon={copied ? <Check className="w-3.5 h-3.5 text-primary" /> : <Copy className="w-3.5 h-3.5" />}
                        label={copied ? "Copied!" : "Copy"}
                        hideLabelOnMobile
                      />
                      {mode === "tree" && (
                        <>
                          <AppButton
                            onClick={() => setExpandAll(true)}
                            disabled={!parsed}
                            title="Expand all"
                            leftIcon={<ChevronsUpDown className="w-3.5 h-3.5" />}
                            label="Expand"
                            hideLabelOnMobile
                          />
                          <AppButton
                            onClick={() => setExpandAll(false)}
                            disabled={!parsed}
                            title="Collapse all"
                            leftIcon={<ChevronsDownUp className="w-3.5 h-3.5" />}
                            label="Collapse"
                            hideLabelOnMobile
                          />
                        </>
                      )}
                      {mode === "flow" && (
                        <AppButton
                          onClick={() => setFlowFullscreen(true)}
                          disabled={!parsed}
                          title="Open Flow View fullscreen"
                          leftIcon={<Maximize2 className="w-3.5 h-3.5" />}
                          label="Fullscreen"
                          hideLabelOnMobile
                        />
                      )}
                    </div>
                    {parsed !== null && mode !== "flow" && (
                      <span className="ml-auto text-[10px] font-normal normal-case tracking-normal opacity-60">
                        {Array.isArray(parsed) ? `${(parsed as unknown[]).length} items` : `${Object.keys(parsed as object).length} keys`}
                      </span>
                    )}
                    {mode === "flow" && parsed !== null && (
                      <span className="ml-auto text-[10px] font-normal normal-case tracking-normal opacity-50 hidden sm:inline">
                        Pan · scroll to zoom · drag nodes
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-h-0 overflow-hidden">
                    {mode === "visual" ? (
                      <JsonVisualEditor
                        parsed={parsed}
                        onChange={setJson}
                        dark={dark}
                      />
                    ) : mode === "flow" ? (
                      <JsonFlowView parsed={parsed} dark={dark} />
                    ) : (
                      <JsonTreeView data={parsed} expandAll={expandAll} searchTerm={searchOpen ? query : undefined} activeMatchPath={searchOpen && currentMatch ? currentMatch.path : undefined} treeSettings={settings.treeView} />
                    )}
                  </div>
                </>
              )}
              {mode === "mock" && <JsonMockGenerator onUseJson={handleUseJson} dark={dark} currentJson={json} />}
              {mode === "debug" && (
                <JsonDebugger
                  json={json}
                  issues={issues}
                  activeIssueId={activeIssueId}
                  onSelectIssue={handleSelectIssue}
                  onOpenFixPreview={openFixPreview}
                />
              )}
              {mode === "trim" && <JsonTrimmer parsed={parsed} dark={dark} />}
              {mode === "minimal" && <JsonMinimalMode parsed={parsed} dark={dark} />}
              {mode === "structure" && <JsonStructureAnalyzer parsed={parsed} />}
              {mode === "practices" && <JsonBestPractices parsed={parsed} />}
              {mode === "tokens" && <JsonTokenEstimator json={json} parsed={parsed} />}
              {mode === "schema" && <JsonSchemaValidator json={json} dark={dark} />}
              {mode === "convert" && <JsonConvertPanel key={launchConfig?.slug ?? "convert"} parsed={error || !hasJson ? undefined : parsed} dark={dark} initialFormat={launchConfig?.convertFormat} />}
              {mode === "notes" && <JsonNoteEditor key={tabsState.activeId} content={activeTab?.notes} onChange={(notes) => {
                setTabsState((prev) => ({ ...prev, tabs: prev.tabs.map((tab) => tab.id === tabsState.activeId ? { ...tab, notes } : tab) }));
              }} />}
              {mode === "learn" && (
                <JsonLearnPanel
                  onTryInEditor={(json) => {
                    setJson(json);
                    setMode("tree");
                  }}
                />
              )}
            </section>
          </main>
        )}
        </div>
      </div>

      <ToolBrowser open={toolsOpen} onOpenChange={setToolsOpen} favourites={favourites} onToggleFavourite={toggleFavourite} onSelect={selectTool} />

      <OverlaySidebar
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        aria-label="Share & Export"
      >
        <JsonSharePanel
          json={json}
          onDownloadJson={(content, filename) => handleDownload(content ?? json, filename ?? "data.json")}
          onClose={() => setShareOpen(false)}
          tabs={tabsState.tabs}
          activeTabId={tabsState.activeId}
          curlMeta={activeTab?.curlMeta}
        />
      </OverlaySidebar>

      <OverlaySidebar
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        aria-label="Settings"
      >
        <SettingsPanel onClose={() => setSettingsOpen(false)} />
      </OverlaySidebar>

      {fixPreviewMounted && <JsonFixPreview
        open={fixPreviewOpen}
        onOpenChange={setFixPreviewOpen}
        json={json}
        issues={issues}
        onApply={applyFixResult}
      />}

      <DonatePromptModal open={donatePrompt.open} onDismiss={donatePrompt.dismiss} />

      <CurlPanel
        open={curlOpen}
        onClose={() => setCurlOpen(false)}
        initialCommand={curlCommand}
        onRun={executeCurlCommand}
      />

      {flowFullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen Flow View"
          className="fixed inset-0 z-50 flex flex-col bg-background text-foreground"
        >
          <div className="pane-header shrink-0">
            <span className="inline-flex items-center gap-1">
              Flow View
              <InfoHelp text={MODES.flow.help} label="About Flow View" side="bottom" />
            </span>
            <span className="ml-3 hidden text-[10px] font-normal normal-case tracking-normal opacity-50 sm:inline">
              Pan · scroll to zoom · drag nodes · Esc to close
            </span>
            <button
              type="button"
              onClick={() => setFlowFullscreen(false)}
              className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Close fullscreen Flow View (Esc)"
              aria-label="Close fullscreen Flow View"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <JsonFlowView parsed={parsed} dark={dark} />
          </div>
        </div>
      )}

      <footer className="status-bar min-h-[52px] flex-wrap gap-y-1.5 px-3 sm:px-4 md:min-h-0">
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <span role="status">{saveStatus}</span>
          {statusLabel ? (
            <>
              <span>{statusLabel}</span>
              <span className="text-border">·</span>
              <span className="opacity-50">Esc to {shareOpen || settingsOpen ? "close" : "exit"}</span>
            </>
          ) : (
            <>
              <span>{json.length.toLocaleString()} chars</span>
              <span className="text-border">·</span>
              <span>{lineCount} lines</span>
              {searchOpen && query && (
                <>
                  <span className="text-border">·</span>
                  <span className={matchCount === 0 ? "text-destructive" : "text-primary"}>
                    {matchCount} match{matchCount !== 1 ? "es" : ""}
                  </span>
                </>
              )}
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          {!error && hasJson ? (
            <><span className="glow-dot" /><span className="text-primary font-medium">Valid JSON</span></>
          ) : error ? (
            <><span className="glow-dot-error" /><span className="text-destructive font-medium">Needs attention</span></>
          ) : (
            <span>No input</span>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5">
          UTF-8 · JSON
          <InfoHelp
            text="Counts and validation refer to the active tab. Invalid JSON still loads in the editor so you can fix it. Processing stays in your browser unless you use optional short links."
            label="About status bar"
            side="top"
          />
        </span>
      </footer>
    </div>
  );
}
