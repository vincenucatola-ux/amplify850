/**
 * FSU Film Festival RSVP — Google Apps Script backend.
 *
 * Paste this whole file into Extensions -> Apps Script of the RSVP Google
 * Sheet (owned by amplify850@gmail.com). Setup steps: google/README.md.
 *
 * The website's server POSTs JSON here with a shared secret. This script:
 *   - appends RSVPs to the "RSVPs" tab (one row per RSVP)
 *   - blocks duplicate emails and rate-limits per (hashed) IP
 *   - decides Confirmed vs Waitlist against the capacity the site sends
 *   - can send a fallback confirmation email from this Gmail account
 */

var SHEET = 'RSVPs';
var HEADERS = [
  'Submitted', 'Code', 'Status', 'Response', 'Full name', 'Email', 'Guests',
  'I am a', 'School', 'Heard from', 'Under 18', 'Guardian email',
  'Accessibility needs', 'Photo consent', 'Amplify 850 updates', 'Email sent'
];
var COL = {}; HEADERS.forEach(function (h, i) { COL[h] = i; });

var RATE_LIMIT = 5;          // attempts
var RATE_WINDOW_SEC = 600;   // per 10 minutes

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: 'bad_json' }); }
  var secret = PropertiesService.getScriptProperties().getProperty('SHARED_SECRET');
  if (!secret || body.secret !== secret) return json({ ok: false, error: 'unauthorized' });

  try {
    if (body.action === 'status') return json(status(Number(body.capacity)));
    if (body.action === 'rsvp') return json(rsvp(body));
    if (body.action === 'email') return json(sendEmail(body));
    if (body.action === 'markEmailed') return json(markEmailed(body.code, body.how));
    return json({ ok: false, error: 'unknown_action' });
  } catch (err) {
    console.error(err);
    return json({ ok: false, error: String(err) });
  }
}

function doGet() {
  return ContentService.createTextOutput('FSU Film Festival RSVP endpoint is running.');
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET);
  if (!sh) { setup(); sh = ss.getSheetByName(SHEET); }
  return sh;
}

function rows() {
  var sh = sheet();
  var n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, HEADERS.length).getValues() : [];
}

function headcount(all) {
  return all.reduce(function (s, r) {
    return r[COL['Status']] === 'Confirmed' ? s + Number(r[COL['Guests']] || 0) : s;
  }, 0);
}

function status(capacity) {
  return { ok: true, waitlist: headcount(rows()) >= (capacity || 150) };
}

// Text that starts with = + - @ would run as a spreadsheet formula. Neutralize it.
function safe(v) {
  var s = v === null || v === undefined ? '' : String(v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function code() {
  var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
  for (var i = 0; i < 6; i++) s += A.charAt(Math.floor(Math.random() * A.length));
  return 'FSU-' + s;
}

function rsvp(body) {
  var r = body.row || {};
  var cache = CacheService.getScriptCache();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    // Rate limit per hashed IP (the site never sends the raw IP).
    if (body.ipHash) {
      var key = 'rl_' + String(body.ipHash).slice(0, 64);
      var n = Number(cache.get(key) || 0);
      if (n >= RATE_LIMIT) return { ok: false, error: 'rate_limited' };
      cache.put(key, String(n + 1), RATE_WINDOW_SEC);
    }

    var all = rows();
    var email = String(r.email || '').trim().toLowerCase();
    for (var i = 0; i < all.length; i++) {
      if (String(all[i][COL['Email']]).trim().toLowerCase().replace(/^'/, '') === email) {
        return { ok: false, error: 'duplicate' };
      }
    }

    var codes = {}; all.forEach(function (x) { codes[x[COL['Code']]] = true; });
    var c; do { c = code(); } while (codes[c]);

    var st;
    if (r.response === 'maybe') st = 'Maybe';
    else st = headcount(all) + Number(r.guests) <= (Number(body.capacity) || 150) ? 'Confirmed' : 'Waitlist';

    var yn = function (b) { return b ? 'Yes' : 'No'; };
    sheet().appendRow([
      new Date(), c, st, r.response === 'maybe' ? 'Maybe' : 'Going',
      safe(r.fullName), safe(r.email), Number(r.guests), safe(r.attendeeType), safe(r.school),
      safe(r.heardFrom), yn(r.isMinor), safe(r.guardianEmail), safe(r.accessibilityNeeds),
      yn(r.photoConsent), yn(r.marketingOptIn), 'Pending'
    ]);
    return { ok: true, code: c, status: st };
  } finally {
    lock.releaseLock();
  }
}

function markEmailed(c, how) {
  var sh = sheet();
  var all = rows();
  for (var i = all.length - 1; i >= 0; i--) {
    if (all[i][COL['Code']] === c) {
      sh.getRange(i + 2, COL['Email sent'] + 1).setValue(how || 'Yes');
      return { ok: true };
    }
  }
  return { ok: false, error: 'not_found' };
}

function sendEmail(b) {
  if (MailApp.getRemainingDailyQuota() < 1) return { ok: false, error: 'gmail_quota' };
  MailApp.sendEmail({
    to: b.to,
    subject: b.subject,
    body: b.text,
    htmlBody: b.html,
    name: 'Amplify 850',
    attachments: b.ics ? [Utilities.newBlob(b.ics, 'text/calendar', 'fsu-film-festival.ics')] : []
  });
  return { ok: true };
}

/** Run once from the Apps Script editor: creates the RSVPs and Summary tabs. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET, 0);
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#481f25').setFontColor('#f9f6ef');
  sh.setFrozenRows(1);
  sh.getRange('A:A').setNumberFormat('ddd mmm d, h:mm am/pm');
  sh.autoResizeColumns(1, HEADERS.length);

  var sum = ss.getSheetByName('Summary') || ss.insertSheet('Summary', 1);
  sum.clear();
  var R = SHEET + '!';
  sum.getRange('A1:B6').setValues([
    ['FSU Film Festival — live summary', ''],
    ['Total RSVPs', '=COUNTA(' + R + 'B2:B)'],
    ['Confirmed headcount (sum of guests)', '=SUMIFS(' + R + 'G2:G,' + R + 'C2:C,"Confirmed")'],
    ['Waitlist people', '=SUMIFS(' + R + 'G2:G,' + R + 'C2:C,"Waitlist")'],
    ['Maybe people', '=SUMIFS(' + R + 'G2:G,' + R + 'C2:C,"Maybe")'],
    ['Under 18', '=COUNTIF(' + R + 'K2:K,"Yes")']
  ]);
  sum.getRange('A1').setFontWeight('bold').setFontSize(14);
  var q = function (col, label) {
    return '=QUERY(' + R + 'A1:P,"select ' + col + ', count(B), sum(G) where B is not null group by ' + col +
      ' order by sum(G) desc label ' + col + ' \'' + label + '\', count(B) \'RSVPs\', sum(G) \'People\'",1)';
  };
  sum.getRange('A9').setValue('By attendee type').setFontWeight('bold');
  sum.getRange('A10').setFormula(q('H', 'I am a'));
  sum.getRange('E9').setValue('By how they heard').setFontWeight('bold');
  sum.getRange('E10').setFormula(q('J', 'Heard from'));
  sum.getRange('I9').setValue('By school').setFontWeight('bold');
  sum.getRange('I10').setFormula(q('I', 'School'));
  sum.autoResizeColumns(1, 12);
}
