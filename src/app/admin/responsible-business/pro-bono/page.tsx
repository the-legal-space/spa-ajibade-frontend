import type { Metadata } from "next";
import { CollectionView } from "@/components/admin/responsible-business-collections";

export const metadata: Metadata = { title: "Responsible Business pro bono" };

export default function Page() {
  return <CollectionView kind="pro-bono" />;
}
