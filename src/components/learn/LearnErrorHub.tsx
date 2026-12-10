"use client";

import { useState } from "react";
import Link from "next/link";
import type { TutorialSection } from "@/lib/learn-content";
import { ERROR_MESSAGES } from "@/lib/learn-error-messages";

export function LearnErrorHub({ sections }: { sections: Array<Pick<TutorialSection, "id" | "title">> }) {
  const [query, setQuery] = useState("");
  const errors = ERROR_MESSAGES.map((entry) => ({
    ...entry,
    title: sections.find((section) => section.id === entry.lesson)?.title,
  })).filter((entry) => `${entry.message} ${entry.parser} ${entry.cause} ${entry.fix} ${entry.title ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="learn-index-inner learn-error-hub">
      <h1>JSON parser errors and how to fix them</h1>
      <p className="learn-hero-description">Search the error from your parser, identify its cause and open the lesson for a detailed fix.</p>
      <label className="learn-search"><span className="sr-only">Search JSON errors</span><input type="search" placeholder="e.g. unexpected end of JSON input" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="learn-article-content overflow-x-auto">
        <table>
          <thead><tr><th>Message</th><th>Cause</th><th>Fix</th><th>Lesson</th></tr></thead>
          <tbody>{errors.map((entry) => <tr key={entry.lesson}><td><Link href={`/learn/${entry.lesson}/`}>{entry.message}</Link><small className="block">{entry.parser}</small></td><td>{entry.cause}</td><td>{entry.fix}</td><td><Link href={`/learn/${entry.lesson}/`}>{entry.title ?? "Read the lesson"}</Link></td></tr>)}</tbody>
        </table>
        {errors.length === 0 && <p>No matching message. Try a shorter phrase or open the <Link href="/tools/json-debugger/">JSON Debugger</Link>.</p>}
      </div>
    </div>
  );
}
