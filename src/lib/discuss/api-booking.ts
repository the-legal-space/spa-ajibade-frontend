import { API_BASE_URL, FIRM_PHONE } from "@/lib/env";
import { ApiErrorBody, BookableLawyer, BookingReceipt, BookingSlots } from "@/lib/api/schemas";
import { z } from "zod";

/**
 * Browser-side calls for the Discuss a Mandate booking (A13). They go straight from the visitor's browser
 * to the API, like the other forms, so its per-visitor rate limit (5 bookings per 10 minutes) applies to
 * each visitor rather than to this site's server.
 */

/** yyyy-mm-dd of an instant in Lagos time. */
export function lagosDay(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

/** "10:30" in Lagos time. */
export function lagosTime(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export async function fetchLawyers(signal?: AbortSignal) {
  const res = await fetch(`${API_BASE_URL}/bookings/lawyers`, { signal, cache: "no-store", headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`lawyers ${res.status}`);
  return z.object({ data: z.array(BookableLawyer) }).parse(await res.json()).data;
}

/** Free slots between two Lagos days (inclusive). The API takes at most 31 days per request. */
export async function fetchSlots(lawyer: string, from: string, to: string, signal?: AbortSignal) {
  const qs = new URLSearchParams({ lawyer, from, to });
  const res = await fetch(`${API_BASE_URL}/bookings/slots?${qs}`, { signal, cache: "no-store", headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`slots ${res.status}`);
  return z.object({ data: BookingSlots }).parse(await res.json()).data;
}

export type BookingResult =
  | { ok: true; reference: string; confirmationMessage: string | null }
  | { ok: false; kind: "conflict" | "rate_limited" | "validation" | "network" | "server"; message: string };

export async function postBooking(body: Record<string, unknown>): Promise<BookingResult> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, kind: "network", message: "We couldn't reach the firm's server. Check your connection and try again." };
  }
  const json = await res.json().catch(() => null);
  if (res.ok) {
    const receipt = BookingReceipt.safeParse(json?.data);
    return { ok: true, reference: receipt.success ? receipt.data.reference : "", confirmationMessage: receipt.success ? (receipt.data.confirmationMessage ?? null) : null };
  }
  if (res.status === 409) {
    return { ok: false, kind: "conflict", message: "Someone has just booked that time. Please pick another slot." };
  }
  if (res.status === 429) {
    return { ok: false, kind: "rate_limited", message: `You've sent several requests in a short time. Please try again in a few minutes, or call the firm on ${FIRM_PHONE}.` };
  }
  const parsed = ApiErrorBody.safeParse(json);
  if (res.status === 400 && parsed.success) {
    const detail = parsed.data.error.details?.[0];
    return {
      ok: false,
      kind: "validation",
      message: detail ? `Please check your details: ${detail.message}` : parsed.data.error.message || "Please check your details and try again.",
    };
  }
  return { ok: false, kind: "server", message: `Something went wrong on our side. Please try again, or call the firm on ${FIRM_PHONE}.` };
}
