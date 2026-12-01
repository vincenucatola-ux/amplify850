import { NextResponse } from "next/server";
import { sheetStatus } from "@/lib/rsvp/sheets";

export const dynamic = "force-dynamic";

// Only says whether the event is full; never exposes counts or guest data.
export async function GET() {
  try {
    const s = await sheetStatus();
    return NextResponse.json(
      { waitlist: !!s.waitlist },
      { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=60" } },
    );
  } catch (e) {
    console.error("rsvp status failed", e);
    return NextResponse.json({ waitlist: false }, { headers: { "Cache-Control": "no-store" } });
  }
}
