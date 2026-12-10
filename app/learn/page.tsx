import { LEARN_LEVELS, getTutorialSections } from "@/lib/learn-content";
import { getLearnIndexContent } from "@/lib/site-content";
import { SiteLayout } from "@/components/site/SiteLayout";
import { LearnIndex } from "@/components/learn/LearnIndex";
import { JsonLdScripts } from "@/components/JsonLdScripts";
import { breadcrumbJsonLd, buildMetadata, courseJsonLd, itemListJsonLd, siteUrl } from "@/lib/seo";
import { isErrorLesson, readingMinutes } from "@/lib/learn-ui";

const content = getLearnIndexContent();

const TITLE = `${content.heroTitle || content.title} | JSON Prism`;
const DESCRIPTION = content.heroDescription || "Master JSON with focused tutorials covering basics, APIs, JSON Schema, JSONPath, and more.";

export const metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/learn/",
  keywords: ["JSON tutorial", "learn JSON", "JSON for beginners", "JSON syntax", "JSON data types", "JSON Schema", "JSONPath", "REST API JSON"],
});

const courseLd = courseJsonLd({
  name: content.heroTitle || "Complete JSON Tutorial - From Beginner to Expert",
  description: DESCRIPTION,
  sections: getTutorialSections(),
});

const breadcrumbLd = breadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Learn JSON", path: "/learn/" },
]);

const itemListLd = itemListJsonLd(
  getTutorialSections().map((section) => ({
    name: section.title,
    url: siteUrl(`/learn/${section.id}/`),
  })),
  "JSON Prism learn articles"
);

const tracksLd = LEARN_LEVELS.length >= 3 ? {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "JSON learning tracks",
  itemListElement: LEARN_LEVELS.map((level, index) => ({
    "@type": "ListItem",
    position: index + 1,
    item: {
      "@type": "LearningResource",
      "@id": siteUrl(`/learn/#track-${level.id}`),
      name: level.label,
      description: level.description,
      learningResourceType: "Track",
    },
  })),
} : null;

export default function LearnIndexPage() {
  const sections = getTutorialSections().map((section) => ({
    id: section.id,
    title: section.title,
    level: section.level,
    metaDescription: section.metaDescription,
    excerpt: section.excerpt,
    keyTerms: section.keyTerms,
    readingMinutes: readingMinutes(section),
    isError: isErrorLesson(section),
  }));
  return (
    <SiteLayout activeNav="learn" learnDesign>
      <JsonLdScripts data={[courseLd, itemListLd, tracksLd, breadcrumbLd]} />

      <LearnIndex sections={sections} levels={LEARN_LEVELS} heroDescription={content.heroDescription || DESCRIPTION} originalEyebrow={content.heroEyebrow} originalTitle={content.heroTitle || content.title} tags={content.tags} whyTitle={content.whyTitle} whyBody={content.whyBody} />
    </SiteLayout>
  );
}
