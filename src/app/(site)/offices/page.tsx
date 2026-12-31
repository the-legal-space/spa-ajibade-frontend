import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Our Offices" };

/** The firm doesn't use an Offices page: the footer of every page has each office's details. */
export default function OfficesPage() {
  notFound();
}
