import { OverviewBoard } from "@/components/OverviewBoard";
import { pageMetadata, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/seo";

export const metadata = pageMetadata(SITE_TITLE, SITE_DESCRIPTION, "/", true);

export default function HomePage() {
  return <OverviewBoard />;
}
