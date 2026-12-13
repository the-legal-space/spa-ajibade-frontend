import { DEMO } from "@/lib/admin/demo";

/**
 * Parts of the design the API doesn't offer yet (Part C of the 12 December guide): the conflict check, Teams and
 * Zoom links, SMS and WhatsApp, newsletter sending, "Connect" buttons, event registrations and AI chats.
 * They show with the sample data only, so nobody signed in finds a button that can't work. When the API gains
 * one, drop its `DESIGN_ONLY` check.
 */
export const DESIGN_ONLY = DEMO;
