import { buildIcs } from "@/lib/rsvp/event";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code") ?? "";
  const safe = /^FSU-[A-Z0-9]{6}$/.test(code) ? code : undefined;
  return new Response(buildIcs(safe), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="fsu-film-festival.ics"',
    },
  });
}
