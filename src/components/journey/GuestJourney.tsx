import React from "react";
import { Button, useToast } from "@/components/ui";
import { SeenLine } from "@/components/pings/SeenLine";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import type { EventMember, EventRequest, Ring, TipsyEvent } from "@/types/models";
import { dayAndTime } from "@/utils/datetime";
import { deriveEventState, placesLeft } from "@/utils/eventState";
import { hasExtra } from "@/utils/extras";
import type { Stage } from "@/utils/journey";
import { opensWhen } from "@/utils/night";
import { Journey } from "./Journey";

const first = (name: string) => name.split(" ")[0]!;

/** "I'm here", for who walked in with others, or where there is no bell. */
export function useCheckIn(eventId: string) {
  const userId = useMyUserId();
  const toast = useToast();
  return useAction(
    async () => {
      if (!userId) return;
      await getApi().checkIn(eventId, userId);
      toast.show("success", copy.live.youreIn, copy.live.friendsCanSeeYouve);
    },
    { title: copy.live.couldntCheckYouIn },
  );
}

/** A guest's way to this party, in their words: what is done, and what they do now. */
export function GuestJourney({
  event,
  stage,
  request,
  ring,
  members,
}: {
  event: TipsyEvent;
  stage: Stage;
  request: EventRequest | null;
  ring: Ring | null;
  members: EventMember[];
}) {
  const words = copy.journey.now;
  const host = first(event.host.displayName);
  const bell = hasExtra(event, "bell");
  const live = deriveEventState(event) === "live";
  const starts = dayAndTime(event.startsAt, event.timezone);
  const checkIn = useCheckIn(event.id);
  const fetcher = members.find((m) => m.userId === ring?.takenBy)?.user.displayName;

  const now: Record<Stage, string> = {
    ask: placesLeft(event) <= 0 ? words.full : event.visibility === "public" ? words.ask : words.askWithCode,
    waiting: words.waiting(host),
    early: words.early(opensWhen(event) ?? starts),
    confirm: words.confirm(host),
    loading: words.loading,
    ready: bell ? words.ready(starts) : words.readyNoBell(starts),
    near: bell ? words.near(host) : live ? words.nearNoBell : words.readyNoBell(starts),
    told: words.told(host),
    fetched: words.fetched(fetcher ? first(fetcher) : host),
    here: live ? words.hereEarly : words.here,
  };
  // Who came in with others never rang. They still want to be seen.
  const canCheckIn = live && bell && (stage === "near" || stage === "told" || stage === "fetched");

  return (
    <Journey
      stage={stage}
      now={now[stage]}
      aside={stage === "waiting" ? <SeenLine host={host} seen={!!request?.seenAt} /> : undefined}
    >
      {canCheckIn ? (
        <Button title={copy.journey.checkIn} variant="ghost" size="sm" icon="check" className="self-start" loading={checkIn.busy} onPress={() => checkIn.run()} />
      ) : null}
    </Journey>
  );
}
