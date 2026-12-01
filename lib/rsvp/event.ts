// Single source of truth for the film festival RSVP (sheet, emails, .ics).
export const FESTIVAL = {
  name: "FSU Film Festival",
  host: "Amplify 850",
  partner: "Aquila",
  dateLabel: "Saturday, December 5, 2026",
  shortDate: "Sat, Dec 5",
  timeLabel: "12:00 – 3:00 PM",
  // America/New_York is EST (UTC−5) on this date.
  startUtc: "20261205T170000Z",
  endUtc: "20261205T200000Z",
  venue: "Challenger Learning Center",
  address: "200 S Duval St, Tallahassee, FL 32301",
  mapsUrl:
    "https://maps.apple.com/?q=Challenger+Learning+Center&address=200+S+Duval+St,+Tallahassee,+FL+32301",
  blurb:
    "Free admission. An afternoon of student films on the big screen, including high school submissions from across Leon County.",
  /** Optional cover image in /public (e.g. "/film-festival-cover.jpg"). Leave empty for the gradient. */
  coverImage: "",
} as const;

export const ATTENDEE_TYPES = [
  ["high_school_student", "High school student"],
  ["parent_guardian", "Parent or guardian"],
  ["fsu_student", "FSU student"],
  ["other_college_student", "Other college student"],
  ["community_member", "Community member"],
  ["filmmaker", "Filmmaker with a submission"],
] as const;

export const HEARD_FROM = [
  ["lcs_email", "LCS email"],
  ["flyer", "Flyer"],
  ["teacher", "Teacher"],
  ["social_media", "Social media"],
  ["friend", "Friend"],
  ["other", "Other"],
] as const;

export const labelFor = (list: readonly (readonly [string, string])[], v: string) =>
  list.find(([k]) => k === v)?.[1] ?? v;

export function googleCalendarUrl() {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: FESTIVAL.name,
    dates: `${FESTIVAL.startUtc}/${FESTIVAL.endUtc}`,
    details: `Hosted by ${FESTIVAL.host} with ${FESTIVAL.partner}. ${FESTIVAL.blurb}`,
    location: `${FESTIVAL.venue}, ${FESTIVAL.address}`,
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

export function buildIcs(code?: string) {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n");
  const desc =
    `Hosted by ${FESTIVAL.host} with ${FESTIVAL.partner}. ${FESTIVAL.blurb}` +
    (code ? `\nConfirmation code: ${code}` : "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Amplify 850//FSU Film Festival//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    "UID:fsu-film-festival-2026-12-05@amplify850.org",
    "DTSTAMP:20261201T000000Z",
    `DTSTART:${FESTIVAL.startUtc}`,
    `DTEND:${FESTIVAL.endUtc}`,
    `SUMMARY:${esc(FESTIVAL.name)}`,
    `LOCATION:${esc(`${FESTIVAL.venue}, ${FESTIVAL.address}`)}`,
    `DESCRIPTION:${esc(desc)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(FESTIVAL.name)} starts in 2 hours`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
