import React, { useEffect, useRef, useState } from "react";
import { BackHandler, ScrollView, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Animated, { FadeIn } from "react-native-reanimated";
import type { TipsyEvent } from "@/types/models";
import { useAction } from "@/hooks/useAction";
import { useCreateEvent, useEvent } from "@/hooks/useEvents";
import { useEventDraft } from "@/hooks/useEventDraft";
import { useNow } from "@/hooks/useNow";
import { useMyUserId } from "@/store/authStore";
import { ExtrasStep } from "@/components/create/ExtrasStep";
import { GuestsStep } from "@/components/create/GuestsStep";
import { PartyStep } from "@/components/create/PartyStep";
import { WhenWhereStep } from "@/components/create/WhenWhereStep";
import { firstUnfinished, STEPS, stepProblem, toEventInput } from "@/utils/eventDraft";
import { deriveEventState } from "@/utils/eventState";
import { goBack } from "@/utils/goBack";
import { duration } from "@/theme/motion";
import {
  AppText,
  BottomBar,
  Button,
  Header,
  KeyboardSpace,
  NotAvailable,
  Sheet,
  Skeleton,
  StepBar,
  useToast,
} from "@/components/ui";

/** A new party. With `from`, a past one of mine again: all filled in, on a new date. */
export default function CreateEvent() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return from ? <CreateFrom id={from} /> : <Wizard />;
}

function CreateFrom({ id }: { id: string }) {
  const userId = useMyUserId();
  const { event, loading, error, retry } = useEvent(id, true);
  if (loading && !event) {
    return (
      <View className="flex-1 bg-app">
        <Header title="Host it again" />
        <View className="gap-5 px-5 pt-2">
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-14 w-full" />
        </View>
      </View>
    );
  }
  if (!event || event.hostId !== userId || !["ended", "cancelled"].includes(deriveEventState(event))) {
    return (
      <NotAvailable
        title="Not this one"
        message="You can host your own parties again, once they're over."
        error={error}
        onRetry={retry}
      />
    );
  }
  return <Wizard from={event} />;
}

function Wizard({ from }: { from?: TipsyEvent }) {
  const router = useRouter();
  const focused = useIsFocused();
  const toast = useToast();
  const createEvent = useCreateEvent();
  const { draft, touched, set, discard, keep, typeAddress, chooseAddress, placePin } =
    useEventDraft(from);
  const now = useNow(draft.startsAt);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const { step } = draft;
  const stepName = STEPS[step];
  const problem = stepProblem(draft, stepName, now);

  const last = step === STEPS.length - 1;
  const page = useRef<ScrollView>(null);
  const goTo = (next: number) => {
    set({ step: next });
    page.current?.scrollTo({ y: 0, animated: false });
  };
  const back = () => {
    if (step > 0) goTo(step - 1);
    else if (touched) setConfirmLeave(true);
    else goBack();
  };

  // Android's own back button does the same as ours.
  useEffect(() => {
    if (!focused) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  });

  const publish = useAction(
    async () => {
      const unfinished = firstUnfinished(draft);
      if (unfinished >= 0) {
        goTo(unfinished);
        return;
      }
      const id = await createEvent.mutateAsync(toEventInput(draft));
      discard();
      toast.show(
        "success",
        draft.previous ? "Your party is back" : "Your party is up",
        draft.visibility === "inviteOnly"
          ? "Only you can see it for now."
          : draft.previous
            ? "Everyone from last time just heard about it."
            : "Guests nearby can now find it.",
      );
      router.replace(`/event/${id}`);
    },
    { title: "Couldn't publish your party" },
  );

  return (
    <KeyboardSpace>
      <Header
        title={from ? "Host it again" : "New party"}
        subtitle={`Step ${step + 1} of ${STEPS.length}: ${stepName}`}
        onBack={back}
      />
      <StepBar step={step} of={STEPS.length} name={stepName} className="px-5 pb-4" />

      <ScrollView
        ref={page}
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-5 pb-8 pt-1"
      >
        <Animated.View key={stepName} entering={FadeIn.duration(duration.quick)} className="gap-7">
          {stepName === "The party" ? (
            <PartyStep draft={draft} set={set} from={from} />
          ) : stepName === "When and where" ? (
            <WhenWhereStep
              draft={draft}
              set={set}
              now={now}
              typeAddress={typeAddress}
              chooseAddress={chooseAddress}
              placePin={placePin}
            />
          ) : stepName === "Guests" ? (
            <GuestsStep draft={draft} set={set} />
          ) : (
            <ExtrasStep draft={draft} set={set} />
          )}
        </Animated.View>
      </ScrollView>

      <BottomBar note={problem}>
        <Button
          title={last ? "Publish party" : "Continue"}
          icon={last ? "doorOpen" : undefined}
          size="lg"
          className="flex-1"
          disabled={!!problem}
          loading={publish.busy}
          onPress={() => (last ? publish.run() : goTo(step + 1))}
        />
      </BottomBar>

      <Sheet visible={confirmLeave} onClose={() => setConfirmLeave(false)} label="Keep this draft?">
        <AppText variant="heading" className="mb-2">
          Keep this draft?
        </AppText>
        <AppText className="mb-6 text-ink-dim">It waits here for the next time you tap +.</AppText>
        <View className="gap-3">
          <Button
            title="Keep draft"
            size="lg"
            fullWidth
            onPress={() => {
              keep();
              setConfirmLeave(false);
              goBack();
            }}
          />
          <Button
            title="Throw it away"
            variant="secondary"
            size="lg"
            fullWidth
            onPress={() => {
              discard();
              setConfirmLeave(false);
              goBack();
            }}
          />
        </View>
      </Sheet>
    </KeyboardSpace>
  );
}
