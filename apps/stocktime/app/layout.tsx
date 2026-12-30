import type { Metadata } from "next";
import { Fraunces, Manrope, Noto_Sans_SC, Noto_Serif_SC } from "next/font/google";
import "./globals.css";

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});
const serif = Fraunces({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});
const noto = Noto_Sans_SC({
  weight: ["400", "500", "700"],
  variable: "--font-noto",
  display: "swap",
  preload: false,
});
const notoSerif = Noto_Serif_SC({
  weight: ["600", "700"],
  variable: "--font-noto-serif",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "StockTime · US Stock Time Machine & DCA Backtester",
  description:
    "See what a real historical path would have done. Backtest lump-sum or monthly DCA on US stocks and ETFs, check ETF overlap, and sketch a dividend FIRE plan. English and 中文.",
  applicationName: "StockTime",
  keywords: [
    "US stock time machine",
    "DCA backtester",
    "ETF overlap",
    "dividend FIRE",
    "美股时光机",
    "定投回测",
  ],
  robots: { index: true, follow: true },
  icons: { icon: "/favicon.svg" },
  twitter: {
    card: "summary_large_image",
    title: "StockTime · US Stock Time Machine",
    description:
      "Real Yahoo Finance history for DCA backtests, ETF overlap, and dividend FIRE planning. Education only.",
  },
  openGraph: {
    title: "StockTime · US Stock Time Machine",
    description:
      "Real Yahoo Finance history for DCA backtests, ETF overlap, and dividend FIRE planning. Education only.",
    type: "website",
    locale: "en_US",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta property="og:title" content="StockTime" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body className={`${sans.variable} ${serif.variable} ${noto.variable} ${notoSerif.variable}`}>
        {children}
      </body>
    </html>
  );
}
