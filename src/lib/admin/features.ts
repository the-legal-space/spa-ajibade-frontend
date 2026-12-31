import { DEMO } from "@/lib/admin/demo";

/**
 * Parts of the design the API doesn't offer yet (Part C of the 12 December guide): the conflict check, Teams and
 * Zoom links, SMS and WhatsApp, newsletter sending, "Connect" buttons, event registrations and AI chats.
 * They show with the sample data only, so nobody signed in finds a button that can't work. When the API gains
 * one, drop its `DESIGN_ONLY` check.
 */
export const DESIGN_ONLY = DEMO;

/**
 * SPAACO AI ("Chat with us"): its AI chats inbox and its settings block. The server doesn't have it yet (ADR-074),
 * so it's hidden everywhere, demo included, and FAQs don't mention it. The screens stay in the code: set this to
 * true when the server has it.
 */
export const AI_ASSISTANT = false;
