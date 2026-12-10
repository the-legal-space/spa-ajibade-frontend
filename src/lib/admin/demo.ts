/**
 * Demo mode: the admin runs on sample data, signed in as a demo user, with no backend.
 *
 * It lets the screens be built and reviewed from the design before the admin API is ready. It is on in
 * `next dev` and off in production builds; NEXT_PUBLIC_ADMIN_DEMO=1 or =0 overrides either way. Changes made in
 * demo mode (confirming a booking, removing a subscriber) live in memory and reset on reload.
 */
export const DEMO =
  process.env.NEXT_PUBLIC_ADMIN_DEMO !== undefined
    ? process.env.NEXT_PUBLIC_ADMIN_DEMO === "1"
    : process.env.NODE_ENV !== "production";

/** A short pause, so loading states show in demo mode as they would against the API. */
export const demoDelay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

/** Midnight on this week's Monday: demo bookings are placed relative to it so the calendar always has some. */
export function thisMonday(now = new Date()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** A time in this week (day 0 = Monday), or a week before or after with a negative or large day. */
export function weekAt(day: number, hour: number, minute = 0) {
  const d = thisMonday();
  d.setDate(d.getDate() + day);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function daysAgo(days: number, hour = 9, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

let seq = 1000;
export const demoId = () => `demo-${++seq}`;
