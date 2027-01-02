import React from "react";
import { useMeets } from "@/hooks/useMeet";
import { PeopleMet } from "./PeopleMet";

/** The week after: the people I met there, on the party's own page. Nothing if it was nobody. */
export function WhoIMet({ eventId }: { eventId: string }) {
  const { meets, loading, error } = useMeets(eventId, true);
  // An extra on this page: without it, and on a backend that doesn't know it, nothing is missing.
  return loading || error ? null : <PeopleMet meets={meets} />;
}
