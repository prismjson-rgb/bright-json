import { SiteLayout } from "@/components/site/SiteLayout";
import { LearnErrorHub } from "@/components/learn/LearnErrorHub";
import { getTutorialSections } from "@/lib/learn-content";
import { buildMetadata, itemListJsonLd, siteUrl } from "@/lib/seo";
import { JsonLdScripts } from "@/components/JsonLdScripts";
import { ERROR_MESSAGES } from "@/lib/learn-error-messages";

export const metadata = buildMetadata({
  title: "JSON Error Fixes | JSON Prism",
  description: "Find a focused lesson for a JSON parser error. Diagnose pasted JSON locally and learn how to fix the cause.",
  path: "/learn/errors/",
});

export default function LearnErrorsPage() {
  const itemList = itemListJsonLd(ERROR_MESSAGES.map((entry) => ({
    name: entry.message,
    url: siteUrl(`/learn/${entry.lesson}/`),
  })), "JSON parser error lessons");
  const sections = getTutorialSections().map(({ id, title }) => ({ id, title }));
  return <SiteLayout activeNav="learn" learnDesign><JsonLdScripts data={[itemList]} /><LearnErrorHub sections={sections} /></SiteLayout>;
}
