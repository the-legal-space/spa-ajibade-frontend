/** Password helpers shared by sign-in, My account and Users & roles. */

// No 0/O, 1/I/L: a one-time password is often read out or typed from a note.
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** A one-time password the IT manager hands over, like "K7MP-4RXQ-9TBA". */
export function makeOneTimePassword() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => LETTERS[b % LETTERS.length]);
  return [0, 4, 8].map((i) => chars.slice(i, i + 4).join("")).join("-");
}

/** The shortest password the server takes. */
const MIN_LENGTH = 12;

export const PASSWORD_RULE = `At least ${MIN_LENGTH} characters.`;

/** What's wrong with a new password, or null when it's fine. */
export function passwordProblem(next: string, confirm: string, current?: string) {
  if (next.length < MIN_LENGTH) return `Use at least ${MIN_LENGTH} characters.`;
  if (current && next === current) return "Pick a password that's different from the one-time password.";
  if (confirm && next !== confirm) return "The two passwords don't match.";
  return null;
}

/**
 * The role cards on the sign-in screen. Each card signs in as that username; anyone with another username picks
 * "Someone else" and types it.
 */
export const SIGN_IN_ROLES = [
  { username: "admin", label: "IT manager" },
  { username: "business_dev", label: "Business development" },
  { username: "coo", label: "Chief Operating Officer" },
  { username: "hr", label: "HR" },
] as const;

/** Which card to pick on the sign-in screen for this username. */
export const signInCardFor = (username: string) => SIGN_IN_ROLES.find((r) => r.username === username)?.label ?? "Someone else";
