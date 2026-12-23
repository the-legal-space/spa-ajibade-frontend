"use client";

import { useEffect } from "react";

/** Opens the reset screen in the admin, keeping the link's token. */
export function ToAdminReset() {
  useEffect(() => {
    window.location.replace(`/admin/reset-password/${window.location.search}`);
  }, []);
  return null;
}
