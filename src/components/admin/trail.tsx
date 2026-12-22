"use client";

// The top bar's trail ("More pages › Responsible Business › Lagos Food Bank…"). A screen inside a section, such as
// one activity or one post, names itself here; the section before it becomes the way back.

import { createContext, useContext, useEffect, useState } from "react";

type Step = { title: string | null; back: string | null };
type Trail = Step & { set: (step: Step) => void };

const NONE: Step = { title: null, back: null };
const TrailContext = createContext<Trail>({ ...NONE, set: () => {} });

export function TrailProvider({ children }: { children: React.ReactNode }) {
  const [step, set] = useState<Step>(NONE);
  return <TrailContext.Provider value={{ ...step, set }}>{children}</TrailContext.Provider>;
}

/**
 * The trail's last step while this screen is open. `back` is where the step before it goes, when that isn't the
 * section's first screen (one activity goes back to the Activities list, not the landing page).
 */
export function useTrailTitle(title: string | null | undefined, back?: string) {
  const { set } = useContext(TrailContext);
  useEffect(() => {
    set({ title: title?.trim() || null, back: back ?? null });
    return () => set(NONE);
  }, [title, back, set]);
}

export function useTrail(): Step {
  const { title, back } = useContext(TrailContext);
  return { title, back };
}
