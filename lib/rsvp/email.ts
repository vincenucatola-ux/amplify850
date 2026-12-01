import { FESTIVAL, buildIcs, googleCalendarUrl } from "./event";

const h = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function rsvpEmail(o: { name: string; code: string; guests: number; status: "Confirmed" | "Waitlist" | "Maybe"; siteUrl: string }) {
  const first = o.name.split(/\s+/)[0];
  const headline =
    o.status === "Waitlist" ? "You're on the waitlist" : o.status === "Maybe" ? "Thanks for letting us know" : "You're going!";
  const lead =
    o.status === "Waitlist"
      ? "We've reached capacity, so you're on the waitlist. We'll email you if a spot opens up."
      : o.status === "Maybe"
        ? "We've saved your spot as a maybe. Hope you can make it. Admission is free."
        : `Your RSVP for ${o.guests} ${o.guests === 1 ? "person" : "people"} is confirmed. Admission is free.`;
  const greeting = `${headline.replace(/!$/, "")}, ${first}${o.status === "Confirmed" ? "!" : "."}`;
  const subject =
    o.status === "Waitlist"
      ? `Waitlist: ${FESTIVAL.name} (${o.code})`
      : o.status === "Maybe"
        ? `Maybe: ${FESTIVAL.name} (${o.code})`
        : `You're going: ${FESTIVAL.name}, ${FESTIVAL.shortDate} (${o.code})`;

  const html = `<!doctype html><html><body style="margin:0;background:#f9f6ef;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#2b1518">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="background:#481f25;padding:32px 28px;color:#f9f6ef">
<p style="margin:0 0 6px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#cbb06c">${h(FESTIVAL.host)} with ${h(FESTIVAL.partner)}</p>
<h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:32px;line-height:1.1">${h(FESTIVAL.name)}</h1>
</td></tr>
<tr><td style="padding:26px 28px">
<p style="margin:0 0 6px;font-size:22px;font-weight:700">${h(greeting)}</p>
<p style="margin:0 0 20px;font-size:16px;line-height:1.5;color:#4a3a3c">${h(lead)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px;background:#f2f2f7;border-radius:14px;width:100%"><tr><td style="padding:14px 18px">
<span style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#636366">Confirmation code</span><br>
<span style="font-size:26px;font-weight:700;letter-spacing:3px;font-family:'SF Mono',Menlo,'Courier New',monospace">${h(o.code)}</span>
</td></tr></table>
<p style="margin:0 0 4px;font-size:16px"><strong>${h(FESTIVAL.dateLabel)}</strong></p>
<p style="margin:0 0 14px;font-size:16px;color:#4a3a3c">${h(FESTIVAL.timeLabel)}</p>
<p style="margin:0 0 22px;font-size:16px;color:#4a3a3c">${h(FESTIVAL.venue)}<br>${h(FESTIVAL.address)}<br><a href="${FESTIVAL.mapsUrl}" style="color:#481f25">Get directions</a></p>
<p style="margin:0 0 22px"><a href="${googleCalendarUrl()}" style="display:inline-block;background:#481f25;color:#ffffff;padding:12px 22px;border-radius:999px;font-weight:600;text-decoration:none">Add to Google Calendar</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#636366">The attached .ics file adds the event to Apple Calendar or Outlook. Questions? Just reply to this email.<br><a href="${h(o.siteUrl)}" style="color:#636366">${h(o.siteUrl.replace(/^https?:\/\//, ""))}</a></p>
</td></tr></table></td></tr></table></body></html>`;

  const text = `${greeting}\n\n${lead}\n\nConfirmation code: ${o.code}\n\n${FESTIVAL.name}\n${FESTIVAL.dateLabel}, ${FESTIVAL.timeLabel}\n${FESTIVAL.venue}, ${FESTIVAL.address}\n\nHosted by ${FESTIVAL.host} with ${FESTIVAL.partner}. Questions? Reply to this email.\n${o.siteUrl}`;

  return { subject, html, text, ics: buildIcs(o.code) };
}
