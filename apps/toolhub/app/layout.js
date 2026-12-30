import "../src/styles.css";

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN" data-theme="dark">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>智投工具箱 / SmartTools Hub</title>
        <meta
          name="description"
          content="智投工具箱把美股交易台、美股时光机、AI 省钱计算器和 AI 搜索体检站收进一个可安装的免费应用。SmartTools Hub unifies four live free tools in one installable PWA."
        />
        <meta name="theme-color" content="#0b1220" />
        <meta name="application-name" content="智投工具箱" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="智投工具箱" />
        <meta name="mobile-web-app-capable" content="yes" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="canonical" href="/" />

        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="智投工具箱" />
        <meta property="og:locale" content="zh_CN" />
        <meta property="og:title" content="智投工具箱 / SmartTools Hub" />
        <meta
          property="og:description"
          content="一个可安装的免费工具箱：美股交易台、美股时光机、AI 省钱计算器、AI 搜索体检站。"
        />
        <meta property="og:image" content="/og-cover.png" />
        <meta property="og:image:type" content="image/png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="智投工具箱 SmartTools Hub" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="智投工具箱 / SmartTools Hub" />
        <meta
          name="twitter:description"
          content="Installable hub for Stock Desk, StockTime, AI Cost Saver, and GeoCheck."
        />
        <meta name="twitter:image" content="/og-cover.png" />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "WebApplication",
                  name: "智投工具箱",
                  alternateName: "SmartTools Hub",
                  url: "/",
                  applicationCategory: "FinanceApplication",
                  operatingSystem: "Any",
                  inLanguage: ["zh-CN", "en"],
                  description: "Installable hub for Stock Desk, StockTime, AI Cost Saver, and GeoCheck.",
                  offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
                  featureList: [
                    "美股交易台 Stock Desk",
                    "美股时光机 StockTime",
                    "AI 省钱计算器 AI Cost Saver",
                    "AI 搜索体检站 GeoCheck",
                  ],
                },
                {
                  "@type": "FAQPage",
                  mainEntity: [
                    {
                      "@type": "Question",
                      name: "智投工具箱包含哪些工具？",
                      acceptedAnswer: {
                        "@type": "Answer",
                        text: "包含美股交易台、美股时光机、AI 省钱计算器和 AI 搜索体检站。四个工具都可在工具箱内打开，也可前往各自的原始网址。",
                      },
                    },
                    {
                      "@type": "Question",
                      name: "这些工具收费吗？",
                      acceptedAnswer: {
                        "@type": "Answer",
                        text: "不收费。智投工具箱和其中的四个工具都可以免费使用，无需注册账号。",
                      },
                    },
                    {
                      "@type": "Question",
                      name: "可以安装到手机或电脑桌面吗？",
                      acceptedAnswer: {
                        "@type": "Answer",
                        text: "可以。在支持的浏览器中使用“安装到手机/电脑桌面”。iPhone 和 iPad 可在 Safari 中通过分享菜单选择“添加到主屏幕”。",
                      },
                    },
                  ],
                },
              ],
            }),
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var theme=localStorage.getItem("toolhub-theme")||"dark";var lang=localStorage.getItem("toolhub-lang")||"zh";document.documentElement.dataset.theme=theme==="light"?"light":"dark";document.documentElement.lang=lang==="en"?"en":"zh-CN";}catch(e){}})();`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
