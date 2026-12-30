import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ["", "/market", "/desk", "/ipo", "/news"];
  return [
    ...routes.map((route) => ({
      url: `${SITE_URL}${route || "/"}`,
      changeFrequency: (route === "/news" || route === "" ? "hourly" : "daily") as "hourly" | "daily",
      priority: route === "" ? 1 : 0.8,
    })),
    {
      url: `${SITE_URL}/llms.txt`,
      changeFrequency: "monthly" as const,
      priority: 0.3,
    },
  ];
}
