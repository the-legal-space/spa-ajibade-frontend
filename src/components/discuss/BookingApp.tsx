"use client";

import { useState } from "react";
import DiscussProgress from "./DiscussProgress";
import StepUserInfo from "./StepUserInfo";
import StepLawyerSelect from "./StepLawyerSelect";
import StepSlotSelect, { type MeetingMode } from "./StepSlotSelect";
import { CONSENT_TEXT_VERSION } from "@/lib/env";
import { postBooking } from "@/lib/discuss/api-booking";
import { Honeypot } from "@/components/forms/fields";
import { useTurnstile } from "@/components/forms/turnstile";
import { EMPTY_USER_INFO, type UserInfo } from "@/lib/discuss/staff";
import type { BookableLawyer, MandateText } from "@/lib/api/schemas";

/**
 * Discuss a Mandate, booked in the CMS (A13): Your Info, Select Staff (the bookable lawyers), Book Time
 * (free slots), then one `POST /bookings` with the enquiry form's captcha, consent and honeypot. A 409
 * means the time was just taken: the slots reload and the visitor picks again.
 */
export default function BookingApp({
  lawyers,
  preselectedLawyerId,
  text,
}: {
  lawyers: BookableLawyer[];
  preselectedLawyerId?: string;
  /** The firm's labels and confirmation text (A3 `systemPages.mandate`), or null for the site's own. */
  text?: MandateText | null;
}) {
  const [currentStep, setCurrentStep] = useState(1);
  const [userInfo, setUserInfo] = useState<UserInfo>(EMPTY_USER_INFO);
  const [lawyer, setLawyer] = useState<BookableLawyer | null>(() => lawyers.find((l) => l.id === preselectedLawyerId) ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ reference: string; message: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [website, setWebsite] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const turnstile = useTurnstile();

  const handleConfirm = async (slot: { start: string }, mode: MeetingMode) => {
    if (!lawyer) return;
    if (!turnstile.ready) {
      setError("Please complete the security check.");
      return;
    }
    setSubmitting(true);
    setError(null);

    const body: Record<string, unknown> = {
      fullName: `${userInfo.firstName} ${userInfo.lastName}`.trim(),
      email: userInfo.email,
      summary: userInfo.message.trim() || "No specific description provided.",
      lawyer: lawyer.id,
      startsAt: slot.start,
      mode,
      sourcePath: sourcePath(),
      consent: true,
      consentTextVersion: CONSENT_TEXT_VERSION,
      turnstileToken: turnstile.token,
      website,
    };
    if (userInfo.phone) body.phone = userInfo.phone;

    const result = await postBooking(body);
    setSubmitting(false);
    if (result.ok) {
      setDone({ reference: result.reference, message: result.confirmationMessage });
      return;
    }
    turnstile.reset();
    setError(result.message);
    if (result.kind === "conflict") setRefreshKey((k) => k + 1);
  };

  const reset = () => {
    setCurrentStep(1);
    setUserInfo(EMPTY_USER_INFO);
    setLawyer(null);
    setDone(null);
    setError(null);
    setWebsite("");
  };

  const labels = text?.fieldLabels;

  return (
    <main className="booking-main">
      {done ? (
        <section className="booking-success" id="booking-success">
          <div className="success-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h3>{text?.confirmationTitle || "Request received"}</h3>
          <p id="success-message">
            {done.message ||
              text?.confirmationText ||
              `Your request to meet with ${lawyer?.person.displayName ?? "the firm"} has been sent. A confirmation email is on its way to you.`}
          </p>
          {done.reference ? (
            <p className="success-reference">
              Reference: <strong>{done.reference}</strong>
            </p>
          ) : null}
          <button className="success-reset" onClick={reset}>
            Make another booking
          </button>
        </section>
      ) : (
        <>
          <DiscussProgress currentStep={currentStep} labels={text?.stepNames} />

          {error ? (
            <p className="booking-error" role="alert">
              {error}
            </p>
          ) : null}

          {currentStep === 1 ? (
            <StepUserInfo
              initial={userInfo}
              labels={{ email: labels?.email, phone: labels?.phone, summary: labels?.summary, consent: text?.consentText }}
              onNext={(info) => {
                setUserInfo(info);
                setCurrentStep(2);
              }}
            />
          ) : null}

          {currentStep === 2 ? (
            <StepLawyerSelect
              lawyers={lawyers}
              initialSelected={lawyer}
              onBack={() => setCurrentStep(1)}
              onNext={(next) => {
                setLawyer(next);
                setError(null);
                setCurrentStep(3);
              }}
            />
          ) : null}

          <Honeypot value={website} onChange={setWebsite} />

          {currentStep === 3 && lawyer ? (
            <StepSlotSelect
              lawyer={lawyer}
              onBack={() => setCurrentStep(2)}
              onConfirm={handleConfirm}
              submitting={submitting}
              refreshKey={refreshKey}
            />
          ) : null}
          {currentStep === 3 ? turnstile.widget : null}
        </>
      )}
    </main>
  );
}

/** The page the visitor came from on this site (where they pressed "Discuss a Mandate"), else this page. */
function sourcePath() {
  try {
    const ref = document.referrer ? new URL(document.referrer) : null;
    if (ref && ref.origin === window.location.origin && ref.pathname !== window.location.pathname) return ref.pathname;
  } catch {
    /* an unreadable referrer: fall through */
  }
  return window.location.pathname;
}
