export const WORKSPACE_DB_NAME = "bright-json-app";
export const LEGACY_TABS_KEY = "json-prism-tabs";
export const WORKSPACE_OPENED_KEY = "json-prism-workspace-opened";

export const WORKSPACE_SAMPLE = JSON.stringify({
  name: "JSON Prism",
  version: "2.0.0",
  description: "A modern, blazing-fast JSON formatter and viewer",
  features: ["format", "minify", "validate", "tree view", "syntax highlighting"],
  config: { theme: "dark", fontSize: 13 },
  isAwesome: true,
}, null, 2);

export interface WorkspaceStart {
  draft?: string;
  selection?: { start: number; end: number };
}
