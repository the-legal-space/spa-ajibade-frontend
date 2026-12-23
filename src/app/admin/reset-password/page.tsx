import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordScreen } from "@/components/admin/login-screen";

export const metadata: Metadata = {
  title: "Choose a new password",
  // The link's token must not travel to another site.
  referrer: "no-referrer",
};

export default function Page() {
  return (
    <Suspense>
      <ResetPasswordScreen />
    </Suspense>
  );
}
