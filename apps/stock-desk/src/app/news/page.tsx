import { XNewsBoard } from "@/components/XNewsBoard";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("财经快讯", "自动更新的中文财经新闻，以及 X 金融快讯摘录。", "/news");

export default function NewsPage() {
  return <XNewsBoard />;
}
