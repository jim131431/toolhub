import type { Metadata } from "next";

export const SITE_URL = "https://stock-desk-aba4.apps.grok.bot";

export const SITE_TITLE = "美股实时交易台";
export const SITE_DESCRIPTION =
  "中文美股行情、自选搜索、新股日历、财经快讯，以及 10 万美元新手模拟盘。免登录，纯模拟，不动用真钱。";

const OG_IMAGE = {
  url: "/og-cover.png",
  width: 1200,
  height: 630,
  alt: "美股实时交易台与 10 万美元新手模拟盘",
};

export function pageMetadata(title: string, description: string, path: string, absoluteTitle = false): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} · ${SITE_TITLE}`;
  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: path },
    openGraph: {
      title: fullTitle,
      description,
      type: "website",
      url: path,
      locale: "zh_CN",
      siteName: SITE_TITLE,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: ["/og-cover.png"],
    },
  };
}
