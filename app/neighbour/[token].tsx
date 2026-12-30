import React from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { AppText, Button, Header, LoadError, Screen, Skeleton } from "@/components/ui";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useSignals } from "@/hooks/useLiftNote";
import { useNow } from "@/hooks/useNow";
import { useSubscription } from "@/hooks/useSubscription";
import { getApi } from "@/services/api";
import type { NeighbourNote } from "@/types/models";
import { shortTime } from "@/utils/datetime";
import { neighbourView } from "@/utils/liftNote";

const SLOT = 600_000;

/** The neighbour's page, inside the app, for the host. The real one is web/neighbour/index.html. */
export default function NeighbourPreview() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { data: note, loading, error, retry } = useSubscription<NeighbourNote | null>((cb, onError) => getApi().subscribeNeighbourNote(token, cb, onError), [token]);
  const signals = useSignals(note ? token : undefined);
  const now = useNow(note?.startsAt ?? 0, note?.endsAt ?? 0, note?.mutedUntil ?? 0, (Math.floor(Date.now() / SLOT) + 1) * SLOT);
  const send = useAction((kind: "bit" | "far") => getApi().sendNeighbourSignal(token, kind), { title: copy.liftNote.notSent });
  const view = neighbourView(note ?? null, signals, now);
  const words = copy.liftNote.page;
  const until = note ? shortTime(note.endsAt) : "";

  const says =
    view.kind !== "open"
      ? words[view.kind](until)
      : !view.said
        ? words.tooLoud(until)
        : view.seen
          ? words.seen(shortTime(note!.seenAt!), note!.answer, until)
          : words.sent(shortTime(view.said.at));

  return (
    <View className="flex-1 bg-app">
      <Header title={copy.liftNote.asTheySeeIt} />
      <Screen scroll safeTop={false} contentClassName="gap-6 pb-10 pt-2">
        {error ? (
          <LoadError error={error} onRetry={retry} />
        ) : loading ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <>
            <AppText variant="title" accessibilityLiveRegion="polite">
              {says}
            </AppText>
            {view.kind === "open" && !(view.said?.kind === "far") ? (
              <View className="gap-3">
                {view.said ? null : <Button title={words.bit} variant="secondary" size="lg" fullWidth disabled={send.busy} onPress={() => send.run("bit")} />}
                <Button title={words.far} size="lg" fullWidth disabled={send.busy} onPress={() => send.run("far")} />
              </View>
            ) : null}
          </>
        )}
      </Screen>
    </View>
  );
}
