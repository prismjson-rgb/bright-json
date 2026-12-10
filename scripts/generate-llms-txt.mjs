/**
 * Build-time: writes public/llms.txt from the markdown in /content.
 *
 * Google does not use llms.txt and answer bots largely ignore it, so this is
 * not a search-visibility asset. It is here because coding agents (Claude Code,
 * Cursor, Copilot, Cline) do read it, and developers are this site's audience.
 * Generating it keeps it from drifting out of sync with the content it indexes.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const ROOT = process.cwd();
const SITE = "https://jsonprism.com";
const OUT = path.join(ROOT, "public", "llms.txt");

function read(dir) {
  const full = path.join(ROOT, "content", dir);
  return readdirSync(full)
    .filter((file) => file.endsWith(".md") && file !== "README.md")
    .map((file) => {
      const { data } = matter(readFileSync(path.join(full, file), "utf-8"));
      return {
        slug: file.replace(/\.md$/, ""),
        title: data.title ?? "",
        summary: data.summary ?? data.metaDescription ?? "",
        order: typeof data.order === "number" ? data.order : Number.MAX_SAFE_INTEGER,
      };
    })
    .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
}

const tools = read("tools");
const learn = read("learn");

/** One flat sentence - llms.txt descriptions must survive being read without the page. */
function describe(entry) {
  const text = String(entry.summary).replace(/\s+/g, " ").trim();
  if (!text) return "";
  const firstSentence = text.split(/(?<=[.!?])\s/)[0];
  return `: ${firstSentence.replace(/[.]$/, "")}`;
}

const lines = [
  "# JSON Prism",
  "",
  "> Browser-based JSON workspace: format, validate, diff, convert, query and share JSON.",
  "> Every tool runs client-side - payloads are not uploaded to a server.",
  "",
  "Every page below is also available as Markdown: request it with the header",
  "`Accept: text/markdown` and the same URL returns the source text instead of HTML.",
  "",
  `## Tools (${tools.length})`,
  "",
  ...tools.map((t) => `- [${t.title}](${SITE}/tools/${t.slug}/)${describe(t)}`),
  "",
  `## Learn (${learn.length})`,
  "",
  ...learn.map((a) => `- [${a.title}](${SITE}/learn/${a.slug}/)${describe(a)}`),
  "",
  "## API",
  "",
  `- [OpenAPI description](${SITE}/openapi.json): share-link service, OpenAPI 3.1`,
  `- [API guide](${SITE}/api.md): endpoints and usage`,
  `- [Authentication](${SITE}/auth.md): how the share API authenticates requests`,
  `- [API catalog](${SITE}/.well-known/api-catalog): RFC 9727 linkset`,
  "",
];

writeFileSync(OUT, lines.join("\n"), "utf-8");
console.log(`Wrote public/llms.txt (${tools.length} tools, ${learn.length} articles)`);
