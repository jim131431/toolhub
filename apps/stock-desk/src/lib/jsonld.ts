import { SITE_URL } from "@/lib/seo";

export const HOME_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: "Stock Desk",
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web",
      url: SITE_URL,
      inLanguage: ["zh-CN", "en"],
      offers: {
        "@type": "Offer",
        price: 0,
        priceCurrency: "USD",
      },
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Stock Desk 免费吗？",
          acceptedAnswer: {
            "@type": "Answer",
            text: "免费。无需登录，即可查看美股行情、K 线、自选、新股日历、财经快讯，并使用模拟盘。",
          },
        },
        {
          "@type": "Question",
          name: "模拟盘会动用真钱吗？",
          acceptedAnswer: {
            "@type": "Answer",
            text: "不会。模拟盘使用 100,000 美元虚拟资金，只记录在本机，不会下到券商，也不涉及真实资金。",
          },
        },
        {
          "@type": "Question",
          name: "数据来自哪里？",
          acceptedAnswer: {
            "@type": "Answer",
            text: "行情和 K 线来自 Yahoo Finance。新股日历来自 Nasdaq、NYSE 和 SEC EDGAR。财经快讯来自公开财经标题和 X 金融快讯摘录，英文标题会自动译成中文。",
          },
        },
      ],
    },
  ],
};
