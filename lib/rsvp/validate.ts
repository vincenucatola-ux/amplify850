// Shared (client + server) RSVP validation. No Node imports.
import { ATTENDEE_TYPES, HEARD_FROM } from "./event";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type RsvpPayload = {
  response: "going" | "maybe";
  fullName: string;
  email: string;
  guests: number;
  attendeeType: string;
  school: string;
  heardFrom: string;
  isMinor: "yes" | "no" | "";
  guardianEmail: string;
  accessibilityNeeds: string;
  photoConsent: boolean;
  marketingOptIn: boolean;
};

export type Clean = Omit<RsvpPayload, "isMinor"> & { isMinor: boolean };

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const has = (list: readonly (readonly [string, string])[], v: string) => list.some(([k]) => k === v);

export function validateRsvp(input: Record<string, unknown>):
  | { ok: true; data: Clean }
  | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const fullName = str(input.fullName, 120);
  const email = str(input.email, 254);
  const guests = Number(input.guests);
  const attendeeType = str(input.attendeeType, 40);
  const heardFrom = str(input.heardFrom, 40);
  const isMinor = input.isMinor;
  const guardianEmail = str(input.guardianEmail, 254);
  const response = input.response === "maybe" ? "maybe" : "going";

  if (fullName.length < 2) errors.fullName = "Enter your full name.";
  if (!email) errors.email = "Enter your email.";
  else if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email, like name@example.com.";
  if (!Number.isInteger(guests) || guests < 1 || guests > 10) errors.guests = "Choose 1 to 10 people.";
  if (!has(ATTENDEE_TYPES, attendeeType)) errors.attendeeType = "Choose what describes you.";
  if (!has(HEARD_FROM, heardFrom)) errors.heardFrom = "Tell us how you heard about us.";
  if (isMinor !== "yes" && isMinor !== "no") errors.isMinor = "Answer yes or no.";
  if (isMinor === "yes") {
    if (!guardianEmail) errors.guardianEmail = "Enter a parent or guardian email.";
    else if (!EMAIL_RE.test(guardianEmail)) errors.guardianEmail = "Enter a valid parent or guardian email.";
    else if (guardianEmail.toLowerCase() === email.toLowerCase())
      errors.guardianEmail = "Use your parent or guardian's own email.";
  }
  if (Object.keys(errors).length) return { ok: false, errors };

  const minor = isMinor === "yes";
  return {
    ok: true,
    data: {
      response,
      fullName,
      email,
      guests,
      attendeeType,
      school: str(input.school, 160),
      heardFrom,
      isMinor: minor,
      guardianEmail: minor ? guardianEmail : "",
      accessibilityNeeds: typeof input.accessibilityNeeds === "string" ? input.accessibilityNeeds.trim().slice(0, 500) : "",
      photoConsent: input.photoConsent === true,
      marketingOptIn: minor ? false : input.marketingOptIn === true, // never market to minors
    },
  };
}
