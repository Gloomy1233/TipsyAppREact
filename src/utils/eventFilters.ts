import type { DiscoveryFilters } from "@/services/api";
import type { TipsyEvent } from "@/types/models";
import { deriveEventState } from "./eventState";

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Every word is somewhere in the title, area, city, tags or host. */
function matchesText(event: TipsyEvent, query: string): boolean {
  const { location, host } = event;
  const text = plain(
    [
      event.title,
      event.description,
      location.approx.areaLabel,
      location.city,
      host.displayName,
      host.handle,
      ...event.tags,
    ].join(" "),
  );
  return plain(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/**
 * All filters except the distance, which is part of the query. One function for
 * both backends, on the list that is already on the phone.
 */
export function filterEvents(events: TipsyEvent[], f: DiscoveryFilters): TipsyEvent[] {
  return events.filter(
    (e) =>
      (!f.categories?.length || f.categories.includes(e.category)) &&
      (!f.music?.length || e.music.some((m) => f.music!.includes(m))) &&
      (!f.visibility || f.visibility === "all" || e.visibility === f.visibility) &&
      (!f.freeOnly || e.entry.type === "free") &&
      (!f.from || e.endsAt >= f.from) &&
      (!f.to || e.startsAt <= f.to) &&
      (!f.query?.trim() || matchesText(e, f.query.trim())),
  );
}

/** Live ones first, then by start. */
export const byStart = (a: TipsyEvent, b: TipsyEvent): number => {
  const order = (e: TipsyEvent) => (deriveEventState(e) === "live" ? 0 : 1);
  return order(a) - order(b) || a.startsAt - b.startsAt;
};
