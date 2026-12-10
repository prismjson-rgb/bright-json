import { markdownPages, prefersMarkdown } from "./markdown";

const discoveryLinks = '</.well-known/api-catalog>; rel="api-catalog", </openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json", </api.md>; rel="service-doc"; type="text/markdown", </auth.md>; rel="describedby"; type="text/markdown"';

/**
 * The asset handler's `force-trailing-slash` normalizes to the canonical URL with a
 * 307 - a *temporary* redirect, so crawlers keep requesting the non-canonical form
 * and the hop never consolidates. Upgrade exactly that redirect to a 308; leave every
 * other status, and any redirect pointing somewhere else, untouched.
 */
function canonicalRedirectStatus(response: Response, url: URL, canonicalPath: string): number {
  if (response.status !== 307 || canonicalPath === url.pathname) return response.status;
  const location = response.headers.get("Location");
  if (!location) return response.status;
  const target = new URL(location, url);
  return target.origin === url.origin && target.pathname === canonicalPath ? 308 : response.status;
}

export default {
  async fetch(request: Request, env: Pick<Env, "ASSETS">): Promise<Response> {
    const url = new URL(request.url);
    const readable = request.method === "GET" || request.method === "HEAD";
    const canonicalPath = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
    if (canonicalPath === "/tools/learn-json/") {
      url.pathname = "/learn/";
      return Response.redirect(url.href, 301);
    }
    const markdown = readable ? markdownPages.get(canonicalPath) : undefined;
    let response: Response;
    if (markdown && url.pathname === canonicalPath && prefersMarkdown(request.headers.get("Accept"))) {
      response = new Response(request.method === "HEAD" ? null : markdown, {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Cache-Control": "public, max-age=0, must-revalidate",
          "Content-Signal": "ai-train=no, search=yes, ai-input=yes",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
          "X-Frame-Options": "DENY",
        },
      });
    } else {
      response = await env.ASSETS.fetch(request);
    }
    const headers = new Headers(response.headers);
    if (markdown) {
      const vary = headers.get("Vary");
      if (!vary?.split(",").some(v => ["accept", "*"].includes(v.trim().toLowerCase()))) {
        headers.set("Vary", vary ? `${vary}, Accept` : "Accept");
      }
    }
    if (url.pathname === "/" || url.pathname === "/.well-known/api-catalog") headers.set("Link", discoveryLinks);
    if (response.status === 200 && url.pathname === "/.well-known/api-catalog") {
      headers.set("Content-Type", 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"');
    }
    if (response.status === 200 && ["/auth.md", "/api.md"].includes(url.pathname)) headers.set("Content-Type", "text/markdown; charset=utf-8");
    if (response.status === 200 && url.pathname === "/openapi.json") headers.set("Content-Type", "application/vnd.oai.openapi+json");
    const status = canonicalRedirectStatus(response, url, canonicalPath);
    const upgradedRedirect = response.status !== status;
    if (upgradedRedirect) {
      headers.set("Location", new URL(headers.get("Location")!, url).href);
    }
    return new Response(request.method === "HEAD" ? null : response.body, {
      status,
      statusText: upgradedRedirect ? "Permanent Redirect" : response.statusText,
      headers,
    });
  },
} satisfies ExportedHandler<Env>;
