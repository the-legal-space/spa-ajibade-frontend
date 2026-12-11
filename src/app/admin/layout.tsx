import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";

// The admin is a browser app against the CMS API: it renders the same static shell for everyone and signs in
// from the page, so it works on the static (cPanel) deploy as well as the server one.
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · SPA Ajibade Admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-admin>
      <AdminShell>{children}</AdminShell>
    </div>
  );
}
