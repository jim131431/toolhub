import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GeoCheck · Free AI Search Visibility Auditor",
  description:
    "Audit any public website for GEO / AI SEO readiness: robots.txt AI crawlers, llms.txt, HTML metadata, JSON-LD, and sitemap.xml. Get a 0–100 score and a 1-click fix pack.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta property="og:title" content="GeoCheck" />
        <meta
          property="og:description"
          content="Free AI Search Visibility (GEO / AI SEO) Auditor and 1-Click Fix Generator."
        />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="GeoCheck" />
        <meta
          name="twitter:description"
          content="Free AI Search Visibility (GEO / AI SEO) Auditor and 1-Click Fix Generator."
        />
        <meta name="twitter:image" content="/og.jpg" />
        <link rel="image_src" href="/og-cover.png" />
      </head>
      <body>{children}</body>
    </html>
  );
}
