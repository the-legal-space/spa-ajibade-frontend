import type { Metadata } from "next";
import { ToAdminReset } from "./to-admin-reset";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// The emailed link may leave out "/admin"; the screen itself is /admin/reset-password/.
export default function Page() {
  return <ToAdminReset />;
}
