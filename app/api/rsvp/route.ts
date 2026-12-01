import { NextResponse, after } from "next/server";
import { validateRsvp } from "@/lib/rsvp/validate";
import { ATTENDEE_TYPES, HEARD_FROM, labelFor } from "@/lib/rsvp/event";
import { markEmailed, saveRsvp, sendViaSheetsGmail } from "@/lib/rsvp/sheets";
import { rsvpEmail } from "@/lib/rsvp/email";
import { sendEmail } from "@/lib/mailer";
import { getClientIp, hashIp, looksLikeBot } from "@/lib/validate";
import { createHash } from "node:crypto";

export const dynamic = "force-dynamic";

const REPLY_TO = process.env.RSVP_REPLY_TO ?? "amplify850@gmail.com";

function ipHashFor(request: Request) {
  const ip = getClientIp(request.headers);
  try {
    return hashIp(ip);
  } catch {
    // IP_HASH_SALT missing: still never store a raw IP.
    return createHash("sha256").update(`rsvp:${ip}`).digest("hex");
  }
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Bad request." }, { status: 400 });
  }

  // Honeypot + minimum time-on-form (shared with the newsletter form).
  // Bots get a convincing fake success and nothing is stored.
  if (looksLikeBot({ honeypot: body.website, renderedAt: body.renderedAt })) {
    return NextResponse.json({ ok: true, code: "FSU-THANKS", status: "Confirmed", guests: 1, name: "there" });
  }

  const v = validateRsvp(body);
  if (!v.ok) {
    return NextResponse.json({ ok: false, message: "Please fix the highlighted fields.", fields: v.errors }, { status: 422 });
  }
  const d = v.data;

  try {
    const saved = await saveRsvp(
      {
        ...d,
        attendeeType: labelFor(ATTENDEE_TYPES, d.attendeeType),
        heardFrom: labelFor(HEARD_FROM, d.heardFrom),
      },
      ipHashFor(request),
    );

    if (!saved.ok) {
      if (saved.error === "duplicate") {
        return NextResponse.json(
          {
            ok: false,
            duplicate: true,
            message:
              "You're already on the list with this email. Check your inbox (or spam) for your confirmation. Need to change something? Reply to that email.",
          },
          { status: 409 },
        );
      }
      if (saved.error === "rate_limited") {
        return NextResponse.json(
          { ok: false, message: "Too many tries from this network. Please wait 10 minutes and try again." },
          { status: 429 },
        );
      }
      throw new Error(`Sheets error: ${saved.error}`);
    }

    const siteUrl = process.env.SITE_URL ?? new URL(request.url).origin;
    const mail = rsvpEmail({ name: d.fullName, code: saved.code, guests: d.guests, status: saved.status, siteUrl });
    let emailSent = false;
    let emailedVia = "Failed";
    try {
      await sendEmail({
        to: d.email,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        replyTo: REPLY_TO,
        attachments: [{ filename: "fsu-film-festival.ics", content: Buffer.from(mail.ics).toString("base64") }],
      });
      emailSent = true;
      emailedVia = "Yes";
    } catch (e) {
      console.error("rsvp: primary email failed, falling back to Gmail via Apps Script", e);
      try {
        const r = await sendViaSheetsGmail({ to: d.email, ...mail });
        emailSent = r.ok;
        if (r.ok) emailedVia = "Yes (Gmail)";
        if (!r.ok) console.error("rsvp: Gmail fallback failed", r.error);
      } catch (e2) {
        console.error("rsvp: Gmail fallback threw", e2);
      }
    }

    const code = saved.code;
    after(() => markEmailed(code, emailedVia).catch((e) => console.error("rsvp: markEmailed failed", e)));

    return NextResponse.json({
      ok: true,
      code: saved.code,
      status: saved.status,
      guests: d.guests,
      name: d.fullName,
      emailSent,
    });
  } catch (e) {
    console.error("rsvp: unhandled error", e);
    return NextResponse.json(
      { ok: false, message: "Something went wrong on our end. Please try again in a moment." },
      { status: 500 },
    );
  }
}
