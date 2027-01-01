import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { ClockBar } from "@/components/ui/ClockBar";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AppText, Button, Chip, Input, KeyboardSpace, NotAvailable, Screen, useToast } from "@/components/ui";
import { Icon } from "@/components/icons/Icon";
import { copy } from "@/copy";
import { useAction } from "@/hooks/useAction";
import { useEntryInfo } from "@/hooks/useDoor";
import { useEvent, useMyMembership } from "@/hooks/useEvents";
import { useOnline } from "@/hooks/useOnline";
import { getApi } from "@/services/api";
import { reportError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import { useLaterStore } from "@/store/laterStore";
import { ForceTheme } from "@/theme/ThemeProvider";
import { goBack } from "@/utils/goBack";

const NOTE_MAX = 120;

/** Leaving without a round of goodbyes. Nothing is written down but the note, and that waits for the morning. */
function SlipOut() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const userId = useMyUserId();
  const { membership, loading, error, retry } = useMyMembership(id);
  const { event, loading: eventLoading } = useEvent(id, !!membership);
  const { info } = useEntryInfo(id, event && membership ? !!event.location.address : null, event);
  const [note, setNote] = useState("");
  const [had, setHad] = useState(false);
  const host = event?.host.displayName.split(" ")[0] ?? copy.atTheDoor.yourHost;

  useEffect(() => {
    if (!userId) return;
    let live = true;
    getApi()
      .getFarewell(id, userId)
      .then((mine) => {
        if (!live || !mine) return;
        setHad(true);
        setNote((typed) => typed || mine.note);
      })
      .catch((e) => reportError(e, "reading my thank-you"));
    return () => {
      live = false;
    };
  }, [id, userId]);

  const leave = useAction(
    async () => {
      const text = note.trim();
      if (online) await getApi().leaveFarewell(id, userId!, text);
      else useLaterStore.getState().keep({ kind: "farewell", eventId: id, userId: userId!, note: text });
      toast.show("success", copy.ending.sweet, online ? copy.ending.getsItInTheMorning(host) : copy.ending.goesOutLater);
      router.replace("/home");
    },
    { title: copy.ending.couldntSave },
  );
  const back = useAction(
    async () => {
      useLaterStore.getState().take("farewell", id, userId!);
      if (had) await getApi().takeBackFarewell(id, userId!);
      goBack();
    },
    { title: copy.ending.couldntSave },
  );

  if (!loading && !membership && !eventLoading) return <NotAvailable title={copy.live.guestsOnly} message={copy.live.liveModeIsFor} error={error} onRetry={retry} />;
  return (
    <KeyboardSpace>
      <Screen scroll contentClassName="gap-8 pb-10 pt-6">
        <View className="gap-3">
          <Icon name="moon" size={40} />
          <AppText variant="title" accessibilityRole="header">
            {copy.ending.youreOut}
          </AppText>
          {info?.exit ? <AppText variant="heading">{info.exit}</AppText> : null}
        </View>
        <View className="gap-4">
          <View className="gap-1">
            <AppText variant="subheading">{copy.ending.leaveAThankYou(host)}</AppText>
            <AppText variant="caption">{copy.ending.getsItInTheMorning(host)}</AppText>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {copy.ending.starters.map((s) => (
              <Chip key={s} label={s} selected={note === s} onPress={() => setNote(s)} />
            ))}
          </View>
          <Input label={copy.ending.orYourOwnWords} value={note} onChangeText={setNote} maxLength={NOTE_MAX} multiline multilineHeight={80} />
          <Button title={copy.ending.leaveTheNote} icon="heart" size="lg" fullWidth disabled={!note.trim()} loading={leave.busy} onPress={() => leave.run()} />
          <Button title={copy.ending.noNote} variant="secondary" size="lg" fullWidth onPress={() => router.replace("/home")} />
        </View>
        <Button title={copy.ending.iCameBack} variant="ghost" className="self-center" loading={back.busy} onPress={() => back.run()} />
      </Screen>
    </KeyboardSpace>
  );
}

export default function SlipOutScreen() {
  return (
    <ForceTheme name="dark">
      <ClockBar style="light" />
      <View className="flex-1 bg-app">
        <SlipOut />
      </View>
    </ForceTheme>
  );
}
