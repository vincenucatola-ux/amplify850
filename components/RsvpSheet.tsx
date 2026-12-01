"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import s from "./RsvpSheet.module.css";
import { ATTENDEE_TYPES, FESTIVAL, HEARD_FROM, googleCalendarUrl } from "@/lib/rsvp/event";
import { validateRsvp } from "@/lib/rsvp/validate";

type Step = "invite" | "form" | "done";
type Response = "going" | "maybe";
type Result = { code: string; status: "Confirmed" | "Waitlist" | "Maybe"; guests: number; name: string; emailSent?: boolean };

const FIELD_ORDER = ["fullName", "email", "guests", "attendeeType", "heardFrom", "isMinor", "guardianEmail"];

/**
 * The RSVP button + Apple-Invites-style sheet. Drop <RsvpButton /> anywhere.
 * `autoOpen` opens the sheet on load (used by /rsvp and the QR code).
 */
export default function RsvpButton({
  label = "RSVP",
  className = "",
  variant = "primary",
  autoOpen = false,
}: {
  label?: string;
  className?: string;
  variant?: "primary" | "outline";
  autoOpen?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  const show = useCallback(() => {
    const d = dialogRef.current;
    if (!d || d.open) return;
    d.showModal();
    setOpen(true);
    document.documentElement.style.overflow = "hidden";
  }, []);

  const close = useCallback(() => dialogRef.current?.close(), []);

  useEffect(() => {
    if (autoOpen) show();
  }, [autoOpen, show]);

  const base =
    "inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full font-semibold text-[0.95rem] tracking-wide transition-transform hover:-translate-y-0.5 cursor-pointer";
  const styles =
    variant === "primary"
      ? "bg-maroon text-cream hover:bg-maroon-light"
      : "bg-transparent text-maroon border-[1.5px] border-maroon hover:bg-maroon hover:text-cream";

  return (
    <>
      <button type="button" onClick={show} className={`${base} ${styles} ${className}`} aria-haspopup="dialog">
        {label}
      </button>
      <dialog
        ref={dialogRef}
        className={s.dialog}
        aria-labelledby="rsvp-sheet-title"
        onClose={() => {
          setOpen(false);
          document.documentElement.style.overflow = "";
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) close(); // tap on the dimmed backdrop
        }}
      >
        {open && <Sheet onClose={close} />}
      </dialog>
    </>
  );
}

function Sheet({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>("invite");
  const [response, setResponse] = useState<Response>("going");
  const [waitlist, setWaitlist] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/rsvp/status")
      .then((r) => r.json())
      .then((j) => setWaitlist(!!j.waitlist))
      .catch(() => {});
  }, []);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
    const target = bodyRef.current?.querySelector<HTMLElement>("[data-autofocus]");
    target?.focus();
  }, [step]);

  return (
    <div className={s.sheet}>
      <div className={s.grabber} aria-hidden="true" />
      <button type="button" className={s.closeBtn} onClick={onClose} aria-label="Close RSVP">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </button>
      <div ref={bodyRef} className={s.body}>
        {step === "invite" && (
          <Invite
            waitlist={waitlist}
            onPick={(r) => {
              setResponse(r);
              setStep("form");
            }}
          />
        )}
        {step === "form" && (
          <RsvpForm
            response={response}
            setResponse={setResponse}
            waitlist={waitlist}
            onBack={() => setStep("invite")}
            onDone={(r) => {
              setResult(r);
              setStep("done");
            }}
          />
        )}
        {step === "done" && result && <Done result={result} onClose={onClose} />}
      </div>
    </div>
  );
}

function Cover({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`${s.cover} ${compact ? s.coverCompact : ""}`}
      style={FESTIVAL.coverImage ? { backgroundImage: `linear-gradient(to top, rgba(43,21,24,.92), rgba(43,21,24,.25)), url(${FESTIVAL.coverImage})` } : undefined}
    >
      <div className={s.perf} aria-hidden="true" />
      <p className={s.eyebrow}>You&apos;re invited</p>
      <h2 id="rsvp-sheet-title" className={s.title}>
        {FESTIVAL.name}
      </h2>
      <p className={s.hostLine}>
        Hosted by {FESTIVAL.host} with {FESTIVAL.partner}
      </p>
    </div>
  );
}

function Invite({ waitlist, onPick }: { waitlist: boolean; onPick: (r: Response) => void }) {
  return (
    <>
      <Cover />
      <div className={s.pad}>
        <ul className={s.details}>
          <li>
            <span className={s.icon} aria-hidden="true">
              <svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
            </span>
            <div>
              <strong>{FESTIVAL.dateLabel}</strong>
              <span>{FESTIVAL.timeLabel}</span>
            </div>
          </li>
          <li>
            <span className={s.icon} aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
            </span>
            <div>
              <strong>{FESTIVAL.venue}</strong>
              <a href={FESTIVAL.mapsUrl} target="_blank" rel="noopener noreferrer">
                {FESTIVAL.address}
                <span className="sr-only"> (opens map in new tab)</span>
              </a>
            </div>
          </li>
          <li>
            <span className={s.icon} aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M3 8.5V6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v2.5a2.5 2.5 0 0 0 0 5V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2.5a2.5 2.5 0 0 0 0-5z" /></svg>
            </span>
            <div>
              <strong>Free admission</strong>
              <span>Student films, including high school submissions</span>
            </div>
          </li>
        </ul>

        <p className={s.blurb}>{FESTIVAL.blurb}</p>

        {waitlist && (
          <p className={s.notice} role="status">
            We&apos;ve reached capacity. RSVP to join the waitlist, and we&apos;ll email you if a spot opens up.
          </p>
        )}

        <div className={s.choiceRow} role="group" aria-label="Your response">
          <button type="button" className={s.choiceGoing} onClick={() => onPick("going")} data-autofocus>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M7.5 12.5l3 3 6-6.5" /></svg>
            {waitlist ? "Join waitlist" : "Going"}
          </button>
          <button type="button" className={s.choiceMaybe} onClick={() => onPick("maybe")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M9.5 9.3a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 3.7M12 17.2v.1" /></svg>
            Maybe
          </button>
        </div>
      </div>
    </>
  );
}

function RsvpForm({
  response,
  setResponse,
  waitlist,
  onBack,
  onDone,
}: {
  response: Response;
  setResponse: (r: Response) => void;
  waitlist: boolean;
  onBack: () => void;
  onDone: (r: Result) => void;
}) {
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;
  const formRef = useRef<HTMLFormElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const [renderedAt] = useState(() => Date.now());
  const [guests, setGuests] = useState(1);
  const [minor, setMinor] = useState<"yes" | "no" | "">("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const focusFirst = (errs: Record<string, string>) => {
    const k = FIELD_ORDER.find((f) => errs[f]);
    if (k) formRef.current?.querySelector<HTMLElement>(`[name="${k}"]`)?.focus();
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const data = {
      response,
      fullName: String(fd.get("fullName") ?? ""),
      email: String(fd.get("email") ?? ""),
      guests,
      attendeeType: String(fd.get("attendeeType") ?? ""),
      school: String(fd.get("school") ?? ""),
      heardFrom: String(fd.get("heardFrom") ?? ""),
      isMinor: minor,
      guardianEmail: String(fd.get("guardianEmail") ?? ""),
      accessibilityNeeds: String(fd.get("accessibilityNeeds") ?? ""),
      photoConsent: fd.get("photoConsent") === "on",
      marketingOptIn: fd.get("marketingOptIn") === "on",
      website: String(fd.get("website") ?? ""),
      renderedAt,
    };
    const v = validateRsvp(data);
    if (!v.ok) {
      setErrors(v.errors);
      setBanner(null);
      focusFirst(v.errors);
      return;
    }
    setErrors({});
    setBanner(null);
    setBusy(true);
    try {
      const res = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.ok) return onDone(j as Result);
      if (j.fields) {
        setErrors(j.fields);
        focusFirst(j.fields);
      }
      setBanner({ tone: j.duplicate ? "info" : "error", text: j.message ?? "Something went wrong. Please try again." });
      requestAnimationFrame(() => bannerRef.current?.focus());
    } catch {
      setBanner({ tone: "error", text: "We couldn't connect. Check your signal and try again." });
      requestAnimationFrame(() => bannerRef.current?.focus());
    } finally {
      setBusy(false);
    }
  }

  const desc = (k: string, hint?: string) => ({
    "aria-invalid": errors[k] ? (true as const) : undefined,
    "aria-describedby": [errors[k] ? id(`${k}-err`) : "", hint ? id(hint) : ""].filter(Boolean).join(" ") || undefined,
  });
  const err = (k: string) =>
    errors[k] ? (
      <p id={id(`${k}-err`)} className={s.err}>
        {errors[k]}
      </p>
    ) : null;

  return (
    <>
      <div className={s.formHeader}>
        <button type="button" className={s.back} onClick={onBack}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          Back
        </button>
      </div>
      <div className={s.pad}>
        <h2 id="rsvp-sheet-title" className={s.formTitle} tabIndex={-1} data-autofocus>
          {waitlist && response === "going" ? "Join the waitlist" : "RSVP"}
        </h2>
        <p className={s.formSub}>
          {FESTIVAL.name} · {FESTIVAL.shortDate}, {FESTIVAL.timeLabel}
        </p>

        <div className={s.segment} role="radiogroup" aria-label="Your response">
          {(["going", "maybe"] as const).map((r) => (
            <label key={r} className={s.segOpt}>
              <input type="radio" name="response" value={r} checked={response === r} onChange={() => setResponse(r)} />
              <span>{r === "going" ? "Going" : "Maybe"}</span>
            </label>
          ))}
        </div>

        <div ref={bannerRef} tabIndex={-1} className="outline-none" aria-live="assertive">
          {banner && (
            <p role={banner.tone === "error" ? "alert" : "status"} className={banner.tone === "error" ? s.bannerErr : s.bannerInfo}>
              {banner.text}
            </p>
          )}
        </div>

        <form
          ref={formRef}
          onSubmit={submit}
          noValidate
          onChange={(e) => {
            const n = (e.target as unknown as HTMLInputElement).name;
            if (errors[n]) setErrors((p) => { const q = { ...p }; delete q[n]; return q; });
          }}
        >
          <p className={s.groupLabel} id={id("you")}>About you</p>
          <div className={s.group} role="group" aria-labelledby={id("you")}>
            <div className={s.row}>
              <label htmlFor={id("fullName")}>Full name <Req /></label>
              <input id={id("fullName")} name="fullName" autoComplete="name" maxLength={120} required placeholder="First and last name" {...desc("fullName")} />
              {err("fullName")}
            </div>
            <div className={s.row}>
              <label htmlFor={id("email")}>Email <Req /></label>
              <input id={id("email")} name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} required placeholder="you@example.com" {...desc("email")} />
              {err("email")}
            </div>
            <div className={`${s.row} ${s.rowInline}`}>
              <span id={id("guests-label")} className={s.inlineLabel}>
                Guests, including you <Req />
              </span>
              <div className={s.stepper} role="group" aria-labelledby={id("guests-label")}>
                <button type="button" onClick={() => setGuests((g) => Math.max(1, g - 1))} disabled={guests <= 1} aria-label="One fewer guest">−</button>
                <output aria-live="polite" aria-label={`${guests} ${guests === 1 ? "person" : "people"}`}>{guests}</output>
                <button type="button" onClick={() => setGuests((g) => Math.min(10, g + 1))} disabled={guests >= 10} aria-label="One more guest">+</button>
              </div>
              <input type="hidden" name="guests" value={guests} />
            </div>
          </div>

          <div className={s.group}>
            <div className={s.row}>
              <label htmlFor={id("attendeeType")}>I am a <Req /></label>
              <select id={id("attendeeType")} name="attendeeType" defaultValue="" required {...desc("attendeeType")}>
                <option value="" disabled>Choose one</option>
                {ATTENDEE_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              {err("attendeeType")}
            </div>
            <div className={s.row}>
              <label htmlFor={id("school")}>School <Opt /></label>
              <input id={id("school")} name="school" autoComplete="organization" maxLength={160} placeholder="e.g. Leon High School, FSU" />
            </div>
            <div className={s.row}>
              <label htmlFor={id("heardFrom")}>How did you hear about us? <Req /></label>
              <select id={id("heardFrom")} name="heardFrom" defaultValue="" required {...desc("heardFrom")}>
                <option value="" disabled>Choose one</option>
                {HEARD_FROM.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              {err("heardFrom")}
            </div>
          </div>

          <div className={s.group}>
            <fieldset className={`${s.row} ${s.rowInline}`} aria-describedby={errors.isMinor ? id("isMinor-err") : undefined}>
              <legend className={s.inlineLabel}>Are you under 18? <Req /></legend>
              <div className={`${s.segment} ${s.segmentSmall}`}>
                {(["yes", "no"] as const).map((v) => (
                  <label key={v} className={s.segOpt}>
                    <input type="radio" name="isMinor" value={v} checked={minor === v} onChange={() => setMinor(v)} required />
                    <span>{v === "yes" ? "Yes" : "No"}</span>
                  </label>
                ))}
              </div>
              {err("isMinor")}
            </fieldset>
            {minor === "yes" && (
              <div className={s.row}>
                <label htmlFor={id("guardianEmail")}>Parent or guardian email <Req /></label>
                <input id={id("guardianEmail")} name="guardianEmail" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} maxLength={254} required placeholder="parent@example.com" {...desc("guardianEmail", "guardian-hint")} />
                <p id={id("guardian-hint")} className={s.hint}>Only used to contact them about this event.</p>
                {err("guardianEmail")}
              </div>
            )}
          </div>

          <div className={s.group}>
            <div className={s.row}>
              <label htmlFor={id("accessibilityNeeds")}>Accessibility needs <Opt /></label>
              <textarea id={id("accessibilityNeeds")} name="accessibilityNeeds" rows={2} maxLength={500} placeholder="Wheelchair seating, captions, a quiet space…" />
            </div>
          </div>

          <div className={s.group}>
            <Toggle name="photoConsent" id={id("photo")} label="Photos & video" detail="It's OK to include me in event photos and video Amplify 850 may share online." />
            {minor !== "yes" && (
              <Toggle name="marketingOptIn" id={id("updates")} label="Amplify 850 updates" detail="Send me occasional emails about future events." />
            )}
          </div>

          {/* Honeypot: invisible to people and screen readers. */}
          <div aria-hidden="true" className={s.hp}>
            <label htmlFor={id("website")}>Website</label>
            <input id={id("website")} name="website" tabIndex={-1} autoComplete="off" />
          </div>

          <button type="submit" className={s.submit} disabled={busy}>
            {busy ? "Sending…" : waitlist && response === "going" ? "Join the waitlist" : "Send RSVP"}
          </button>
          <p className={s.fine}>We only use your info for this event and never sell it.</p>
        </form>
      </div>
    </>
  );
}

const Req = () => (
  <>
    <span aria-hidden="true" className={s.req}>*</span>
    <span className="sr-only">(required)</span>
  </>
);
const Opt = () => <span className={s.opt}>(optional)</span>;

function Toggle({ name, id, label, detail }: { name: string; id: string; label: string; detail: string }) {
  return (
    <div className={`${s.row} ${s.toggleRow}`}>
      <label htmlFor={id}>
        <span className={s.toggleLabel}>{label} <Opt /></span>
        <span className={s.toggleDetail} id={`${id}-d`}>{detail}</span>
      </label>
      <input id={id} name={name} type="checkbox" role="switch" className={s.switch} aria-describedby={`${id}-d`} />
    </div>
  );
}

function Done({ result, onClose }: { result: Result; onClose: () => void }) {
  const first = result.name.split(/\s+/)[0];
  const heading =
    result.status === "Waitlist" ? `You're on the waitlist, ${first}` : result.status === "Maybe" ? `Got it, ${first}` : `You're going, ${first}!`;
  const sub =
    result.status === "Waitlist"
      ? "We're at capacity right now. We'll email you if a spot opens up."
      : result.status === "Maybe"
        ? "We've marked you as a maybe. Hope to see you there!"
        : `${result.guests} ${result.guests === 1 ? "spot" : "spots"} saved. Admission is free.`;
  return (
    <>
      <Cover compact />
      <div className={`${s.pad} ${s.done}`}>
        <div className={s.check} aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" /></svg>
        </div>
        <h3 className={s.doneTitle} tabIndex={-1} data-autofocus>{heading}</h3>
        <p className={s.formSub}>{sub}</p>

        <div className={s.codeCard}>
          <span>Confirmation code</span>
          <strong>{result.code}</strong>
        </div>

        <ul className={`${s.details} ${s.detailsTight}`}>
          <li><div><strong>{FESTIVAL.dateLabel}</strong><span>{FESTIVAL.timeLabel}</span></div></li>
          <li><div><strong>{FESTIVAL.venue}</strong><span>{FESTIVAL.address}</span></div></li>
        </ul>

        <div className={s.actions}>
          <a className={s.submit} href={`/api/rsvp/ics?code=${encodeURIComponent(result.code)}`} download="fsu-film-festival.ics">
            Add to Calendar
          </a>
          <a className={s.secondary} href={googleCalendarUrl()} target="_blank" rel="noopener noreferrer">
            Google Calendar<span className="sr-only"> (opens in new tab)</span>
          </a>
          <button type="button" className={s.plain} onClick={onClose}>Done</button>
        </div>
        <p className={s.fine}>
          {result.emailSent === false
            ? "Your RSVP is saved, but the email didn't go out. Take a screenshot to keep your code."
            : "A confirmation is on its way to your inbox. Check spam if you don't see it."}
        </p>
      </div>
    </>
  );
}
