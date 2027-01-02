import React, { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import Animated from "react-native-reanimated";
import { ExtrasStep } from "@/components/create/ExtrasStep";
import { GuestsStep } from "@/components/create/GuestsStep";
import { PartyStep } from "@/components/create/PartyStep";
import { WhenWhereStep } from "@/components/create/WhenWhereStep";
import { EntryButton } from "@/components/door/EntryFields";
import {
  AppText,
  BottomBar,
  Button,
  Chip,
  Dialog,
  Header,
  KeyboardSpace,
  NotAvailable,
  Skeleton,
  useToast,
} from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { useDraftFields } from "@/hooks/useEventDraft";
import { useCancelEvent, useEvent, useUpdateEvent } from "@/hooks/useEvents";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { useNow } from "@/hooks/useNow";
import { useMyUserId } from "@/store/authStore";
import { arrive } from "@/theme/motion";
import type { TipsyEvent } from "@/types/models";
import { zoneNote } from "@/utils/datetime";
import { changesOf, draftOf, STEP_TITLES, STEPS, stepProblem, type EventDraft, type StepName } from "@/utils/eventDraft";
import { deriveEventState, isEventHost } from "@/utils/eventState";
import { goBack } from "@/utils/goBack";
import { copy } from "@/copy";

/** While making a party the last step is the last look. Here it only holds the extras. */
/** Short, so that all four stay on one line of a phone. */
const TABS: Record<StepName, string> = { ...STEP_TITLES, place: copy.editParty.timeAndPlace, extras: copy.editParty.extras };

/** The same four parts a party is made of, in any order. Only what changed is saved. */
function Form({ event, onCallOff }: { event: TipsyEvent; onCallOff: () => void }) {
  const toast = useToast();
  // What it was when the page opened, so news from elsewhere doesn't type along.
  const [before] = useState(() => draftOf(event));
  const { draft, set, typeAddress, chooseAddress, placePin } = useDraftFields(before);
  const [part, setPart] = useState<StepName>("party");
  const [askCancel, setAskCancel] = useState(false);
  const [done, setDone] = useState(false);
  const page = useRef<ScrollView>(null);
  const update = useUpdateEvent(event.id);
  const cancelEvent = useCancelEvent(event.id);

  const now = useNow(draft.startsAt);
  // A party that has begun keeps its start. Only a new one has to lie ahead.
  const clockFor = (d: EventDraft) => (d.startsAt === before.startsAt ? before.startsAt - 1 : now);
  // An old party may miss something a new one needs. Only new trouble stops the host.
  const problemOf = (step: StepName) => {
    const problem = stepProblem(draft, step, clockFor(draft));
    return problem && problem !== stepProblem(before, step, before.startsAt - 1) ? problem : null;
  };
  const troubled = problemOf(part) ? part : STEPS.find((step) => problemOf(step));
  const problem = troubled ? problemOf(troubled) : null;

  const changes = changesOf(before, draft);
  const changed = !done && Object.keys(changes).length > 0;
  const guests = Math.max(0, event.counts.approved - 1);
  const news = [changes.startsAt && "time", changes.address && "address"].filter(Boolean).join(" and ");

  const guard = useLeaveGuard(changed);
  // Once `done` has switched the question off.
  useEffect(() => {
    if (done) goBack();
  }, [done]);

  const show = (next: StepName) => {
    setPart(next);
    page.current?.scrollTo({ y: 0, animated: false });
  };
  const save = useAction(
    async () => {
      await update.mutateAsync(changes);
      toast.show("success", copy.editParty.saved, news && guests > 0 ? copy.editParty.yourGuestsHearAbout(news) : undefined);
      setDone(true);
    },
    { title: copy.editParty.couldntSave },
  );
  const callOff = useAction(
    async () => {
      onCallOff();
      await cancelEvent.mutateAsync();
      setAskCancel(false);
      toast.show("info", copy.editParty.calledOff, guests > 0 ? copy.editParty.everyoneOnTheList : undefined);
      setDone(true);
    },
    { title: copy.editParty.couldntCallItOff },
  );

  const clock = zoneNote(event.startsAt, event.timezone);
  const note = problem
    ? troubled === part
      ? problem
      : `${TABS[troubled!]}: ${problem}`
    : changed && news && guests > 0
      ? copy.editParty.aMessageAboutThe(guests, news)
      : null;

  return (
    <KeyboardSpace>
      <Header title={copy.editParty.editParty} subtitle={event.title} />
      <View className="flex-row flex-wrap gap-1.5 px-5 pb-4">
        {STEPS.map((step) => (
          <Chip key={step} label={TABS[step]} size="sm" selected={part === step} onPress={() => show(step)} />
        ))}
      </View>
      <ScrollView
        ref={page}
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-5 pb-10 pt-1"
      >
        <Animated.View key={part} entering={arrive.next} className="gap-7">
          {part === "party" ? (
            <>
              <PartyStep draft={draft} set={set} />
              <View className="gap-3 border-t border-line pt-7">
                <AppText variant="heading">{copy.editParty.callItOff}</AppText>
                <AppText variant="caption">
                  {copy.editParty.everyoneOnTheListGets}
                </AppText>
                <Button title={copy.editParty.callOffTheParty} variant="secondary" onPress={() => setAskCancel(true)} />
              </View>
            </>
          ) : part === "place" ? (
            <>
              {clock ? (
                <AppText variant="caption">
                  {copy.editParty.theTimesBelowAre(clock)}
                </AppText>
              ) : null}
              <WhenWhereStep
                draft={draft}
                set={set}
                now={clockFor(draft)}
                typeAddress={typeAddress}
                chooseAddress={chooseAddress}
                placePin={placePin}
                entry={<EntryButton eventId={event.id} />}
              />
            </>
          ) : part === "guests" ? (
            <GuestsStep draft={draft} set={set} least={Math.max(2, event.counts.approved)} />
          ) : (
            <ExtrasStep draft={draft} set={set} editing />
          )}
        </Animated.View>
      </ScrollView>

      <BottomBar note={note}>
        <Button
          title={problem && troubled !== part ? copy.editParty.fixIt : copy.editParty.saveChanges}
          size="lg"
          fullWidth
          disabled={problem ? troubled === part : !changed}
          loading={save.busy}
          onPress={() => (problem && troubled ? show(troubled) : save.run())}
        />
      </BottomBar>

      <Dialog
        visible={askCancel}
        onClose={() => setAskCancel(false)}
        icon="alert"
        title={copy.editParty.callOff(event.title)}
        message={copy.editParty.whatHappensThen(guests)}
        confirmTitle={copy.editParty.callOffTheParty}
        onConfirm={() => callOff.run()}
        danger
        loading={callOff.busy}
        error={callOff.error}
        closeTitle={copy.editParty.keepThePartyOn}
      />
      {guard}
    </KeyboardSpace>
  );
}

export default function EditEvent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useMyUserId();
  const { event, loading, error, retry } = useEvent(id);
  // The news that it is off comes back before the form has closed itself.
  const [callingOff, setCallingOff] = useState(false);

  if (loading && !event) {
    return (
      <View className="flex-1 bg-app">
        <Header title={copy.editParty.editParty} />
        <View key="loading" accessible accessibilityLabel={copy.editParty.loadingTheParty} className="gap-5 px-5 pt-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-32 w-full" />
        </View>
      </View>
    );
  }
  if (!event || !isEventHost(event, userId)) {
    return (
      <NotAvailable
        title={copy.editParty.hostOnly}
        message={copy.editParty.onlyThePeopleRunning}
        error={error}
        onRetry={retry}
      />
    );
  }
  if (!callingOff && ["ended", "cancelled"].includes(deriveEventState(event))) {
    return (
      <NotAvailable
        title={copy.editParty.thisOnesClosed}
        message={copy.editParty.aPartyThatIs}
      />
    );
  }
  return <Form event={event} onCallOff={() => setCallingOff(true)} />;
}
