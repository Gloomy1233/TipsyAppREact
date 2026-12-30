import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import { AppText, Button, useToast } from "@/components/ui";
import { Icon } from "@/components/icons/Icon";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useLiftNote } from "@/hooks/useLiftNote";
import { useNow } from "@/hooks/useNow";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { shortTime } from "@/utils/datetime";
import { knockKnock } from "@/utils/haptics";

/** How long the answer stays, with the way to tell the room. */
const AFTER_MS = 5 * 60_000;

/** A neighbour said something, in one of two words. Only hosts see it. */
export function NeighbourCard({ eventId }: { eventId: string }) {
  const userId = useMyUserId();
  const toast = useToast();
  const { note, signals } = useLiftNote(eventId, true);
  const last = signals[0];
  const seenAt = note?.seenAt ?? 0;
  const now = useNow(seenAt + AFTER_MS);
  const waits = !!last && last.at > seenAt;

  const felt = useRef(0);
  const at = waits ? last.at : 0;
  useEffect(() => {
    if (at <= felt.current) return;
    felt.current = at;
    knockKnock();
  }, [at]);

  const answer = useAction((what: "down" | "five") => getApi().answerNeighbours(note!.token, what), { title: copy.liftNote.couldntAnswer });
  const tell = useAction(
    async () => {
      await getApi().postAnnouncement(eventId, userId!, copy.liftNote.voicesDown, false);
      toast.show("success", copy.liftNote.theRoomKnows);
    },
    { title: copy.liftNote.couldntAnswer },
  );
  if (!note || note.closed || !last || (!waits && now > seenAt + AFTER_MS)) return null;
  return (
    <View className="mx-5 mt-3 gap-3 rounded-lg bg-warning-soft p-4">
      <View className="flex-row items-center gap-3" accessible accessibilityLiveRegion="assertive">
        <Icon name={waits ? "soundOn" : "check"} size={26} />
        <AppText variant="subheading" className="flex-1">
          {waits ? copy.liftNote.aNeighbour(shortTime(last.at), last.kind) : copy.liftNote.youAnswered(shortTime(seenAt))}
        </AppText>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {waits ? (
          <>
            <Button title={copy.liftNote.turningItDown} size="sm" className="grow" disabled={answer.busy} onPress={() => answer.run("down")} />
            <Button title={copy.liftNote.fiveMinutes} size="sm" variant="secondary" className="grow" disabled={answer.busy} onPress={() => answer.run("five")} />
          </>
        ) : null}
        <Button title={copy.liftNote.tellTheRoom} icon="announce" size="sm" variant="ghost" className="grow" loading={tell.busy} onPress={() => tell.run()} />
      </View>
    </View>
  );
}
