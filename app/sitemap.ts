import type { MetadataRoute } from "next";
import { getTutorialSections } from "@/lib/learn-content";
import { getAllPageSlugs, getPageBySlug } from "@/lib/pages-content";
import { getAllTools } from "@/lib/tool-content";
import { ERROR_HUB_UPDATED_AT, HOME_CONTENT, LEARN_INDEX_CONTENT, TOOLS_INDEX_CONTENT } from "@/lib/site-content.generated";

export const dynamic = "force-static";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://jsonprism.com";

function latestDate(dates: Array<string | undefined>): string | undefined {
  return dates.reduce<string | undefined>((latest, date) => date && (!latest || date > latest) ? date : latest, undefined);
}

export default function sitemap(): MetadataRoute.Sitemap {
  const learnArticles = getTutorialSections().map((s) => ({
    url: BASE + "/learn/" + s.id + "/",
    lastModified: s.updatedAt ?? undefined,
    changeFrequency: "monthly" as const,
    priority: 0.85,
  }));

  const staticPages = getAllPageSlugs().map((slug) => ({
    url: BASE + "/" + slug + "/",
    lastModified: getPageBySlug(slug)?.updatedAt,
    changeFrequency: "yearly" as const,
    priority: 0.6,
  }));

  const toolPages = getAllTools().map((tool) => ({
    url: BASE + "/tools/" + tool.slug + "/",
    lastModified: tool.updatedAt,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  const toolsUpdatedAt = latestDate([TOOLS_INDEX_CONTENT.updatedAt, ...toolPages.map((page) => page.lastModified)]);
  const learnUpdatedAt = latestDate([LEARN_INDEX_CONTENT.updatedAt, ...learnArticles.map((page) => page.lastModified)]);

  return [
    { url: BASE + "/", lastModified: latestDate([HOME_CONTENT.updatedAt, toolsUpdatedAt, learnUpdatedAt]), changeFrequency: "weekly", priority: 1 },
    { url: BASE + "/tools/", lastModified: toolsUpdatedAt, changeFrequency: "weekly", priority: 0.9 },
    { url: BASE + "/learn/", lastModified: learnUpdatedAt, changeFrequency: "monthly", priority: 0.9 },
    { url: BASE + "/learn/errors/", lastModified: ERROR_HUB_UPDATED_AT, changeFrequency: "monthly", priority: 0.8 },
    ...learnArticles,
    ...toolPages,
    ...staticPages,
  ];
}
