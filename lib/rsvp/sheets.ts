/**
 * Talks to the Google Apps Script web app bound to the RSVP Google Sheet
 * (see google/rsvp-apps-script.gs). The shared secret travels in the POST
 * body, never in a URL, and never reaches the browser.
 */
async function call<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const url = process.env.RSVP_SHEETS_URL;
  const secret = process.env.RSVP_SHEETS_SECRET;
  if (!url || !secret) throw new Error("RSVP_SHEETS_URL / RSVP_SHEETS_SECRET are not set.");
  const res = await fetch(url, {
    method: "POST",
    // text/plain keeps Apps Script happy; it parses e.postData.contents itself.
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ secret, action, ...payload }),
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let data: T & { ok?: boolean; error?: string };
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Sheets script returned non-JSON (${res.status}): ${text.slice(0, 200)}`);
  }
  if (data.ok === false && data.error === "unauthorized") throw new Error("Sheets script rejected the shared secret.");
  return data;
}

export function capacity() {
  const n = parseInt(process.env.EVENT_CAPACITY ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : 150;
}

export type SheetRsvpResult =
  | { ok: true; code: string; status: "Confirmed" | "Waitlist" | "Maybe" }
  | { ok: false; error: "duplicate" | "rate_limited" | string };

export function saveRsvp(row: Record<string, unknown>, ipHash: string) {
  return call<SheetRsvpResult>("rsvp", { row, ipHash, capacity: capacity() });
}

export function sheetStatus() {
  return call<{ ok: boolean; waitlist: boolean }>("status", { capacity: capacity() });
}

/** Fallback sender: Gmail (MailApp) from the account that owns the script. */
export function sendViaSheetsGmail(mail: { to: string; subject: string; html: string; text: string; ics: string }) {
  return call<{ ok: boolean; error?: string }>("email", mail);
}

/** Records how the confirmation email went out, in the Sheet's "Email sent" column. */
export function markEmailed(code: string, how: string) {
  return call<{ ok: boolean }>("markEmailed", { code, how });
}
