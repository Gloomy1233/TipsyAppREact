import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { InfoButton } from "@/components/explain/Explain";
import { useRouter } from "expo-router";
import { AnimatedPressable, AppText, Button, Dialog, ListRow } from "@/components/ui";
import { Icon } from "@/components/icons/Icon";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useMySongVote, useSongVotes } from "@/hooks/useEnding";
import { useNow } from "@/hooks/useNow";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import type { Ending, TipsyEvent } from "@/types/models";
import { tallyOf, winnerOf } from "@/utils/night";
import { cn } from "@/utils/cn";
import { EndingSheet } from "./EndingSheet";
import { HoldButton } from "./HoldButton";

const HOUR = 3_600_000;
/** The button is gone before the server says no. */
const NOT_YET_MS = 60_000;
const A_LONG_SONG = 6 * 60_000;

export const songsLeftText = (n: number) => copy.ending.left[Math.min(3, Math.max(0, n)) as 0 | 1 | 2 | 3];

/** Asks once, because nobody gets in after it. */
function CloseDialog({ eventId, visible, onClose }: { eventId: string; visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const close = useAction(
    async () => {
      await getApi().closeNight(eventId);
      onClose();
      router.replace(`/event/${eventId}/album`);
    },
    { title: copy.ending.couldntSave },
  );
  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      icon="moon"
      title={copy.ending.closeItNow}
      message={copy.ending.whatClosingDoes}
      confirmTitle={copy.ending.closeTheNight}
      onConfirm={() => close.run()}
      loading={close.busy}
      error={close.error}
      closeTitle={copy.ending.aBitLonger}
    />
  );
}

/** Three songs, two, the last one. The host counts down, the room picks. */
function Countdown({ event, ending, isHost }: { event: TipsyEvent; ending: Ending; isHost: boolean }) {
  const router = useRouter();
  const userId = useMyUserId();
  const mine = useMySongVote(event.id, ending);
  const voting = ending.songsLeft > 1 && ending.options.length > 0;
  const votes = useSongVotes(event.id, isHost && voting);
  const tally = isHost && voting ? tallyOf(ending, votes) : ending.tally;
  const winner = ending.options.find((o) => o.id === ending.winnerId);
  const [closing, setClosing] = useState(false);

  // When the number last changed, as far as this phone has seen.
  const [since, setSince] = useState(Date.now);
  useEffect(() => setSince(Date.now()), [ending.songsLeft]);
  const now = useNow(ending.startedAt + NOT_YET_MS, since + A_LONG_SONG);

  const vote = useAction((id: string) => getApi().voteLastSong(event.id, userId!, id), { title: copy.ending.couldntVote });
  const next = useAction(
    // With the last song comes the result, and the vote closes.
    () => getApi().nextSong(event.id, ending.songsLeft === 2 ? { tally, winnerId: winnerOf(ending.options, tally) } : undefined),
    { title: copy.ending.couldntSave },
  );
  const undo = useAction(() => getApi().undoEnding(event.id), { title: copy.ending.couldntSave });

  return (
    <View className="gap-4 rounded-xl border-2 border-warning bg-surface p-4">
      <View className="gap-1" accessibilityLiveRegion="polite">
        <View className="flex-row items-center gap-1">
          <AppText variant="title" className="flex-1">
            {songsLeftText(ending.songsLeft)}
          </AppText>
          <InfoButton topic="ending" />
        </View>
        {ending.songsLeft === 1 && winner ? <AppText variant="heading">{winner.label}</AppText> : null}
        {ending.songsLeft < 3 && ending.line ? <AppText>{ending.line}</AppText> : null}
      </View>

      {voting ? (
        <View className="gap-2" accessibilityRole="radiogroup">
          <AppText variant="label">{copy.ending.whatShouldTheLast}</AppText>
          {ending.options.map((o) => (
            <AnimatedPressable
              key={o.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: mine === o.id }}
              haptic="light"
              disabled={vote.busy}
              isStatus
              className={cn("min-h-12 flex-row items-center gap-3 rounded-md border px-4 py-2.5", mine === o.id ? "border-warning bg-surface" : "border-line-strong")}
              onPress={() => vote.run(o.id)}
            >
              <Icon name={mine === o.id ? "check" : "music"} size={20} />
              <AppText variant="bodyMedium" className="flex-1">
                {o.label}
              </AppText>
              {isHost ? <AppText variant="captionMedium">{copy.ending.votes(tally[o.id] ?? 0)}</AppText> : null}
            </AnimatedPressable>
          ))}
        </View>
      ) : null}

      {isHost ? (
        <View className="gap-2.5">
          {ending.songsLeft > 0 && now >= since + A_LONG_SONG ? <AppText variant="bodyMedium">{copy.ending.didTheSongChange}</AppText> : null}
          <View className="flex-row flex-wrap gap-2">
            {ending.songsLeft > 0 ? (
              <>
                <Button title={copy.ending.nextSong} icon="forward" className="grow" loading={next.busy} onPress={() => next.run()} />
                <Button title={copy.ending.useAsASign} icon="phone" variant="secondary" className="grow" onPress={() => router.push(`/event/${event.id}/sign`)} />
              </>
            ) : (
              <Button title={copy.ending.closeTheNight} icon="moon" className="grow" onPress={() => setClosing(true)} />
            )}
            {now < ending.startedAt + NOT_YET_MS && ending.songsLeft > 0 ? (
              <Button title={copy.ending.notYet} variant="ghost" className="grow" loading={undo.busy} onPress={() => undo.run()} />
            ) : null}
          </View>
        </View>
      ) : ending.songsLeft === 0 ? (
        <Button title={copy.ending.toTheAlbum} icon="photo" variant="secondary" onPress={() => router.push(`/event/${event.id}/album`)} />
      ) : null}

      <CloseDialog eventId={event.id} visible={closing} onClose={() => setClosing(false)} />
    </View>
  );
}

/** On top of tonight: the way out for guests, and the end of the night once it has begun. */
export function EndingPanel({ event, ending, isHost, checkedIn }: { event: TipsyEvent; ending: Ending | null; isHost: boolean; checkedIn: boolean }) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [closing, setClosing] = useState(false);
  const now = useNow(event.startsAt + HOUR);
  return (
    <>
      {!isHost && checkedIn ? (
        <ListRow icon="signOut" title={copy.ending.slipOut} subtitle={copy.ending.whatLeavingDoes(event.host.displayName.split(" ")[0]!)} chevron className="px-0" onPress={() => router.push(`/event/${event.id}/slip-out`)} />
      ) : null}
      {ending ? <Countdown event={event} ending={ending} isHost={isHost} /> : null}
      {isHost && !ending && now >= event.startsAt + HOUR ? (
        <View className="gap-3 rounded-lg border border-edge bg-surface p-4">
          <View className="gap-0.5">
            <View className="flex-row items-center gap-1">
              <AppText variant="subheading" className="shrink">
                {copy.ending.timeToWrapUp}
              </AppText>
              <InfoButton topic="ending" />
            </View>
            <AppText variant="caption">{copy.ending.whatTheEndingDoes}</AppText>
          </View>
          <HoldButton title={copy.ending.startTheEnding} hint={copy.ending.holdIt} onHeld={() => setStarting(true)} />
          <Button title={copy.ending.endItNow} variant="ghost" size="sm" className="self-center" onPress={() => setClosing(true)} />
        </View>
      ) : null}
      {isHost && !ending ? <CloseDialog eventId={event.id} visible={closing} onClose={() => setClosing(false)} /> : null}
      {isHost ? <EndingSheet eventId={event.id} visible={starting} onClose={() => setStarting(false)} /> : null}
    </>
  );
}
