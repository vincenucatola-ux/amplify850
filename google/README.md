# Film Festival RSVP → Google Sheets setup (about 10 minutes)

RSVPs from the site's **RSVP** button go into a Google Sheet owned by
**amplify850@gmail.com**. The website talks to a small Apps Script attached to
that Sheet. The browser never sees the Sheet, the script URL, or the secret.

## 1. Create the Sheet
1. Sign in to Google as **amplify850@gmail.com**.
2. Go to <https://sheets.new> and name it **FSU Film Festival RSVPs**.

## 2. Add the script
1. In the Sheet: **Extensions → Apps Script**.
2. Delete what's in `Code.gs` and paste the full contents of
   [`rsvp-apps-script.gs`](./rsvp-apps-script.gs). Click **Save** (💾).
3. In the function dropdown at the top, pick **`setup`** and click **Run**.
   Google will ask for permission: **Review permissions → amplify850@gmail.com →
   Advanced → Go to project (unsafe) → Allow**. (It's "unsafe" only because you
   wrote the script yourself and Google hasn't reviewed it.)
   This creates the **RSVPs** and **Summary** tabs.

## 3. Set the shared secret
1. Make a long random string (any password generator, 40+ characters, letters and
   numbers only). Or in Terminal: `openssl rand -hex 32`.
2. In Apps Script: **Project Settings (⚙️) → Script Properties → Add script property**
   - Property: `SHARED_SECRET`
   - Value: *(your random string)*
3. **Save script properties.**

## 4. Deploy it as a web app
1. **Deploy → New deployment → ⚙️ Select type → Web app**
   - Description: `RSVP`
   - Execute as: **Me (amplify850@gmail.com)**
   - Who has access: **Anyone**. This is required so Vercel can reach it.
     Requests without the secret are rejected.
2. **Deploy**, then copy the **Web app URL** (it ends in `/exec`).

> If you edit the script later: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**.
> The URL stays the same.

## 5. Add env vars in Vercel
Vercel → the **amplify850** project → **Settings → Environment Variables**
(Production and Preview):

| Name | Value |
|---|---|
| `RSVP_SHEETS_URL` | the `/exec` URL from step 4 |
| `RSVP_SHEETS_SECRET` | the same random string from step 3 |
| `EVENT_CAPACITY` | max headcount, e.g. `150` |
| `RSVP_REPLY_TO` | `amplify850@gmail.com` (optional; this is the default) |

Then **Deployments → ⋯ → Redeploy** so the new variables take effect.

## How it works day to day
- **RSVPs tab**: one row per RSVP. Status is Confirmed, Waitlist, or Maybe.
  "Email sent" shows whether the confirmation went out.
- **Summary tab**: live totals, confirmed headcount (sum of guests), and
  breakdowns by attendee type, how they heard, and school.
- **CSV export**: File → Download → Comma-separated values (current sheet).
- **Capacity**: once confirmed headcount reaches `EVENT_CAPACITY`, new "Going"
  RSVPs are saved as **Waitlist**, and the site tells guests they're on the
  waitlist. To let someone in, change their Status to `Confirmed`. To change
  capacity, edit the Vercel env var and redeploy.
- **Duplicates**: the same email can't RSVP twice. Guests see a friendly
  "you're already on the list" message.
- **Emails**: sent through the site's existing Resend setup (`MAIL_FROM`), with
  replies going to amplify850@gmail.com. If Resend fails or hits its daily cap,
  the script sends the email from Gmail instead (about 100 per day).
- **Privacy**: this sheet includes minors' info and parent/guardian emails.
  Share it only with organizers, and never with "anyone with the link".
