import React, { useState } from "react";
import { View } from "react-native";
import { InfoButton } from "@/components/explain/Explain";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LiftPaper } from "@/components/neighbours/LiftPaper";
import { AppText, Button, Dialog, Header, ListRow, LoadError, NotAvailable, Screen, SectionHeading, Skeleton } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useEvent } from "@/hooks/useEvents";
import { useLiftNote } from "@/hooks/useLiftNote";
import { useNow } from "@/hooks/useNow";
import { getApi } from "@/services/api";
import { AppError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import { eventHours, shortTime } from "@/utils/datetime";
import { deriveEventState, isEventHost } from "@/utils/eventState";
import { liftNoteHtml, neighbourUrl } from "@/utils/liftNote";

const HALF_AN_HOUR = 30 * 60_000;

/** A note for the lift, so that whoever can't sleep has somebody to tell before the police. */
export default function Neighbours() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { event, loading, error, retry } = useEvent(id);
  const isHost = isEventHost(event, useMyUserId());
  const lift = useLiftNote(id, isHost);
  const { note, signals } = lift;
  const [asking, setAsking] = useState(false);
  const now = useNow(note?.mutedUntil ?? 0);
  const muted = (note?.mutedUntil ?? 0) > now;
  const hangs = note && !note.closed ? note : null;
  const url = hangs ? neighbourUrl(hangs.token) : null;
  const until = event ? eventHours(event.endsAt, event.endsAt, event.timezone).slice(0, 5) : "";

  const make = useAction(() => getApi().createLiftNote(id), { title: copy.liftNote.couldntSave });
  const print = useAction(() => Print.printAsync({ html: liftNoteHtml(until, url!) }), { title: copy.liftNote.couldntPrint });
  const pdf = useAction(
    async () => {
      if (!(await Sharing.isAvailableAsync())) throw new AppError(copy.liftNote.cantShareHere);
      const { uri } = await Print.printToFileAsync({ html: liftNoteHtml(until, url!) });
      await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" });
    },
    { title: copy.liftNote.couldntPrint },
  );
  const mute = useAction((on: boolean) => getApi().muteNeighbours(hangs!.token, on ? Date.now() + HALF_AN_HOUR : null), { title: copy.liftNote.couldntSave });
  const close = useAction(
    async () => {
      await getApi().closeLiftNote(hangs!.token);
      setAsking(false);
    },
    { title: copy.liftNote.couldntSave },
  );

  if (!loading && !isHost) return <NotAvailable title={copy.door.hostOnly} message={copy.door.onlyThePeopleRunning} error={error} onRetry={retry} />;
  const over = !!event && ["ended", "cancelled"].includes(deriveEventState(event));

  return (
    <View className="flex-1 bg-app">
      <Header title={copy.liftNote.tellTheNeighbours} subtitle={event?.title} right={<InfoButton topic="neighbours" />} />
      <Screen scroll safeTop={false} contentClassName="gap-6 pb-10 pt-1">
        {lift.error ? (
          <LoadError error={lift.error} onRetry={lift.retry} />
        ) : !event || lift.loading ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <>
            <AppText>{over ? copy.liftNote.itsOverNow : copy.liftNote.hangItInTheLift}</AppText>
            {over ? null : <LiftPaper until={until} url={url} />}
            {over ? null : hangs ? (
              <View className="gap-2.5">
                {url ? null : <AppText variant="captionMedium">{copy.liftNote.pageIsntOnline}</AppText>}
                <Button title={copy.liftNote.print} size="lg" fullWidth disabled={!url} loading={print.busy} onPress={() => print.run()} />
                <Button title={copy.liftNote.shareAsPdf} variant="secondary" size="lg" fullWidth disabled={!url} loading={pdf.busy} onPress={() => pdf.run()} />
                <Button title={copy.liftNote.seeItAsThem} icon="show" variant="secondary" size="lg" fullWidth onPress={() => router.push(`/neighbour/${hangs.token}`)} />
              </View>
            ) : (
              <Button title={note ? copy.liftNote.makeANewOne : copy.liftNote.makeTheNote} size="lg" fullWidth loading={make.busy} onPress={() => make.run()} />
            )}
            {note ? (
              <View className="gap-2">
                <SectionHeading title={copy.liftNote.whatTheySaid} />
                {signals.length === 0 ? <AppText variant="caption">{copy.liftNote.quietSoFar}</AppText> : null}
                {signals.map((s) => (
                  <AppText key={s.id}>{copy.liftNote.aNeighbour(shortTime(s.at), s.kind)}</AppText>
                ))}
              </View>
            ) : null}
            {hangs && !over ? (
              <View>
                <ListRow
                  icon="soundOff"
                  title={copy.liftNote.pauseIt}
                  subtitle={muted ? copy.liftNote.pausedUntil(shortTime(hangs.mutedUntil!)) : copy.liftNote.theySeeYouHeard}
                  switchValue={muted}
                  disabled={mute.busy}
                  onSwitchChange={(on) => mute.run(on)}
                  className="px-0"
                />
                <ListRow icon="close" title={copy.liftNote.closeIt} subtitle={copy.liftNote.theCodeStops} className="px-0" onPress={() => setAsking(true)} />
              </View>
            ) : null}
          </>
        )}
      </Screen>
      <Dialog
        visible={asking}
        onClose={() => setAsking(false)}
        icon="close"
        title={copy.liftNote.closeTheNote}
        message={copy.liftNote.whatClosingDoes}
        confirmTitle={copy.liftNote.closeIt}
        onConfirm={() => close.run()}
        danger
        loading={close.busy}
        error={close.error}
        closeTitle={copy.liftNote.keepIt}
      />
    </View>
  );
}
