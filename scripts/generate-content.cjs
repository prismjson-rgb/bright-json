/**
 * Build-time: reads markdown content from /content
 * Generates strongly typed TS modules for learn, pages, site, and tools.
 * No database - all content lives in the repo.
 */
const fs = require("fs");
const path = require("path");
const matter = require("gray-matter");
const { loadContentDates } = require("./content-dates.cjs");

const ROOT = process.cwd();

const LEARN_DIR = path.join(ROOT, "content", "learn");
const LEARN_OUT = path.join(ROOT, "src", "lib", "learn-sections.generated.ts");
const PAGES_DIR = path.join(ROOT, "content", "pages");
const PAGES_OUT = path.join(ROOT, "src", "lib", "pages-content.generated.ts");
const SITE_DIR = path.join(ROOT, "content", "site");
const SITE_OUT = path.join(ROOT, "src", "lib", "site-content.generated.ts");
const TOOLS_DIR = path.join(ROOT, "content", "tools");
const TOOLS_OUT = path.join(ROOT, "src", "lib", "tool-content.generated.ts");

const ERROR_HUB_SOURCES = [
  "app/learn/errors/page.tsx",
  "src/components/learn/LearnErrorHub.tsx",
  "src/lib/learn-error-messages.ts",
];
const modifiedAt = loadContentDates([
  "content", "app/page.tsx", "app/tools/page.tsx", "app/learn/page.tsx", ...ERROR_HUB_SOURCES,
]);

const LEVELS = [
  { id: "beginner", label: "Basics for Beginners", description: "Never used JSON? Start here." },
  { id: "comfortable", label: "Getting Comfortable", description: "Understand structure and patterns." },
  { id: "practical", label: "Practical JSON", description: "Real-world usage and APIs." },
  { id: "intermediate", label: "Intermediate", description: "Validation, schema, and best practices." },
  { id: "advanced", label: "Advanced", description: "JSON Schema, JSONPath, performance." },
  { id: "expert", label: "Expert Level", description: "Security, streaming, alternatives." },
];

const RESERVED_SLUGS = ["learn", "bundle", "api", "_next", "tools", "app"];

/** Markdown inline syntax to plain text, for schema fields that must not carry markup. */
function toPlainText(markdown) {
  return markdown
    // Code spans of any backtick-run length, then any unbalanced leftovers
    // (prose about fences writes ```json with no closing run).
    .replace(/(`+)\s*([\s\S]*?)\s*\1/g, "$2")
    .replace(/`/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts the "Frequently asked questions" section into structured pairs so the
 * article can emit FAQPage JSON-LD. Questions are bold lines, answers are the
 * paragraph beneath. The section ends at the next H2 - it is not always last.
 * Schema must mirror visible content, so this reads the prose rather than
 * duplicating it in frontmatter.
 */
function parseFaqs(markdown) {
  const heading = markdown.match(/^## Frequently asked questions\s*$/im);
  if (!heading) return [];

  const body = markdown.slice(heading.index + heading[0].length);
  const end = body.search(/^## /m);
  const lines = (end === -1 ? body : body.slice(0, end)).split("\n");

  const faqs = [];
  let current = null;
  for (const line of lines) {
    const question = line.match(/^\*\*(.+?)\*\*\s*$/);
    if (question) {
      if (current) faqs.push(current);
      current = { question: toPlainText(question[1]), answer: "" };
      continue;
    }
    if (!current || !line.trim()) continue;
    current.answer += (current.answer ? " " : "") + line.trim();
  }
  if (current) faqs.push(current);

  return faqs
    .map((faq) => ({ question: faq.question, answer: toPlainText(faq.answer) }))
    .filter((faq) => faq.question && faq.answer);
}

function generateLearn() {
  if (!fs.existsSync(LEARN_DIR)) {
    fs.writeFileSync(
      LEARN_OUT,
      `// Auto-generated - run npm run generate:content
export const LEARN_LEVELS = ${JSON.stringify(LEVELS, null, 2)} as const;
export const LEARN_SECTIONS: Array<{
  id: string; level: string; title: string; metaTitle?: string; metaDescription?: string;
  contentMarkdown: string; excerpt?: string; keyTerms: string[]; tryExample?: string;
}> = [];
`
    );
    return 0;
  }

  const files = fs.readdirSync(LEARN_DIR).filter((f) => f.endsWith(".md") && f !== "README.md");
  const sections = [];

  for (const file of files) {
    const id = file.replace(/\.md$/, "");
    const raw = fs.readFileSync(path.join(LEARN_DIR, file), "utf-8");
    const { data, content } = matter(raw.replaceAll("{{toolCount}}", String(fs.readdirSync(TOOLS_DIR).filter((file) => file.endsWith(".md") && file !== "README.md").length)));
    const rawContent = content.trim();
    const excerpt =
      data.excerpt ??
      rawContent
        .replace(/^#+ .+$/gm, "")
        .replace(/```[\s\S]*?```/g, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[*_`]/g, "")
        .split(/\n\n/)[0]
        ?.slice(0, 200) ??
      "";

    sections.push({
      id,
      level: data.level ?? "beginner",
      title: data.title ?? id.replace(/-/g, " "),
      metaTitle: data.metaTitle,
      metaDescription: data.metaDescription,
      searchTitle: data.searchTitle,
      searchDescription: data.searchDescription,
      contentMarkdown: rawContent,
      excerpt: excerpt.trim() || undefined,
      keyTerms: Array.isArray(data.keyTerms) ? data.keyTerms.filter((t) => t != null) : [],
      tryExample: data.tryExample,
      publishedAt: data.publishedAt ?? null,
      updatedAt: modifiedAt([`content/learn/${file}`], data.updatedAt, data.publishedAt) ?? null,
      relatedTools: Array.isArray(data.relatedTools) ? data.relatedTools.filter((t) => t != null) : [],
      relatedLearn: Array.isArray(data.relatedLearn) ? data.relatedLearn.filter((t) => t != null) : [],
      faqs: parseFaqs(rawContent),
      _order: typeof data.order === "number" ? data.order : 999,
    });
  }

  const learnIds = new Set(sections.map((s) => s.id));
  const toolSlugs = new Set(
    fs.existsSync(TOOLS_DIR)
      ? fs.readdirSync(TOOLS_DIR).filter((f) => f.endsWith(".md") && f !== "README.md").map((f) => f.replace(/\.md$/, ""))
      : []
  );
  for (const section of sections) {
    for (const ref of section.relatedLearn) {
      if (!learnIds.has(ref)) throw new Error(`content/learn/${section.id}.md: relatedLearn references unknown slug "${ref}"`);
    }
    for (const ref of section.relatedTools) {
      if (!toolSlugs.has(ref)) throw new Error(`content/learn/${section.id}.md: relatedTools references unknown slug "${ref}"`);
    }
  }

  sections.sort((a, b) => a._order - b._order);
  const out = sections.map(({ _order, ...section }) => section);

  const ts = `// Auto-generated by scripts/generate-content.cjs - do not edit
export const LEARN_LEVELS = ${JSON.stringify(LEVELS, null, 2)} as const;

export interface LearnSection {
  id: string;
  level: string;
  title: string;
  metaTitle?: string;
  metaDescription?: string;
  searchTitle?: string;
  searchDescription?: string;
  contentMarkdown: string;
  excerpt?: string;
  keyTerms: string[];
  tryExample?: string;
  publishedAt?: string | null;
  updatedAt?: string | null;
  relatedTools: string[];
  relatedLearn: string[];
  faqs: Array<{ question: string; answer: string }>;
}

export const LEARN_SECTIONS: LearnSection[] = ${JSON.stringify(out, null, 2)};
`;

  fs.writeFileSync(LEARN_OUT, ts);
  return out.length;
}

function generatePages() {
  if (!fs.existsSync(PAGES_DIR)) {
    fs.writeFileSync(
      PAGES_OUT,
      `// Auto-generated - run npm run generate:content
export interface PageContent {
  slug: string;
  title: string;
  metaTitle?: string;
  metaDescription?: string;
  updatedAt?: string;
  contentMarkdown: string;
}
export const PAGES: PageContent[] = [];
export const PAGE_SLUGS: string[] = [];
`
    );
    return 0;
  }

  const files = fs.readdirSync(PAGES_DIR).filter((f) => f.endsWith(".md") && f !== "README.md");
  const pages = [];

  for (const file of files) {
    const slug = file.replace(/\.md$/, "");
    if (RESERVED_SLUGS.includes(slug)) continue;
    const raw = fs.readFileSync(path.join(PAGES_DIR, file), "utf-8");
    const { data, content } = matter(raw.replaceAll("{{toolCount}}", String(fs.readdirSync(TOOLS_DIR).filter((file) => file.endsWith(".md") && file !== "README.md").length)));

    pages.push({
      slug,
      title: data.title ?? slug.replace(/-/g, " "),
      metaTitle: data.metaTitle,
      metaDescription: data.metaDescription,
      updatedAt: modifiedAt([`content/pages/${file}`], data.updatedAt),
      contentMarkdown: content.trim(),
    });
  }

  const ts = `// Auto-generated by scripts/generate-content.cjs - do not edit
export interface PageContent {
  slug: string;
  title: string;
  metaTitle?: string;
  metaDescription?: string;
  updatedAt?: string;
  contentMarkdown: string;
}
export const PAGES: PageContent[] = ${JSON.stringify(pages, null, 2)};
export const PAGE_SLUGS: string[] = ${JSON.stringify(pages.map((page) => page.slug))};
`;

  fs.writeFileSync(PAGES_OUT, ts);
  return pages.length;
}

function readSiteFrontmatter(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf-8");
  const { data, content } = matter(raw.replaceAll("{{toolCount}}", String(fs.readdirSync(TOOLS_DIR).filter((file) => file.endsWith(".md") && file !== "README.md").length)));
  return { data, content: content.trim() };
}

function generateSite() {
  const homeParsed = readSiteFrontmatter(path.join(SITE_DIR, "home.md"));
  const toolsParsed = readSiteFrontmatter(path.join(SITE_DIR, "tools-index.md"));
  const learnParsed = readSiteFrontmatter(path.join(SITE_DIR, "learn-index.md"));

  const emptyHome = {
    title: "JSON Prism", metaTitle: undefined, metaDescription: undefined,
    heroEyebrow: undefined, heroTitle: undefined, heroDescription: undefined,
    primaryCtaLabel: undefined, primaryCtaHref: undefined,
    secondaryCtaLabel: undefined, secondaryCtaHref: undefined,
    trustPoints: [], faqs: [], contentMarkdown: "",
  };

  const home = homeParsed ? {
    title: homeParsed.data.title ?? "JSON Prism",
    metaTitle: homeParsed.data.metaTitle,
    metaDescription: homeParsed.data.metaDescription,
    updatedAt: modifiedAt(["content/site/home.md", "app/page.tsx"], homeParsed.data.updatedAt),
    heroEyebrow: homeParsed.data.heroEyebrow,
    heroTitle: homeParsed.data.heroTitle,
    heroDescription: homeParsed.data.heroDescription,
    primaryCtaLabel: homeParsed.data.primaryCtaLabel,
    primaryCtaHref: homeParsed.data.primaryCtaHref,
    secondaryCtaLabel: homeParsed.data.secondaryCtaLabel,
    secondaryCtaHref: homeParsed.data.secondaryCtaHref,
    trustPoints: Array.isArray(homeParsed.data.trustPoints) ? homeParsed.data.trustPoints : [],
    faqs: Array.isArray(homeParsed.data.faqs)
      ? homeParsed.data.faqs.map((faq) => ({ question: faq.question ?? "", answer: faq.answer ?? "" }))
      : [],
    contentMarkdown: homeParsed.content,
  } : emptyHome;

  const parseIndexPage = (parsed, defaults, sourceFiles) => {
    if (!parsed) return defaults;
    return {
      title: parsed.data.title ?? defaults.title,
      updatedAt: modifiedAt(sourceFiles, parsed.data.updatedAt),
      heroEyebrow: parsed.data.heroEyebrow,
      heroTitle: parsed.data.heroTitle,
      heroDescription: parsed.data.heroDescription,
      tags: Array.isArray(parsed.data.tags) ? parsed.data.tags : [],
      whyTitle: parsed.data.whyTitle,
      whyBody: parsed.data.whyBody,
      contentMarkdown: parsed.content,
    };
  };

  const toolsIndex = parseIndexPage(toolsParsed, { title: "JSON Tools", tags: [] }, ["content/site/tools-index.md", "app/tools/page.tsx"]);
  const learnIndex = parseIndexPage(learnParsed, { title: "JSON Tutorial", tags: [] }, ["content/site/learn-index.md", "app/learn/page.tsx"]);

  const ts = `// Auto-generated by scripts/generate-content.cjs - do not edit
export interface SiteFaq {
  question: string;
  answer: string;
}

export interface HomeContent {
  title: string;
  metaTitle?: string;
  metaDescription?: string;
  updatedAt?: string;
  heroEyebrow?: string;
  heroTitle?: string;
  heroDescription?: string;
  primaryCtaLabel?: string;
  primaryCtaHref?: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  trustPoints: string[];
  faqs: SiteFaq[];
  contentMarkdown: string;
}

export interface IndexPageContent {
  title: string;
  updatedAt?: string;
  heroEyebrow?: string;
  heroTitle?: string;
  heroDescription?: string;
  tags: string[];
  whyTitle?: string;
  whyBody?: string;
  contentMarkdown: string;
}

export const HOME_CONTENT: HomeContent = ${JSON.stringify(home, null, 2)};

export const TOOLS_INDEX_CONTENT: IndexPageContent = ${JSON.stringify(toolsIndex, null, 2)};

export const LEARN_INDEX_CONTENT: IndexPageContent = ${JSON.stringify(learnIndex, null, 2)};

export const ERROR_HUB_UPDATED_AT: string | undefined = ${JSON.stringify(modifiedAt(ERROR_HUB_SOURCES))};
`;

  fs.writeFileSync(SITE_OUT, ts);
  return 1;
}

function generateTools() {
  if (!fs.existsSync(TOOLS_DIR)) {
    fs.writeFileSync(
      TOOLS_OUT,
      `// Auto-generated - run npm run generate:content
export interface ToolContent {
  slug: string;
  title: string;
  metaTitle?: string;
  metaDescription?: string;
  updatedAt?: string;
  summary?: string;
  category?: string;
  appHref?: string;
  badge?: string;
  order: number;
  keywords: string[];
  highlights: string[];
  useCases: string[];
  faqs: Array<{ question: string; answer: string }>;
  contentMarkdown: string;
}
export const TOOLS: ToolContent[] = [];
export const TOOL_SLUGS: string[] = [];
`
    );
    return 0;
  }

  const files = fs.readdirSync(TOOLS_DIR).filter((f) => f.endsWith(".md") && f !== "README.md");
  const tools = [];

  for (const file of files) {
    const slug = file.replace(/\.md$/, "");
    const raw = fs.readFileSync(path.join(TOOLS_DIR, file), "utf-8");
    const { data, content } = matter(raw.replaceAll("{{toolCount}}", String(fs.readdirSync(TOOLS_DIR).filter((file) => file.endsWith(".md") && file !== "README.md").length)));

    tools.push({
      slug,
      title: data.title ?? slug.replace(/-/g, " "),
      metaTitle: data.metaTitle,
      metaDescription: data.metaDescription,
      updatedAt: modifiedAt([`content/tools/${file}`], data.updatedAt),
      summary: data.summary,
      category: data.category,
      appHref: data.appHref,
      badge: data.badge,
      order: typeof data.order === "number" ? data.order : 999,
      keywords: Array.isArray(data.keywords) ? data.keywords : [],
      highlights: Array.isArray(data.highlights) ? data.highlights : [],
      useCases: Array.isArray(data.useCases) ? data.useCases : [],
      faqs: Array.isArray(data.faqs)
        ? data.faqs.map((faq) => ({
            question: faq.question ?? "",
            answer: faq.answer ?? "",
          }))
        : [],
      contentMarkdown: content.trim(),
      relatedTools: Array.isArray(data.relatedTools) ? data.relatedTools.filter((t) => t != null) : [],
      relatedLearn: Array.isArray(data.relatedLearn) ? data.relatedLearn.filter((t) => t != null) : [],
    });
  }

  const toolSlugs = new Set(tools.map((t) => t.slug));
  const learnIds = new Set(
    fs.existsSync(LEARN_DIR)
      ? fs.readdirSync(LEARN_DIR).filter((f) => f.endsWith(".md") && f !== "README.md").map((f) => f.replace(/\.md$/, ""))
      : []
  );
  for (const tool of tools) {
    for (const ref of tool.relatedTools) {
      if (!toolSlugs.has(ref)) throw new Error(`content/tools/${tool.slug}.md: relatedTools references unknown slug "${ref}"`);
    }
    for (const ref of tool.relatedLearn) {
      if (!learnIds.has(ref)) throw new Error(`content/tools/${tool.slug}.md: relatedLearn references unknown slug "${ref}"`);
    }
  }

  tools.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

  const ts = `// Auto-generated by scripts/generate-content.cjs - do not edit
export interface ToolContent {
  slug: string;
  title: string;
  metaTitle?: string;
  metaDescription?: string;
  updatedAt?: string;
  summary?: string;
  category?: string;
  appHref?: string;
  badge?: string;
  order: number;
  keywords: string[];
  highlights: string[];
  useCases: string[];
  faqs: Array<{ question: string; answer: string }>;
  contentMarkdown: string;
  relatedTools: string[];
  relatedLearn: string[];
}
export const TOOLS: ToolContent[] = ${JSON.stringify(tools, null, 2)};
export const TOOL_SLUGS: string[] = ${JSON.stringify(tools.map((tool) => tool.slug))};
`;

  fs.writeFileSync(TOOLS_OUT, ts);
  return tools.length;
}

const learnCount = generateLearn();
const pagesCount = generatePages();
const siteCount = generateSite();
const toolCount = generateTools();

console.log(
  `Generated: ${learnCount} learn sections, ${pagesCount} pages, ${siteCount} site file, ${toolCount} tool pages`
);
