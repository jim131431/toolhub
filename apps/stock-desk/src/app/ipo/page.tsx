import { IpoBoard } from "@/components/IpoBoard";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("新股发行", "美股新股日历，查看即将上市和近期发行的公司。", "/ipo");

export default function IpoPage() {
  return <IpoBoard />;
}
