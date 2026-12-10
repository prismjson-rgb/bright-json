import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import "./home-guide.css";

const inter = Inter({
  subsets: ["latin"],
  display: "optional",
  variable: "--font-inter",
  preload: false,
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "optional",
  variable: "--font-jetbrains",
  preload: false,
  weight: ["400", "600"],
});

export const metadata: Metadata = {
  title: "JSON Prism - Free JSON Formatter, Validator, Diff & Workspace",
  description:
    "Free browser-based JSON workspace. Format, validate, diff, convert, and debug JSON instantly. No sign-up, no data upload, no install required.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://jsonprism.com"),
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/icons/icon-192.png",
  },
  authors: [{ name: "JSON Prism" }],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Prevent flash of unstyled content: apply dark class before first paint */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('json-viewer-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}})()`,
          }}
        />
      </head>
      <body className={`${inter.variable} ${jetbrainsMono.variable}`}>
        {/* Google Tag Manager (noscript) */}
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-WMZSRR3M"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <a
          href="#skip-nav"
          className="sr-only [font-family:system-ui,sans-serif] focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-white focus:rounded-md"
        >
          Skip to content
        </a>
        <div id="skip-nav" />
        {children}
        {/* GTM also loads PostHog. Keep that work behind a real interaction. */}
        {/* eslint-disable-next-line @next/next/next-script-for-ga -- Install the trigger before hydration without loading GTM. */}
        <script
          id="gtm"
          dangerouslySetInnerHTML={{
            __html: `(function(){
  var events = ['pointerdown', 'keydown', 'wheel'];
  function load() {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({'gtm.start': Date.now(), event: 'gtm.js'});
    var tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-WMZSRR3M';
    document.head.appendChild(tag);
  }
  function activate(event) {
    if (!event.isTrusted) return;
    events.forEach(function(type) { window.removeEventListener(type, activate, true); });
    if (window.requestIdleCallback) window.requestIdleCallback(load, { timeout: 1000 });
    else window.setTimeout(load, 0);
  }
  events.forEach(function(type) { window.addEventListener(type, activate, { capture: true, passive: true }); });
})();`,
          }}
        />
      </body>
    </html>
  );
}
