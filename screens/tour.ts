import { useEffect, useState } from "react";

/**
 * Tiny shared store that coordinates the 2-phase app tour.
 *
 *  phase "main"    → Home highlights + bottom tab bar
 *  phase "profile" → Profile page cards
 *  phase "idle"    → no tour running (every CopilotStep is inactive)
 *
 * While phase is "idle" the tour code does nothing, so the normal app flow
 * is untouched.
 */
export type TourPhase = "idle" | "main" | "profile";

type Listener = () => void;

const listeners = new Set<Listener>();

export const tourStore = {
  phase: "idle" as TourPhase,
  /** set to true only when the user taps "Finish" on the last step */
  finished: false,
  /** profile phase is waiting for ProfileScreen to start it */
  pendingProfile: false,
  /** name of the tab currently focused (kept in sync by the custom tab bar) */
  currentTab: "" as string,

  setPhase(p: TourPhase) {
    tourStore.phase = p;
    listeners.forEach((l) => l());
  },
  begin() {
    tourStore.finished = false;
    tourStore.pendingProfile = false;
    tourStore.setPhase("main");
  },
  reset() {
    tourStore.finished = false;
    tourStore.pendingProfile = false;
    tourStore.setPhase("idle");
  },
  requestProfile() {
    tourStore.pendingProfile = true;
    tourStore.setPhase("profile");
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

export function useTourPhase(): TourPhase {
  const [phase, setPhase] = useState<TourPhase>(tourStore.phase);
  useEffect(() => {
    setPhase(tourStore.phase);
    return tourStore.subscribe(() => setPhase(tourStore.phase));
  }, []);
  return phase;
}

/* ───────────── Texts shown in the tour ───────────── */

export const TAB_TOUR_TEXT: Record<string, string> = {
  Home: "Home – your overview and quick stats at a glance.",
  Applications: "My Jobs – see every job you have posted and its status.",
  CreateJob: "Tap + to post a new job and request security staff.",
  AcceptedJobs: "Accepted Jobs – open your shifts, sign in and sign out here.",
  StaffShifts:
    "Available Jobs – new jobs appear here. Accept the ones you want.",
  Messages: "Support & Chat – message the team and get support.",
  Profile: "Profile – complete your profile, documents, forms and settings.",
};

export const PROFILE_CARD_TOUR_TEXT: Record<string, string> = {
  "Personal Information":
    "Step 1: Fill in your personal details and save to start activating your profile.",
  Documents:
    "Step 2: Upload your ID and licence documents. Staff need 100 points.",
  "Verification Forms":
    "Step 3: Complete and sign your TFN, Super and Onboarding forms.",
  "My Rates": "Set your rates here once your documents are uploaded.",
  "Staff Management": "Add and manage your guards and their documents.",
  Support: "Need help? Send a request to our support team.",
  "How to Use": "Open the full guide any time to see every step again.",
};
