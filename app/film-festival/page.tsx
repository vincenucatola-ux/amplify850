import type { Metadata } from "next";
import RsvpButton from "@/components/RsvpSheet";
import { FESTIVAL } from "@/lib/rsvp/event";

const description = `${FESTIVAL.dateLabel}, ${FESTIVAL.timeLabel} at ${FESTIVAL.venue}. Free admission. Student films, including high school submissions. Hosted by ${FESTIVAL.host} with ${FESTIVAL.partner}.`;

export const metadata: Metadata = {
  title: `${FESTIVAL.name} · Free RSVP | Amplify 850`,
  description,
  alternates: { canonical: "/film-festival" },
  openGraph: { title: `${FESTIVAL.name}: You're invited`, description, type: "website", url: "/film-festival" },
};

export default async function FilmFestival({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { rsvp } = await searchParams;
  return (
    <section className="px-6 py-16">
      <div className="max-w-[720px] mx-auto text-center">
        <div className="uppercase tracking-[0.25em] text-gold font-bold text-xs mb-3">
          {FESTIVAL.host} with {FESTIVAL.partner}
        </div>
        <h1 className="font-display text-[clamp(2.2rem,6vw,3.4rem)] text-maroon m-0 leading-tight">{FESTIVAL.name}</h1>
        <p className="mt-4 text-lg font-semibold text-maroon">
          {FESTIVAL.dateLabel} · {FESTIVAL.timeLabel}
        </p>
        <p className="mt-1 text-ink">
          {FESTIVAL.venue}, {FESTIVAL.address}
        </p>
        <p className="max-w-[600px] mx-auto mt-5 text-lg text-ink">{FESTIVAL.blurb}</p>
        <div className="mt-8">
          <RsvpButton label="RSVP: it's free" className="text-lg px-10 py-4" autoOpen={rsvp === "1"} />
        </div>
        <p className="mt-4 text-sm text-ink/70">Takes under a minute. No account needed.</p>
      </div>
    </section>
  );
}
