import type { Metadata } from "next";
import { OfficesPageOff } from "@/components/admin/blocks-site";
import { PageEditor } from "@/components/admin/page-editor";
import { OFFICES_PAGE } from "@/lib/admin/content";

export const metadata: Metadata = { title: "Our Offices" };

export default function Page() {
  return OFFICES_PAGE ? <PageEditor id="offices" /> : <OfficesPageOff />;
}
