"use client";

import { useEffect, useState } from "react";
import type { BookableLawyer } from "@/lib/api/schemas";
import { fetchLawyers } from "@/lib/discuss/api-booking";
import { getInitials } from "@/lib/discuss/staff";

/**
 * "Select Staff" with the CMS's bookable lawyers (A13). The page renders with the list it had; the browser
 * refreshes it on arrival, because a lawyer taken off the list should disappear at once.
 */
export default function StepLawyerSelect({
  lawyers: initialLawyers,
  initialSelected,
  onBack,
  onNext,
}: {
  lawyers: BookableLawyer[];
  initialSelected: BookableLawyer | null;
  onBack: () => void;
  onNext: (lawyer: BookableLawyer) => void;
}) {
  const [lawyers, setLawyers] = useState(initialLawyers);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelected?.id ?? null);

  useEffect(() => {
    const controller = new AbortController();
    fetchLawyers(controller.signal)
      .then((fresh) => {
        if (fresh.length > 0) setLawyers(fresh);
      })
      .catch(() => {
        /* keep the list the page was rendered with */
      });
    return () => controller.abort();
  }, []);

  const selected = lawyers.find((l) => l.id === selectedId) ?? null;

  return (
    <section className="step-panel active" id="step-2" aria-labelledby="step2-title">
      <div className="step-header-row">
        <button className="btn-back" onClick={onBack} aria-label="Go back to user information">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
          Back
        </button>
      </div>

      <h2 className="step-heading" id="step2-title">
        Choose the expert best suited to your needs.
      </h2>
      <p className="step-sub">Select a team member to see their availability.</p>

      <div className="staff-grid" id="staff-grid" role="radiogroup" aria-label="Staff selection" aria-required="true">
        {lawyers.map((lawyer) => {
          const { person } = lawyer;
          const isSelected = selectedId === lawyer.id;
          const areas = person.practiceAreas.map((a) => a.title);
          return (
            <div
              key={lawyer.id}
              role="radio"
              tabIndex={0}
              aria-checked={isSelected}
              aria-label={`Select ${person.displayName}${areas.length ? ` – ${areas.join(", ")}` : ""}`}
              className={`staff-card${isSelected ? " selected" : ""}`}
              onClick={() => setSelectedId(lawyer.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedId(lawyer.id);
                }
              }}
            >
              <div className="staff-card-avatar" aria-hidden="true">
                {person.photo?.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a 44px avatar from the CMS
                  <img src={person.photo.url} alt="" loading="lazy" />
                ) : (
                  getInitials(person.displayName)
                )}
              </div>
              <div className="staff-card-name">{person.displayName}</div>
              <div className="staff-card-role">
                {person.roleLabel}
                {lawyer.office ? ` · ${lawyer.office.name}` : ""}
              </div>
              <div className="staff-card-depts">
                {areas.map((dept) => (
                  <span className="staff-card-dept" key={dept}>
                    {dept}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="form-actions">
        <button className="btn-primary" id="step2-next" disabled={!selected} onClick={() => selected && onNext(selected)}>
          Continue
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </section>
  );
}
